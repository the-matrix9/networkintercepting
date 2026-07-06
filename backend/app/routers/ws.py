from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query

from app.services.ws_manager import ws_manager
from app.core.logging import logger

router = APIRouter(tags=["websocket"])


@router.websocket("/ws/network")
async def ws_network(websocket: WebSocket, session_id: str = Query(...)):
    await ws_manager.connect(session_id, websocket)
    try:
        while True:
            # Client -> server messages aren't required for capture streaming,
            # but we read to detect disconnects and allow future ping/pong or
            # client-side filters sent over the same socket.
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("WS error on session=%s", session_id)
    finally:
        await ws_manager.disconnect(session_id, websocket)
