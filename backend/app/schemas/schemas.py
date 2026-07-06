from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

BrowserType = Literal["chromium", "firefox", "webkit"]


class BrowserStartRequest(BaseModel):
    browser_type: BrowserType = "chromium"
    headless: bool = True
    incognito: bool = True


class BrowserStartResponse(BaseModel):
    session_id: str
    tab_id: str
    browser_type: BrowserType
    headless: bool
    incognito: bool
    status: str


class BrowserOpenRequest(BaseModel):
    session_id: str
    tab_id: Optional[str] = None
    url: str


class BrowserNavRequest(BaseModel):
    session_id: str
    tab_id: str


class NewTabRequest(BaseModel):
    session_id: str
    url: str = "about:blank"


class RequestOut(BaseModel):
    id: str
    session_id: str
    tab_id: Optional[str]
    url: str
    method: str
    domain: str
    path: str
    query_params: dict[str, Any]
    status: Optional[int]
    status_text: Optional[str]
    protocol: Optional[str]
    resource_type: str
    mime_type: Optional[str]
    remote_ip: Optional[str]
    request_headers: dict[str, Any]
    response_headers: dict[str, Any]
    request_cookies: dict[str, Any]
    request_size: int
    response_size: int
    initiator: Optional[str]
    is_redirect: bool
    redirected_from: Optional[str]
    failed: bool
    failure_text: Optional[str]
    timestamp: datetime
    duration_ms: Optional[float]
    timing: dict[str, Any]

    class Config:
        from_attributes = True


class RequestDetailOut(RequestOut):
    request_body: Optional[str]
    response_body: Optional[str]
    response_body_truncated: bool
    request_body_is_base64: bool
    response_body_is_base64: bool
    security: dict[str, Any]


class StatsOut(BaseModel):
    total_requests: int
    successful: int
    failed: int
    avg_response_time_ms: float
    total_transferred_bytes: int
    top_domains: list[dict[str, Any]]
    top_methods: list[dict[str, Any]]
    top_status_codes: list[dict[str, Any]]


class CodeGenRequest(BaseModel):
    language: str


class WSMessage(BaseModel):
    type: str
    payload: dict[str, Any] = Field(default_factory=dict)
