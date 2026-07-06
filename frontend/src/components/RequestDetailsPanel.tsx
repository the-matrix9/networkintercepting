import { useEffect, useState } from "react";
import clsx from "clsx";
import { Copy, X, FileCode2 } from "lucide-react";
import type { RequestDetail } from "../types";
import { getRequestDetail } from "../api/client";
import { formatBytes, formatMs, statusColor, methodColor, copyToClipboard } from "../utils/format";
import BodyViewer from "./BodyViewer";
import { useToast } from "./Toast";

const TABS = ["General", "Headers", "Cookies", "Query", "Payload", "Response", "Timing", "Security"] as const;
type Tab = (typeof TABS)[number];

interface Props {
  requestId: string;
  onClose: () => void;
  onOpenCodeGen: (requestId: string) => void;
}

export default function RequestDetailsPanel({ requestId, onClose, onOpenCodeGen }: Props) {
  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [tab, setTab] = useState<Tab>("General");
  const { push } = useToast();

  useEffect(() => {
    let cancelled = false;
    getRequestDetail(requestId).then((d) => { if (!cancelled) setDetail(d); });
    return () => { cancelled = true; };
  }, [requestId]);

  if (!detail) {
    return (
      <div className="w-[420px] shrink-0 border-l border-base-700 bg-base-900 flex items-center justify-center text-sm text-slate-500">
        Loading…
      </div>
    );
  }

  const copyHeaders = async (headers: Record<string, string>) => {
    const ok = await copyToClipboard(Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join("\n"));
    push(ok ? "Headers copied" : "Copy failed", ok ? "success" : "error");
  };

  return (
    <div className="w-[420px] shrink-0 border-l border-base-700 bg-base-900 flex flex-col overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-base-700">
        <span className={clsx("font-mono text-xs font-semibold", methodColor(detail.method))}>{detail.method}</span>
        <span className={clsx("font-mono text-xs font-semibold", statusColor(detail.status))}>{detail.status ?? "—"}</span>
        <span className="flex-1 truncate text-xs text-slate-400" title={detail.url}>{detail.url}</span>
        <button
          onClick={() => onOpenCodeGen(detail.id)}
          className="icon-btn"
          title="Generate code"
        >
          <FileCode2 size={15} />
        </button>
        <button onClick={onClose} className="icon-btn" title="Close"><X size={15} /></button>
      </div>

      <div className="flex overflow-x-auto border-b border-base-700 text-xs shrink-0 scrollbar-thin">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={clsx(
              "px-3 py-2 whitespace-nowrap border-b-2 transition-colors",
              tab === t ? "border-accent text-accent" : "border-transparent text-slate-500 hover:text-slate-300"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin text-xs">
        {tab === "General" && (
          <div className="p-3 flex flex-col gap-2">
            <Row label="Full URL" value={detail.url} mono wrap />
            <Row label="Method" value={detail.method} mono />
            <Row label="Status" value={`${detail.status ?? "—"} ${detail.status_text ?? ""}`} mono />
            <Row label="Remote Address" value={detail.remote_ip || "—"} mono />
            <Row label="Protocol" value={detail.protocol || "—"} mono />
            <Row label="Resource Type" value={detail.resource_type} mono />
            <Row label="MIME Type" value={detail.mime_type || "—"} mono />
            <Row label="Request Size" value={formatBytes(detail.request_size)} mono />
            <Row label="Response Size" value={formatBytes(detail.response_size)} mono />
            <Row label="Duration" value={formatMs(detail.duration_ms)} mono />
            <Row label="Initiator" value={detail.initiator || "—"} mono wrap />
            {detail.failed && <Row label="Failure" value={detail.failure_text || "unknown"} mono />}
          </div>
        )}

        {tab === "Headers" && (
          <div className="flex flex-col">
            <HeaderBlock title="Request Headers" headers={detail.request_headers} onCopy={copyHeaders} />
            <HeaderBlock title="Response Headers" headers={detail.response_headers} onCopy={copyHeaders} />
          </div>
        )}

        {tab === "Cookies" && (
          <HeaderBlock title="Cookies" headers={detail.request_cookies} onCopy={copyHeaders} empty="No cookies for this request" />
        )}

        {tab === "Query" && (
          <HeaderBlock title="Query Parameters" headers={detail.query_params as Record<string, string>} onCopy={copyHeaders} empty="No query parameters" />
        )}

        {tab === "Payload" && (
          <BodyViewer
            body={detail.request_body}
            isBase64={detail.request_body_is_base64}
            mimeType={detail.request_headers["content-type"] || detail.request_headers["Content-Type"] || null}
            label="Request body"
          />
        )}

        {tab === "Response" && (
          <BodyViewer
            body={detail.response_body}
            isBase64={detail.response_body_is_base64}
            mimeType={detail.mime_type}
            truncated={detail.response_body_truncated}
            label="Response body"
          />
        )}

        {tab === "Timing" && (
          <div className="p-3 flex flex-col gap-2">
            {Object.keys(detail.timing).length === 0 && <p className="text-slate-600 italic">No timing data available</p>}
            {Object.entries(detail.timing).map(([k, v]) => (
              <Row key={k} label={k} value={typeof v === "number" ? `${v.toFixed(2)} ms` : String(v)} mono />
            ))}
          </div>
        )}

        {tab === "Security" && (
          <div className="p-3 flex flex-col gap-2">
            {Object.keys(detail.security).length === 0 && (
              <p className="text-slate-600 italic">No certificate/security details available for this request</p>
            )}
            {Object.entries(detail.security).map(([k, v]) => (
              <Row key={k} label={k} value={String(v)} mono wrap />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, mono, wrap }: { label: string; value: string; mono?: boolean; wrap?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] uppercase tracking-wide text-slate-500">{label}</span>
      <span className={clsx("text-slate-200", mono && "font-mono", wrap ? "break-all" : "truncate")}>{value}</span>
    </div>
  );
}

function HeaderBlock({
  title, headers, onCopy, empty,
}: { title: string; headers: Record<string, string>; onCopy: (h: Record<string, string>) => void; empty?: string }) {
  const entries = Object.entries(headers || {});
  return (
    <div className="border-b border-base-800">
      <div className="flex items-center justify-between px-3 py-2 bg-base-850/40">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{title}</span>
        {entries.length > 0 && (
          <button onClick={() => onCopy(headers)} className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-200">
            <Copy size={11} /> Copy
          </button>
        )}
      </div>
      <div className="px-3 pb-3 flex flex-col gap-1.5">
        {entries.length === 0 && <p className="text-slate-600 italic">{empty || "None"}</p>}
        {entries.map(([k, v]) => (
          <div key={k} className="flex gap-2 font-mono text-[11px] break-all">
            <span className="text-accent shrink-0">{k}:</span>
            <span className="text-slate-300">{String(v)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
