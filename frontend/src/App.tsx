import { useCallback, useEffect, useRef, useState } from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import { Activity, LayoutGrid } from "lucide-react";
import TopToolbar from "./components/TopToolbar";
import Sidebar from "./components/Sidebar";
import NetworkTable from "./components/NetworkTable";
import RequestDetailsPanel from "./components/RequestDetailsPanel";
import CodeGenModal from "./components/CodeGenModal";
import ExportMenu from "./components/ExportMenu";
import StatsDashboard from "./components/StatsDashboard";
import { useToast } from "./components/Toast";
import { useNetworkSocket } from "./hooks/useNetworkSocket";
import * as api from "./api/client";
import type { BrowserSessionInfo, BrowserType, Filters, RequestSummary } from "./types";

const EMPTY_FILTERS: Filters = { method: null, status: null, resourceType: null, domain: null, search: "" };

function NetworkView(props: {
  session: BrowserSessionInfo | null;
  requests: RequestSummary[];
  filters: Filters;
  setFilters: (f: Filters) => void;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  codeGenId: string | null;
  setCodeGenId: (id: string | null) => void;
}) {
  const { session, requests, filters, setFilters, selectedId, setSelectedId, codeGenId, setCodeGenId } = props;
  return (
    <div className="flex flex-1 min-h-0">
      <Sidebar filters={filters} onChange={setFilters} requestCount={requests.length} />
      <NetworkTable requests={requests} selectedId={selectedId} onSelect={setSelectedId} />
      {selectedId && (
        <RequestDetailsPanel
          requestId={selectedId}
          onClose={() => setSelectedId(null)}
          onOpenCodeGen={(id) => setCodeGenId(id)}
        />
      )}
      {codeGenId && <CodeGenModal requestId={codeGenId} onClose={() => setCodeGenId(null)} />}
      {!session && requests.length === 0 && null}
    </div>
  );
}

export default function App() {
  const { push } = useToast();
  const location = useLocation();

  const [session, setSession] = useState<BrowserSessionInfo | null>(null);
  const [currentUrl, setCurrentUrl] = useState("");
  const [navLoading, setNavLoading] = useState(false);
  const [requests, setRequests] = useState<RequestSummary[]>([]);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [codeGenId, setCodeGenId] = useState<string | null>(null);
  const [statsRefreshKey, setStatsRefreshKey] = useState(0);

  const dirtyRef = useRef(false);
  const refreshTimer = useRef<number | null>(null);

  const refreshRequests = useCallback(async () => {
    if (!session) return;
    try {
      const data = await api.listRequests(session.session_id, null, filters);
      setRequests(data);
    } catch {
      /* transient errors are fine, next tick retries */
    }
  }, [session, filters]);

  // Debounced refresh whenever a live WS event marks state dirty.
  useEffect(() => {
    if (refreshTimer.current) window.clearInterval(refreshTimer.current);
    refreshTimer.current = window.setInterval(() => {
      if (dirtyRef.current) {
        dirtyRef.current = false;
        refreshRequests();
        setStatsRefreshKey((k) => k + 1);
      }
    }, 600);
    return () => { if (refreshTimer.current) window.clearInterval(refreshTimer.current); };
  }, [refreshRequests]);

  // Re-fetch immediately whenever filters or session change.
  useEffect(() => { refreshRequests(); }, [refreshRequests]);

  const { connected } = useNetworkSocket(session?.session_id ?? null, () => {
    dirtyRef.current = true;
  });

  const handleStart = async (type: BrowserType, headless: boolean, incognito: boolean) => {
    try {
      const info = await api.startBrowser(type, headless, incognito);
      setSession(info);
      setCurrentUrl("");
      setRequests([]);
      push(`${type} launched`, "success");
    } catch (e: any) {
      push(e?.response?.data?.detail || "Failed to launch browser", "error");
    }
  };

  const handleStop = async () => {
    if (!session) return;
    try {
      await api.stopBrowser(session.session_id);
      push("Session stopped", "info");
    } finally {
      setSession(null);
      setRequests([]);
      setSelectedId(null);
      setCurrentUrl("");
    }
  };

  const withNavLoading = async (fn: () => Promise<any>) => {
    setNavLoading(true);
    try {
      await fn();
    } catch (e: any) {
      push(e?.response?.data?.detail || "Navigation failed", "error");
    } finally {
      setNavLoading(false);
    }
  };

  const handleNavigate = (url: string) =>
    withNavLoading(async () => {
      if (!session) return;
      const res = await api.openUrl(session.session_id, session.tab_id, url);
      setCurrentUrl(res.url);
    });

  const handleBack = () => withNavLoading(async () => {
    if (!session) return;
    const r = await api.navBack(session.session_id, session.tab_id);
    setCurrentUrl(r.url);
  });
  const handleForward = () => withNavLoading(async () => {
    if (!session) return;
    const r = await api.navForward(session.session_id, session.tab_id);
    setCurrentUrl(r.url);
  });
  const handleReload = () => withNavLoading(async () => {
    if (!session) return;
    const r = await api.navReload(session.session_id, session.tab_id);
    setCurrentUrl(r.url);
  });
  const handleStopLoading = () => {
    if (session) api.navStop(session.session_id, session.tab_id);
  };
  const handleNewTab = async () => {
    if (!session) return;
    await api.newTab(session.session_id);
    push("New tab opened", "info");
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-base-950 text-slate-200 font-sans overflow-hidden">
      <TopToolbar
        session={session}
        currentUrl={currentUrl}
        loading={navLoading}
        connected={connected}
        onStart={handleStart}
        onStop={handleStop}
        onNavigate={handleNavigate}
        onBack={handleBack}
        onForward={handleForward}
        onReload={handleReload}
        onStopLoading={handleStopLoading}
        onNewTab={handleNewTab}
      />

      <div className="flex items-center gap-1 px-3 py-1.5 border-b border-base-800 bg-base-900">
        <Link
          to="/"
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded ${location.pathname === "/" ? "bg-base-800 text-accent" : "text-slate-400 hover:text-slate-200"}`}
        >
          <Activity size={13} /> Network
        </Link>
        <Link
          to="/dashboard"
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded ${location.pathname === "/dashboard" ? "bg-base-800 text-accent" : "text-slate-400 hover:text-slate-200"}`}
        >
          <LayoutGrid size={13} /> Dashboard
        </Link>
        {session && <div className="ml-auto"><ExportMenu sessionId={session.session_id} /></div>}
      </div>

      <Routes>
        <Route
          path="/"
          element={
            <NetworkView
              session={session}
              requests={requests}
              filters={filters}
              setFilters={setFilters}
              selectedId={selectedId}
              setSelectedId={setSelectedId}
              codeGenId={codeGenId}
              setCodeGenId={setCodeGenId}
            />
          }
        />
        <Route
          path="/dashboard"
          element={<StatsDashboard sessionId={session?.session_id ?? null} refreshKey={statsRefreshKey} />}
        />
      </Routes>
    </div>
  );
}
