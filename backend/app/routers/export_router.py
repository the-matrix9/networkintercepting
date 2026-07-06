from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_session
from app.db.models import CapturedRequest
from app.services import export_service

router = APIRouter(prefix="/export", tags=["export"])


async def _fetch(session_id: str, db: AsyncSession) -> list[CapturedRequest]:
    result = await db.execute(
        select(CapturedRequest)
        .where(CapturedRequest.session_id == session_id)
        .order_by(CapturedRequest.timestamp.asc())
    )
    return list(result.scalars().all())


@router.get("/har")
async def export_har(session_id: str, db: AsyncSession = Depends(get_session)):
    rows = await _fetch(session_id, db)
    har = export_service.to_har(rows)
    return JSONResponse(
        content=har,
        headers={"Content-Disposition": "attachment; filename=capture.har"},
    )


@router.get("/json")
async def export_json(session_id: str, db: AsyncSession = Depends(get_session)):
    rows = await _fetch(session_id, db)
    return JSONResponse(
        content=export_service.to_json(rows),
        headers={"Content-Disposition": "attachment; filename=capture.json"},
    )


@router.get("/csv")
async def export_csv(session_id: str, db: AsyncSession = Depends(get_session)):
    rows = await _fetch(session_id, db)
    csv_text = export_service.to_csv(rows)
    return PlainTextResponse(
        content=csv_text, media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=capture.csv"},
    )


@router.get("/txt")
async def export_txt(session_id: str, db: AsyncSession = Depends(get_session)):
    rows = await _fetch(session_id, db)
    txt = export_service.to_txt(rows)
    return PlainTextResponse(
        content=txt,
        headers={"Content-Disposition": "attachment; filename=capture.txt"},
    )
