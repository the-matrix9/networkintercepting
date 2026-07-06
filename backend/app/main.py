from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.logging import setup_logging, logger
from app.db.database import init_db
from app.services.browser_service import browser_service
from app.routers import browser, requests as requests_router, stats, export_router, generate, ws


@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging()
    logger.info("Starting %s", settings.app_name)
    await init_db()
    await browser_service.startup()
    yield
    logger.info("Shutting down %s", settings.app_name)
    await browser_service.shutdown()


app = FastAPI(
    title=settings.app_name,
    description="Browser network inspection API: launches controlled Playwright "
                 "browser sessions and streams their network activity in real time.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(browser.router)
app.include_router(requests_router.router)
app.include_router(stats.router)
app.include_router(export_router.router)
app.include_router(generate.router)
app.include_router(ws.router)


@app.get("/health")
async def health():
    return {"status": "ok", "app": settings.app_name}
