from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import PlainTextResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_session
from app.db.models import CapturedRequest
from app.services import codegen_service, export_service

router = APIRouter(prefix="/generate", tags=["generate"])


@router.get("/languages")
async def list_languages():
    return {"languages": codegen_service.SUPPORTED_LANGUAGES}


@router.get("/curl/{request_id}", response_class=PlainTextResponse)
async def generate_curl(request_id: str, db: AsyncSession = Depends(get_session)):
    record = await _get(request_id, db)
    return export_service.request_as_curl(record)


@router.get("/{language}/{request_id}", response_class=PlainTextResponse)
async def generate_code(language: str, request_id: str, db: AsyncSession = Depends(get_session)):
    record = await _get(request_id, db)
    try:
        return codegen_service.generate(record, language)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


async def _get(request_id: str, db: AsyncSession) -> CapturedRequest:
    result = await db.execute(select(CapturedRequest).where(CapturedRequest.id == request_id))
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Request not found")
    return record
