import { useState } from "react";
import {
  Play, Square, ArrowLeft, ArrowRight, RotateCw, X as StopIcon,
  Plus, Chrome, Compass,
} from "lucide-react";
import type { BrowserSessionInfo, BrowserType } from "../types";
import clsx from "clsx";

interface Props {
  session: BrowserSessionInfo | null;
  currentUrl: string;
  loading: boolean;
  connected: boolean;
  onStart: (type: BrowserType, headless: boolean, incognito: boolean) => void;
  onStop: () => void;
  onNavigate: (url: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onStopLoading: () => void;
  onNewTab: () => void;
}

const BROWSERS: { id: BrowserType; label: string }[] = [
  { id: "chromium", label: "Chromium" },
  { id: "firefox", label: "Firefox" },
  { id: "webkit", label: "WebKit" },
];

export default function TopToolbar(props: Props) {
  const [urlInput, setUrlInput] = useState("");
  const [browserType, setBrowserType] = useState<BrowserType>("chromium");
  const [headless, setHeadless] = useState(true);
  const [incognito, setIncognito] = useState(true);

  const running = !!props.session;

  return (
    <div className="flex flex-col border-b border-base-700 bg-base-900">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-base-800">
        {!running ? (
          <>
            <select
              value={browserType}
              onChange={(e) => setBrowserType(e.target.value as BrowserType)}
              className="bg-base-800 border border-base-600 rounded px-2 py-1 text-sm text-slate-200"
            >
              {BROWSERS.map((b) => (
                <option key={b.id} value={b.id}>{b.label}</option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer select-none">
              <input type="checkbox" checked={headless} onChange={(e) => setHeadless(e.target.checked)} />
              Headless
            </label>
            <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer select-none">
              <input type="checkbox" checked={incognito} onChange={(e) => setIncognito(e.target.checked)} />
              Incognito
            </label>
            <button
              onClick={() => props.onStart(browserType, headless, incognito)}
              className="ml-auto flex items-center gap-1.5 bg-accent hover:bg-accent-bright text-base-950 font-medium text-sm px-3 py-1.5 rounded transition-colors"
            >
              <Play size={14} /> Launch Browser
            </button>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <Chrome size={13} />
              {props.session?.browser_type} · session {props.session?.session_id.slice(0, 8)}
            </span>
            <span className={clsx(
              "flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border",
              props.connected ? "border-status-ok/40 text-status-ok" : "border-status-server/40 text-status-server"
            )}>
              <span className={clsx("w-1.5 h-1.5 rounded-full", props.connected ? "bg-status-ok animate-pulse-dot" : "bg-status-server")} />
              {props.connected ? "Live" : "Disconnected"}
            </span>
            <button
              onClick={props.onStop}
              className="ml-auto flex items-center gap-1.5 bg-status-server/20 hover:bg-status-server/30 text-status-server font-medium text-xs px-3 py-1.5 rounded transition-colors"
            >
              <Square size={13} /> Stop Session
            </button>
          </>
        )}
      </div>

      {running && (
        <div className="flex items-center gap-1.5 px-3 py-2">
          <button onClick={props.onBack} className="icon-btn" title="Back"><ArrowLeft size={16} /></button>
          <button onClick={props.onForward} className="icon-btn" title="Forward"><ArrowRight size={16} /></button>
          <button onClick={props.onReload} className="icon-btn" title="Reload"><RotateCw size={15} /></button>
          <button onClick={props.onStopLoading} className="icon-btn" title="Stop loading"><StopIcon size={16} /></button>

          <form
            className="flex-1 flex items-center gap-2 bg-base-800 border border-base-600 rounded-full px-3 py-1.5 mx-1"
            onSubmit={(e) => { e.preventDefault(); if (urlInput.trim()) props.onNavigate(urlInput.trim()); }}
          >
            <Compass size={14} className="text-slate-500 shrink-0" />
            <input
              value={urlInput || props.currentUrl}
              onChange={(e) => setUrlInput(e.target.value)}
              onFocus={(e) => e.target.select()}
              placeholder="Enter a URL and press Enter"
              className="flex-1 bg-transparent outline-none text-sm text-slate-200 placeholder:text-slate-600"
            />
            {props.loading && (
              <span className="w-3 h-3 rounded-full border-2 border-accent border-t-transparent animate-spin shrink-0" />
            )}
          </form>

          <button onClick={props.onNewTab} className="icon-btn" title="New tab"><Plus size={16} /></button>
        </div>
      )}
    </div>
  );
}
