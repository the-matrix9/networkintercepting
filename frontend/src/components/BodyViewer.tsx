import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import { Copy, Code2, Eye } from "lucide-react";
import { copyToClipboard } from "../utils/format";
import { useToast } from "./Toast";

interface Props {
  body: string | null;
  isBase64: boolean;
  mimeType: string | null;
  truncated?: boolean;
  label: string;
}

function detectLanguage(mime: string | null, body: string | null): string {
  if (mime?.includes("json")) return "json";
  if (mime?.includes("html")) return "html";
  if (mime?.includes("javascript")) return "javascript";
  if (mime?.includes("css")) return "css";
  if (mime?.includes("xml")) return "xml";
  if (body && body.trim().startsWith("{")) return "json";
  return "plaintext";
}

export default function BodyViewer({ body, isBase64, mimeType, truncated, label }: Props) {
  const { push } = useToast();
  const [rendered, setRendered] = useState(false);
  const isImage = mimeType?.startsWith("image/") ?? false;
  const language = useMemo(() => detectLanguage(mimeType, body), [mimeType, body]);

  const prettyBody = useMemo(() => {
    if (!body || isBase64) return body ?? "";
    if (language === "json") {
      try {
        return JSON.stringify(JSON.parse(body), null, 2);
      } catch {
        return body;
      }
    }
    return body;
  }, [body, language, isBase64]);

  if (!body) {
    return <div className="text-xs text-slate-600 italic p-3">No {label.toLowerCase()} body</div>;
  }

  if (isImage && isBase64) {
    return (
      <div className="p-3 flex flex-col items-center gap-2">
        <img
          src={`data:${mimeType};base64,${body}`}
          alt={`${label} preview`}
          className="max-w-full max-h-96 rounded border border-base-700"
        />
        <span className="text-[11px] text-slate-500">{mimeType}</span>
      </div>
    );
  }

  if (isBase64) {
    return (
      <div className="p-3 text-xs text-slate-500 italic">
        Binary content ({mimeType || "unknown type"}) — {body.length} base64 chars, not displayed as text.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-end gap-2 px-2 py-1 border-b border-base-800">
        {truncated && (
          <span className="text-[10px] text-status-redirect mr-auto">Truncated — body exceeds capture limit</span>
        )}
        {language === "html" && (
          <button
            onClick={() => setRendered((r) => !r)}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 px-1.5 py-0.5 rounded hover:bg-base-800"
          >
            {rendered ? <Code2 size={12} /> : <Eye size={12} />}
            {rendered ? "Source" : "Preview"}
          </button>
        )}
        <button
          onClick={async () => {
            const ok = await copyToClipboard(prettyBody);
            push(ok ? `${label} copied` : "Copy failed", ok ? "success" : "error");
          }}
          className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 px-1.5 py-0.5 rounded hover:bg-base-800"
        >
          <Copy size={12} /> Copy
        </button>
      </div>

      {rendered && language === "html" ? (
        <iframe
          title="html-preview"
          sandbox=""
          srcDoc={prettyBody}
          className="flex-1 w-full bg-white min-h-[300px]"
        />
      ) : (
        <div className="flex-1 min-h-[240px]">
          <Editor
            height="100%"
            language={language}
            value={prettyBody}
            theme="vs-dark"
            options={{
              readOnly: true,
              minimap: { enabled: false },
              fontSize: 12,
              wordWrap: "on",
              scrollBeyondLastLine: false,
            }}
          />
        </div>
      )}
    </div>
  );
}
