import axios from "axios";
import type {
  BrowserSessionInfo, BrowserType, Filters, RequestDetail, RequestSummary, Stats,
} from "../types";

// In dev, Vite's proxy (see vite.config.ts) forwards /api and /ws to the
// FastAPI backend on :8000. In production, set VITE_API_BASE / VITE_WS_BASE
// (see docker-compose.yml + nginx.conf) if the frontend is served from a
// different origin than the backend.
const API_BASE = import.meta.env.VITE_API_BASE || "/api";
const WS_BASE = import.meta.env.VITE_WS_BASE || "";

const api = axios.create({ baseURL: API_BASE });

export async function startBrowser(
  browserType: BrowserType, headless: boolean, incognito: boolean,
): Promise<BrowserSessionInfo> {
  const { data } = await api.post("/browser/start", {
    browser_type: browserType, headless, incognito,
  });
  return data;
}

export async function stopBrowser(sessionId: string): Promise<void> {
  await api.post("/browser/stop", null, { params: { session_id: sessionId } });
}

export async function openUrl(sessionId: string, tabId: string, url: string) {
  const { data } = await api.post("/browser/open", { session_id: sessionId, tab_id: tabId, url });
  return data as { tab_id: string; url: string };
}

export async function newTab(sessionId: string, url = "about:blank") {
  const { data } = await api.post("/browser/tab", { session_id: sessionId, url });
  return data as { tab_id: string };
}

export async function closeTab(sessionId: string, tabId: string) {
  await api.delete(`/browser/tab/${sessionId}/${tabId}`);
}

export async function navBack(sessionId: string, tabId: string) {
  const { data } = await api.post("/browser/back", { session_id: sessionId, tab_id: tabId });
  return data as { url: string };
}

export async function navForward(sessionId: string, tabId: string) {
  const { data } = await api.post("/browser/forward", { session_id: sessionId, tab_id: tabId });
  return data as { url: string };
}

export async function navReload(sessionId: string, tabId: string) {
  const { data } = await api.post("/browser/reload", { session_id: sessionId, tab_id: tabId });
  return data as { url: string };
}

export async function navStop(sessionId: string, tabId: string) {
  await api.post("/browser/stop-loading", { session_id: sessionId, tab_id: tabId });
}

export async function listRequests(
  sessionId: string, tabId: string | null, filters: Filters,
): Promise<RequestSummary[]> {
  const params: Record<string, any> = { session_id: sessionId };
  if (tabId) params.tab_id = tabId;
  if (filters.method) params.method = filters.method;
  if (filters.status) params.status = filters.status;
  if (filters.resourceType) params.resource_type = filters.resourceType;
  if (filters.domain) params.domain = filters.domain;
  if (filters.search) params.search = filters.search;
  const { data } = await api.get("/requests", { params });
  return data;
}

export async function getRequestDetail(id: string): Promise<RequestDetail> {
  const { data } = await api.get(`/request/${id}`);
  return data;
}

export async function getStats(sessionId: string): Promise<Stats> {
  const { data } = await api.get("/stats", { params: { session_id: sessionId } });
  return data;
}

export function exportUrl(sessionId: string, format: "har" | "json" | "csv" | "txt"): string {
  return `/api/export/${format}?session_id=${encodeURIComponent(sessionId)}`;
}

export async function generateCode(requestId: string, language: string): Promise<string> {
  const { data } = await api.get(`/generate/${language}/${requestId}`, { responseType: "text" });
  return data;
}

export function wsUrl(sessionId: string): string {
  if (WS_BASE) {
    return `${WS_BASE}/ws/network?session_id=${encodeURIComponent(sessionId)}`;
  }
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${window.location.host}/ws/network?session_id=${encodeURIComponent(sessionId)}`;
}

export default api;
