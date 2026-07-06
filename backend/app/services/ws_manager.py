import asyncio
import json
from typing import Any

from fastapi import WebSocket

from app.core.logging import logger


class WSConnectionManager:
    """Tracks live WebSocket clients, grouped by browser session id, and
    broadcasts capture events to every client subscribed to that session."""

    def __init__(self) -> None:
        self._connections: dict[str, set[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, session_id: str, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self._connections.setdefault(session_id, set()).add(ws)
        logger.info("WS client connected to session=%s", session_id)

    async def disconnect(self, session_id: str, ws: WebSocket) -> None:
        async with self._lock:
            conns = self._connections.get(session_id)
            if conns and ws in conns:
                conns.discard(ws)
                if not conns:
                    self._connections.pop(session_id, None)
        logger.info("WS client disconnected from session=%s", session_id)

    async def broadcast(self, session_id: str, message: dict[str, Any]) -> None:
        conns = self._connections.get(session_id)
        if not conns:
            return
        data = json.dumps(message, default=str)
        dead: list[WebSocket] = []
        for conn in list(conns):
            try:
                await conn.send_text(data)
            except Exception:
                dead.append(conn)
        if dead:
            async with self._lock:
                for d in dead:
                    conns.discard(d)


ws_manager = WSConnectionManager()
