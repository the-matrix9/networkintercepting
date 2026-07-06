import uuid
from datetime import datetime

from sqlalchemy import String, Integer, Float, Text, DateTime, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


def gen_id() -> str:
    return uuid.uuid4().hex


class BrowserSession(Base):
    __tablename__ = "browser_sessions"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=gen_id)
    browser_type: Mapped[str] = mapped_column(String(20))  # chromium/firefox/webkit
    headless: Mapped[bool] = mapped_column(default=True)
    incognito: Mapped[bool] = mapped_column(default=True)
    status: Mapped[str] = mapped_column(String(20), default="running")  # running/stopped
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    stopped_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    requests: Mapped[list["CapturedRequest"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )
    tabs: Mapped[list["BrowserTab"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class BrowserTab(Base):
    __tablename__ = "browser_tabs"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=gen_id)
    session_id: Mapped[str] = mapped_column(ForeignKey("browser_sessions.id"))
    url: Mapped[str] = mapped_column(String(2048), default="about:blank")
    title: Mapped[str] = mapped_column(String(512), default="")
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    session: Mapped["BrowserSession"] = relationship(back_populates="tabs")


class CapturedRequest(Base):
    __tablename__ = "captured_requests"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=gen_id)
    session_id: Mapped[str] = mapped_column(ForeignKey("browser_sessions.id"))
    tab_id: Mapped[str | None] = mapped_column(String(32), nullable=True)

    url: Mapped[str] = mapped_column(Text)
    method: Mapped[str] = mapped_column(String(10))
    domain: Mapped[str] = mapped_column(String(255), index=True)
    path: Mapped[str] = mapped_column(Text)
    query_params: Mapped[dict] = mapped_column(JSON, default=dict)

    status: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status_text: Mapped[str | None] = mapped_column(String(64), nullable=True)
    protocol: Mapped[str | None] = mapped_column(String(20), nullable=True)
    resource_type: Mapped[str] = mapped_column(String(30), index=True)
    mime_type: Mapped[str | None] = mapped_column(String(120), nullable=True)
    remote_ip: Mapped[str | None] = mapped_column(String(64), nullable=True)

    request_headers: Mapped[dict] = mapped_column(JSON, default=dict)
    response_headers: Mapped[dict] = mapped_column(JSON, default=dict)
    request_cookies: Mapped[dict] = mapped_column(JSON, default=dict)

    request_body: Mapped[str | None] = mapped_column(Text, nullable=True)
    response_body: Mapped[str | None] = mapped_column(Text, nullable=True)
    response_body_truncated: Mapped[bool] = mapped_column(default=False)
    request_body_is_base64: Mapped[bool] = mapped_column(default=False)
    response_body_is_base64: Mapped[bool] = mapped_column(default=False)

    request_size: Mapped[int] = mapped_column(Integer, default=0)
    response_size: Mapped[int] = mapped_column(Integer, default=0)

    initiator: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_redirect: Mapped[bool] = mapped_column(default=False)
    redirected_from: Mapped[str | None] = mapped_column(String(32), nullable=True)
    failed: Mapped[bool] = mapped_column(default=False)
    failure_text: Mapped[str | None] = mapped_column(String(255), nullable=True)

    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    started_at_ms: Mapped[float] = mapped_column(Float, default=0.0)
    finished_at_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    duration_ms: Mapped[float | None] = mapped_column(Float, nullable=True)

    timing: Mapped[dict] = mapped_column(JSON, default=dict)
    security: Mapped[dict] = mapped_column(JSON, default=dict)

    session: Mapped["BrowserSession"] = relationship(back_populates="requests")


class WebSocketFrame(Base):
    __tablename__ = "websocket_frames"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=gen_id)
    session_id: Mapped[str] = mapped_column(ForeignKey("browser_sessions.id"))
    ws_url: Mapped[str] = mapped_column(Text)
    direction: Mapped[str] = mapped_column(String(10))  # sent/received
    opcode: Mapped[str] = mapped_column(String(10))  # text/binary
    payload: Mapped[str] = mapped_column(Text)
    close_code: Mapped[int | None] = mapped_column(Integer, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
