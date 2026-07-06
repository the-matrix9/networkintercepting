import csv
import io
import json
from datetime import datetime

from app.db.models import CapturedRequest

HAR_CREATOR = {"name": "Network Inspector", "version": "1.0"}


def to_har(requests: list[CapturedRequest]) -> dict:
    entries = []
    for r in requests:
        entries.append({
            "startedDateTime": r.timestamp.isoformat() + "Z",
            "time": r.duration_ms or 0,
            "request": {
                "method": r.method,
                "url": r.url,
                "httpVersion": r.protocol or "HTTP/1.1",
                "headers": [{"name": k, "value": str(v)} for k, v in (r.request_headers or {}).items()],
                "queryString": [{"name": k, "value": str(v)} for k, v in (r.query_params or {}).items()],
                "cookies": [{"name": k, "value": str(v)} for k, v in (r.request_cookies or {}).items()],
                "postData": ({"mimeType": r.mime_type or "text/plain", "text": r.request_body or ""}
                             if r.request_body else None),
                "headersSize": -1,
                "bodySize": r.request_size or 0,
            },
            "response": {
                "status": r.status or 0,
                "statusText": r.status_text or "",
                "httpVersion": r.protocol or "HTTP/1.1",
                "headers": [{"name": k, "value": str(v)} for k, v in (r.response_headers or {}).items()],
                "content": {
                    "size": r.response_size or 0,
                    "mimeType": r.mime_type or "",
                    "text": (r.response_body or "") if not r.response_body_is_base64 else "",
                    "encoding": "base64" if r.response_body_is_base64 else "",
                },
                "redirectURL": "",
                "headersSize": -1,
                "bodySize": r.response_size or 0,
            },
            "cache": {},
            "timings": {
                "send": 0,
                "wait": r.duration_ms or 0,
                "receive": 0,
            },
        })

    return {
        "log": {
            "version": "1.2",
            "creator": HAR_CREATOR,
            "entries": entries,
        }
    }


def to_json(requests: list[CapturedRequest]) -> list[dict]:
    out = []
    for r in requests:
        out.append({
            "id": r.id,
            "url": r.url,
            "method": r.method,
            "status": r.status,
            "domain": r.domain,
            "path": r.path,
            "resource_type": r.resource_type,
            "mime_type": r.mime_type,
            "request_headers": r.request_headers,
            "response_headers": r.response_headers,
            "request_body": r.request_body,
            "response_body": r.response_body,
            "duration_ms": r.duration_ms,
            "request_size": r.request_size,
            "response_size": r.response_size,
            "timestamp": r.timestamp.isoformat(),
        })
    return out


def to_csv(requests: list[CapturedRequest]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "id", "timestamp", "method", "url", "status", "resource_type",
        "mime_type", "duration_ms", "request_size", "response_size",
    ])
    for r in requests:
        writer.writerow([
            r.id, r.timestamp.isoformat(), r.method, r.url, r.status,
            r.resource_type, r.mime_type, r.duration_ms, r.request_size, r.response_size,
        ])
    return buf.getvalue()


def to_txt(requests: list[CapturedRequest]) -> str:
    lines = []
    for r in requests:
        lines.append(f"{r.method} {r.url}")
        lines.append(f"Status: {r.status} {r.status_text or ''}")
        lines.append(f"Type: {r.resource_type}  Mime: {r.mime_type}")
        lines.append(f"Duration: {r.duration_ms} ms  Size: {r.response_size} bytes")
        lines.append("-" * 60)
    return "\n".join(lines)


def request_as_curl(r: CapturedRequest) -> str:
    parts = [f"curl -X {r.method} '{r.url}'"]
    for k, v in (r.request_headers or {}).items():
        if k.lower() in ("content-length", "host"):
            continue
        parts.append(f"-H '{k}: {v}'")
    if r.request_body and not r.request_body_is_base64:
        parts.append(f"--data-raw '{r.request_body}'")
    return " \\\n  ".join(parts)
