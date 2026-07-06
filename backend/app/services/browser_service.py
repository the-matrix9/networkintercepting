import uuid
from dataclasses import dataclass, field

from playwright.async_api import async_playwright, Playwright, Browser, BrowserContext, Page

from app.core.logging import logger
from app.services.capture_service import register_capture


@dataclass
class SessionHandle:
    session_id: str
    browser_type: str
    headless: bool
    incognito: bool
    browser: Browser
    context: BrowserContext
    pages: dict[str, Page] = field(default_factory=dict)
    active_tab_id: str | None = None


# Global page-object-id -> tab_id map, shared with capture_service so that
# context-level network events (which only expose a Frame, not "which tab")
# can be attributed to the correct tab in the API/UI.
_page_tab_map: dict[int, str] = {}


def resolve_tab_id(page: Page | None) -> str | None:
    if page is None:
        return None
    return _page_tab_map.get(id(page))


class BrowserService:
    """Owns the single Playwright driver process and every browser
    session/context/page launched on behalf of API callers."""

    def __init__(self) -> None:
        self._playwright: Playwright | None = None
        self._sessions: dict[str, SessionHandle] = {}

    async def startup(self) -> None:
        self._playwright = await async_playwright().start()
        logger.info("Playwright driver started")

    async def shutdown(self) -> None:
        for sid in list(self._sessions.keys()):
            await self.stop_session(sid)
        if self._playwright:
            await self._playwright.stop()
        logger.info("Playwright driver stopped")

    async def start_session(self, browser_type: str, headless: bool, incognito: bool) -> tuple[str, str]:
        assert self._playwright is not None
        launcher = getattr(self._playwright, browser_type)

        # Managed platforms (Railway, most PaaS) don't let you grant extra
        # container capabilities, so Chromium's own sandbox can't set up its
        # user namespaces. --no-sandbox works around that. Not needed (and
        # not used) for firefox/webkit, and not needed at all if you deploy
        # with cap_add: SYS_ADMIN (see docker-compose.yml) on your own VPS.
        launch_args = ["--no-sandbox", "--disable-setuid-sandbox"] if browser_type == "chromium" else []
        browser = await launcher.launch(headless=headless, args=launch_args)
        context = await browser.new_context(
            ignore_https_errors=True,
            viewport={"width": 1366, "height": 850},
        )

        session_id = uuid.uuid4().hex
        await register_capture(session_id, "", context)

        page = await context.new_page()
        tab_id = uuid.uuid4().hex
        _page_tab_map[id(page)] = tab_id

        handle = SessionHandle(
            session_id=session_id,
            browser_type=browser_type,
            headless=headless,
            incognito=incognito,
            browser=browser,
            context=context,
            pages={tab_id: page},
            active_tab_id=tab_id,
        )
        self._sessions[session_id] = handle
        logger.info("Started %s session=%s tab=%s", browser_type, session_id, tab_id)
        return session_id, tab_id

    async def stop_session(self, session_id: str) -> None:
        handle = self._sessions.pop(session_id, None)
        if not handle:
            return
        try:
            await handle.context.close()
        except Exception:
            pass
        try:
            await handle.browser.close()
        except Exception:
            pass
        logger.info("Stopped session=%s", session_id)

    async def new_tab(self, session_id: str, url: str = "about:blank") -> str:
        handle = self._get(session_id)
        page = await handle.context.new_page()
        tab_id = uuid.uuid4().hex
        handle.pages[tab_id] = page
        handle.active_tab_id = tab_id
        _page_tab_map[id(page)] = tab_id
        if url and url != "about:blank":
            await page.goto(self._normalize_url(url))
        return tab_id

    async def open_url(self, session_id: str, tab_id: str | None, url: str) -> str:
        handle = self._get(session_id)
        tid = tab_id or handle.active_tab_id
        page = handle.pages.get(tid)
        if not page:
            raise KeyError("tab not found")
        await page.goto(self._normalize_url(url), wait_until="domcontentloaded")
        return tid

    async def go_back(self, session_id: str, tab_id: str) -> None:
        page = self._get_page(session_id, tab_id)
        await page.go_back()

    async def go_forward(self, session_id: str, tab_id: str) -> None:
        page = self._get_page(session_id, tab_id)
        await page.go_forward()

    async def reload(self, session_id: str, tab_id: str) -> None:
        page = self._get_page(session_id, tab_id)
        await page.reload()

    async def stop_loading(self, session_id: str, tab_id: str) -> None:
        page = self._get_page(session_id, tab_id)
        try:
            await page.evaluate("window.stop()")
        except Exception:
            pass

    async def close_tab(self, session_id: str, tab_id: str) -> None:
        handle = self._get(session_id)
        page = handle.pages.pop(tab_id, None)
        if page:
            _page_tab_map.pop(id(page), None)
            await page.close()
        if handle.active_tab_id == tab_id:
            handle.active_tab_id = next(iter(handle.pages), None)

    def current_url(self, session_id: str, tab_id: str) -> str:
        page = self._get_page(session_id, tab_id)
        return page.url

    def _get(self, session_id: str) -> SessionHandle:
        handle = self._sessions.get(session_id)
        if not handle:
            raise KeyError(f"unknown session {session_id}")
        return handle

    def _get_page(self, session_id: str, tab_id: str) -> Page:
        handle = self._get(session_id)
        page = handle.pages.get(tab_id)
        if not page:
            raise KeyError(f"unknown tab {tab_id}")
        return page

    @staticmethod
    def _normalize_url(url: str) -> str:
        url = url.strip()
        if not url:
            return "about:blank"
        if "://" not in url and not url.startswith("about:"):
            url = f"https://{url}"
        return url


browser_service = BrowserService()
