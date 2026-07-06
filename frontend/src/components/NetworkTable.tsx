import type { RequestSummary } from "../types";
import { methodColor, statusColor, formatBytes, formatMs, formatTime } from "../utils/format";
import clsx from "clsx";

interface Props {
  requests: RequestSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const COLS = [
  { key: "name", label: "Name", width: "minmax(180px, 2fr)" },
  { key: "method", label: "Method", width: "70px" },
  { key: "status", label: "Status", width: "60px" },
  { key: "type", label: "Type", width: "80px" },
  { key: "domain", label: "Domain", width: "minmax(120px, 1fr)" },
  { key: "size", label: "Size", width: "70px" },
  { key: "time", label: "Time", width: "70px" },
  { key: "stamp", label: "Timestamp", width: "90px" },
];

export default function NetworkTable({ requests, selectedId, onSelect }: Props) {
  const gridCols = COLS.map((c) => c.width).join(" ");

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-base-950">
      <div
        className="grid text-[11px] uppercase tracking-wide text-slate-500 border-b border-base-700 px-2 py-1.5 sticky top-0 bg-base-900 z-10"
        style={{ gridTemplateColumns: gridCols }}
      >
        {COLS.map((c) => <div key={c.key} className="px-1.5 truncate">{c.label}</div>)}
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {requests.length === 0 && (
          <div className="flex items-center justify-center h-full text-sm text-slate-600">
            No requests captured yet. Launch a browser and navigate to a URL to begin.
          </div>
        )}
        {requests.map((r) => (
          <div
            key={r.id}
            onClick={() => onSelect(r.id)}
            className={clsx(
              "grid px-2 py-1 text-xs border-b border-base-900 cursor-pointer hover:bg-base-800/60 transition-colors",
              selectedId === r.id && "bg-accent/10 hover:bg-accent/10"
            )}
            style={{ gridTemplateColumns: gridCols }}
          >
            <div className="px-1.5 truncate font-mono text-slate-300" title={r.url}>{r.path || r.url}</div>
            <div className={clsx("px-1.5 truncate font-mono", methodColor(r.method))}>{r.method}</div>
            <div className={clsx("px-1.5 truncate font-mono", r.failed ? "text-status-server" : statusColor(r.status))}>
              {r.failed ? "err" : (r.status ?? "…")}
            </div>
            <div className="px-1.5 truncate text-slate-400">{r.resource_type}</div>
            <div className="px-1.5 truncate text-slate-400" title={r.domain}>{r.domain}</div>
            <div className="px-1.5 truncate text-slate-400">{formatBytes(r.response_size)}</div>
            <div className="px-1.5 truncate text-slate-400">{formatMs(r.duration_ms)}</div>
            <div className="px-1.5 truncate text-slate-500">{formatTime(r.timestamp)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
