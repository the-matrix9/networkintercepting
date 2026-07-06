from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_session
from app.db.models import CapturedRequest
from app.schemas.schemas import StatsOut

router = APIRouter(tags=["stats"])


@router.get("/stats", response_model=StatsOut)
async def get_stats(session_id: str, db: AsyncSession = Depends(get_session)):
    result = await db.execute(
        select(CapturedRequest).where(CapturedRequest.session_id == session_id)
    )
    rows = result.scalars().all()

    total = len(rows)
    successful = sum(1 for r in rows if r.status and 200 <= r.status < 400)
    failed = sum(1 for r in rows if r.failed or (r.status and r.status >= 400))
    durations = [r.duration_ms for r in rows if r.duration_ms is not None]
    avg_time = sum(durations) / len(durations) if durations else 0.0
    transferred = sum((r.response_size or 0) + (r.request_size or 0) for r in rows)

    domain_counts = Counter(r.domain for r in rows if r.domain)
    method_counts = Counter(r.method for r in rows if r.method)
    status_counts = Counter(str(r.status) for r in rows if r.status)

    def top(counter: Counter, n: int = 10):
        return [{"key": k, "count": v} for k, v in counter.most_common(n)]

    return StatsOut(
        total_requests=total,
        successful=successful,
        failed=failed,
        avg_response_time_ms=round(avg_time, 2),
        total_transferred_bytes=transferred,
        top_domains=top(domain_counts),
        top_methods=top(method_counts),
        top_status_codes=top(status_counts),
    )
