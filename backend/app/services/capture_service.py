import time
import uuid
from datetime import datetime
from urllib.parse import urlparse, parse_qsl

from playwright.async_api import BrowserContext, Request, Response

from app.core.config import settings
from app.core.logging import logger
from app.db.database import async_session_maker
from app.db.models import CapturedRequest
from app.services.ws_manager import ws_manager

TEXT_LIKE_TYPES = (
    "text/", "application/json", "application/xml", "application/javascript",
    "application/x-javascript", "image/svg+xml",
)

# Maps id(playwright_request) -> our internal CapturedRequest.id for the
# lifetime of that request (cleared on finish/fail).
_request_id_map: dict[int, str] = {}
_request_start_ms: dict[int, float] = {}


def _now_ms() -> float:
    return time.time() * 1000


def _split_url(url: str) -> tuple[str, str, dict]:
    parsed = urlparse(url)
    domain = parsed.netloc
    path = parsed.path or "/"
    query = dict(parse_qsl(parsed.query, keep_blank_values=True))
    return domain, path, query


def _is_text_like(mime: str | None) -> bool:
    if not mime:
        return False
    return any(mime.startswith(t) for t in TEXT_LIKE_TYPES)


async def register_capture(session_id: str, tab_id: str, context: BrowserContext) -> None:
    """Attach network event listeners to a browser context. Context-level
    listeners fire for every page/tab opened within that context, so a single
    registration covers all tabs belonging to this Playwright session."""

    context.on("request", lambda req: _on_request(session_id, tab_id, req))
    context.on("response", lambda res: _on_response(session_id, tab_id, res))
    context.on("requestfinished", lambda req: _on_request_finished(session_id, tab_id, req))
    context.on("requestfailed", lambda req: _on_request_failed(session_id, tab_id, req))


def _on_request(session_id: str, tab_id: str, request: Request) -> None:
    import asyncio
    asyncio.create_task(_handle_request(session_id, tab_id, request))


def _on_response(session_id: str, tab_id: str, response: Response) -> None:
    import asyncio
    asyncio.create_task(_handle_response(session_id, tab_id, response))


def _on_request_finished(session_id: str, tab_id: str, request: Request) -> None:
    import asyncio
    asyncio.create_task(_handle_finished(session_id, tab_id, request))


def _on_request_failed(session_id: str, tab_id: str, request: Request) -> None:
    import asyncio
    asyncio.create_task(_handle_failed(session_id, tab_id, request))


def _resolved_tab_id(request: Request, fallback: str) -> str:
    from app.services.browser_service import resolve_tab_id
    try:
        page = request.frame.page if request.frame else None
    except Exception:
        page = None
    return resolve_tab_id(page) or fallback


async def _handle_request(session_id: str, tab_id: str, request: Request) -> None:
    try:
        tab_id = _resolved_tab_id(request, tab_id)
        req_key = id(request)
        internal_id = uuid.uuid4().hex
        _request_id_map[req_key] = internal_id
        _request_start_ms[req_key] = _now_ms()

        domain, path, query = _split_url(request.url)
        body = None
        body_b64 = False
        try:
            post_data = request.post_data
            if post_data:
                body = post_data
        except Exception:
            pass

        headers = await request.all_headers()

        record = CapturedRequest(
            id=internal_id,
            session_id=session_id,
            tab_id=tab_id,
            url=request.url,
            method=request.method,
            domain=domain,
            path=path,
            query_params=query,
            resource_type=request.resource_type,
            request_headers=headers,
            request_body=body,
            request_body_is_base64=body_b64,
            initiator=(request.frame.url if request.frame else None),
            timestamp=datetime.utcnow(),
            started_at_ms=_request_start_ms[req_key],
        )

        async with async_session_maker() as db:
            db.add(record)
            await db.commit()
            await db.refresh(record)

        await ws_manager.broadcast(session_id, {
            "type": "request_started",
            "payload": {
                "id": internal_id,
                "tab_id": tab_id,
                "url": request.url,
                "method": request.method,
                "domain": domain,
                "path": path,
                "resource_type": request.resource_type,
                "timestamp": record.timestamp.isoformat(),
            },
        })
    except Exception:
        logger.exception("Failed to handle request event")


async def _handle_response(session_id: str, tab_id: str, response: Response) -> None:
    try:
        req_key = id(response.request)
        internal_id = _request_id_map.get(req_key)
        if not internal_id:
            return

        headers = await response.all_headers()
        security = {}
        try:
            sec = await response.security_details()
            if sec:
                security = dict(sec)
        except Exception:
            pass

        server_addr = None
        try:
            addr = await response.server_addr()
            if addr:
                server_addr = addr.get("ipAddress")
        except Exception:
            pass

        async with async_session_maker() as db:
            from sqlalchemy import select
            result = await db.execute(select(CapturedRequest).where(CapturedRequest.id == internal_id))
            record = result.scalar_one_or_none()
            if not record:
                return
            record.status = response.status
            record.status_text = response.status_text
            record.protocol = response.request.headers.get(":scheme") or None
            record.response_headers = headers
            record.mime_type = headers.get("content-type", "").split(";")[0] or None
            record.remote_ip = server_addr
            record.is_redirect = 300 <= response.status < 400
            record.security = security
            await db.commit()

        await ws_manager.broadcast(session_id, {
            "type": "request_updated",
            "payload": {
                "id": internal_id,
                "status": response.status,
                "status_text": response.status_text,
                "mime_type": record.mime_type,
            },
        })
    except Exception:
        logger.exception("Failed to handle response event")


async def _handle_finished(session_id: str, tab_id: str, request: Request) -> None:
    try:
        req_key = id(request)
        internal_id = _request_id_map.pop(req_key, None)
        start_ms = _request_start_ms.pop(req_key, None)
        if not internal_id:
            return

        finished_ms = _now_ms()
        duration = (finished_ms - start_ms) if start_ms else None

        response_body: str | None = None
        response_size = 0
        truncated = False
        response_is_b64 = False
        mime = None

        try:
            response = await request.response()
            if response:
                mime = (await response.header_value("content-type")) or ""
                mime = mime.split(";")[0] if mime else None
                body_bytes = await response.body()
                response_size = len(body_bytes)
                if response_size > settings.max_body_capture_bytes:
                    truncated = True
                    body_bytes = body_bytes[: settings.max_body_capture_bytes]
                if _is_text_like(mime):
                    response_body = body_bytes.decode("utf-8", errors="replace")
                else:
                    import base64
                    response_body = base64.b64encode(body_bytes).decode("ascii")
                    response_is_b64 = True
        except Exception:
            pass

        request_size = 0
        try:
            post_data = request.post_data_buffer
            if post_data:
                request_size = len(post_data)
        except Exception:
            pass

        timing = {}
        try:
            t = await request.timing()
            timing = dict(t) if t else {}
        except Exception:
            pass

        async with async_session_maker() as db:
            from sqlalchemy import select
            result = await db.execute(select(CapturedRequest).where(CapturedRequest.id == internal_id))
            record = result.scalar_one_or_none()
            if not record:
                return
            record.finished_at_ms = finished_ms
            record.duration_ms = duration
            record.response_body = response_body
            record.response_body_truncated = truncated
            record.response_body_is_base64 = response_is_b64
            record.response_size = response_size
            record.request_size = request_size
            record.timing = timing
            if mime and not record.mime_type:
                record.mime_type = mime
            await db.commit()

        await ws_manager.broadcast(session_id, {
            "type": "request_finished",
            "payload": {
                "id": internal_id,
                "duration_ms": duration,
                "response_size": response_size,
            },
        })
    except Exception:
        logger.exception("Failed to handle requestfinished event")


async def _handle_failed(session_id: str, tab_id: str, request: Request) -> None:
    try:
        req_key = id(request)
        internal_id = _request_id_map.pop(req_key, None)
        _request_start_ms.pop(req_key, None)
        if not internal_id:
            return

        async with async_session_maker() as db:
            from sqlalchemy import select
            result = await db.execute(select(CapturedRequest).where(CapturedRequest.id == internal_id))
            record = result.scalar_one_or_none()
            if not record:
                return
            record.failed = True
            record.failure_text = request.failure
            await db.commit()

        await ws_manager.broadcast(session_id, {
            "type": "request_failed",
            "payload": {"id": internal_id, "failure_text": request.failure},
        })
    except Exception:
        logger.exception("Failed to handle requestfailed event")
