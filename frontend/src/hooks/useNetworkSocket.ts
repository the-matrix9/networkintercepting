import { useCallback, useEffect, useRef, useState } from "react";
import { wsUrl, getRequestDetail } from "../api/client";
import type { RequestSummary } from "../types";

type LiveEvent =
  | { type: "request_started"; payload: Partial<RequestSummary> & { id: string } }
  | { type: "request_updated"; payload: { id: string; status: number; status_text: string; mime_type: string | null } }
  | { type: "request_finished"; payload: { id: string; duration_ms: number; response_size: number } }
  | { type: "request_failed"; payload: { id: string; failure_text: string } };

export function useNetworkSocket(sessionId: string | null, onEvent?: (evt: LiveEvent) => void) {
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef<number>(0);
  const closedByUs = useRef(false);

  const connect = useCallback(() => {
    if (!sessionId) return;
    closedByUs.current = false;
    const ws = new WebSocket(wsUrl(sessionId));
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      retryRef.current = 0;
    };

    ws.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as LiveEvent;
        onEvent?.(parsed);
      } catch {
        /* ignore malformed frames */
      }
    };

    ws.onclose = () => {
      setConnected(false);
      if (!closedByUs.current) {
        const delay = Math.min(1000 * 2 ** retryRef.current, 8000);
        retryRef.current += 1;
        setTimeout(connect, delay);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    connect();
    return () => {
      closedByUs.current = true;
      wsRef.current?.close();
    };
  }, [connect]);

  return { connected };
}

export async function fetchDetailSafely(id: string) {
  try {
    return await getRequestDetail(id);
  } catch {
    return null;
  }
}
