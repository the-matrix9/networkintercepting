from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_session
from app.db.models import CapturedRequest
from app.schemas.schemas import RequestOut, RequestDetailOut

router = APIRouter(tags=["requests"])


@router.get("/requests", response_model=list[RequestOut])
async def list_requests(
    session_id: str,
    tab_id: Optional[str] = None,
    method: Optional[str] = None,
    status: Optional[int] = None,
    resource_type: Optional[str] = None,
    domain: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(200, le=1000),
    offset: int = 0,
    db: AsyncSession = Depends(get_session),
):
    stmt = select(CapturedRequest).where(CapturedRequest.session_id == session_id)

    if tab_id:
        stmt = stmt.where(CapturedRequest.tab_id == tab_id)
    if method:
        stmt = stmt.where(CapturedRequest.method == method.upper())
    if status:
        stmt = stmt.where(CapturedRequest.status == status)
    if resource_type:
        stmt = stmt.where(CapturedRequest.resource_type == resource_type)
    if domain:
        stmt = stmt.where(CapturedRequest.domain.ilike(f"%{domain}%"))
    if search:
        like = f"%{search}%"
        stmt = stmt.where(or_(
            CapturedRequest.url.ilike(like),
            CapturedRequest.domain.ilike(like),
            CapturedRequest.request_body.ilike(like),
            CapturedRequest.response_body.ilike(like),
            CapturedRequest.mime_type.ilike(like),
        ))

    stmt = stmt.order_by(CapturedRequest.timestamp.desc()).offset(offset).limit(limit)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/request/{request_id}", response_model=RequestDetailOut)
async def get_request(request_id: str, db: AsyncSession = Depends(get_session)):
    result = await db.execute(select(CapturedRequest).where(CapturedRequest.id == request_id))
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Request not found")
    return record
