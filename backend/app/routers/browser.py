from fastapi import APIRouter, HTTPException

from app.schemas.schemas import (
    BrowserStartRequest, BrowserStartResponse, BrowserOpenRequest,
    BrowserNavRequest, NewTabRequest,
)
from app.services.browser_service import browser_service
from app.core.logging import logger

router = APIRouter(prefix="/browser", tags=["browser"])


@router.post("/start", response_model=BrowserStartResponse)
async def start_browser(req: BrowserStartRequest):
    try:
        session_id, tab_id = await browser_service.start_session(
            req.browser_type, req.headless, req.incognito
        )
    except Exception as e:
        logger.exception("Failed to start browser")
        raise HTTPException(status_code=500, detail=str(e))

    return BrowserStartResponse(
        session_id=session_id,
        tab_id=tab_id,
        browser_type=req.browser_type,
        headless=req.headless,
        incognito=req.incognito,
        status="running",
    )


@router.post("/stop")
async def stop_browser(session_id: str):
    await browser_service.stop_session(session_id)
    return {"status": "stopped", "session_id": session_id}


@router.post("/open")
async def open_url(req: BrowserOpenRequest):
    try:
        tab_id = await browser_service.open_url(req.session_id, req.tab_id, req.url)
    except KeyError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return {"tab_id": tab_id, "url": browser_service.current_url(req.session_id, tab_id)}


@router.post("/tab")
async def new_tab(req: NewTabRequest):
    tab_id = await browser_service.new_tab(req.session_id, req.url)
    return {"tab_id": tab_id}


@router.delete("/tab/{session_id}/{tab_id}")
async def close_tab(session_id: str, tab_id: str):
    await browser_service.close_tab(session_id, tab_id)
    return {"status": "closed"}


@router.post("/back")
async def back(req: BrowserNavRequest):
    await browser_service.go_back(req.session_id, req.tab_id)
    return {"url": browser_service.current_url(req.session_id, req.tab_id)}


@router.post("/forward")
async def forward(req: BrowserNavRequest):
    await browser_service.go_forward(req.session_id, req.tab_id)
    return {"url": browser_service.current_url(req.session_id, req.tab_id)}


@router.post("/reload")
async def reload(req: BrowserNavRequest):
    await browser_service.reload(req.session_id, req.tab_id)
    return {"url": browser_service.current_url(req.session_id, req.tab_id)}


@router.post("/stop-loading")
async def stop_loading(req: BrowserNavRequest):
    await browser_service.stop_loading(req.session_id, req.tab_id)
    return {"status": "stopped"}
