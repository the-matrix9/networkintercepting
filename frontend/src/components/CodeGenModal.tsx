import { useEffect, useState } from "react";
import Editor from "@monaco-editor/react";
import { X, Copy } from "lucide-react";
import { CODEGEN_LANGUAGES } from "../types";
import { generateCode } from "../api/client";
import { copyToClipboard } from "../utils/format";
import { useToast } from "./Toast";

interface Props {
  requestId: string;
  onClose: () => void;
}

const MONACO_LANG: Record<string, string> = {
  curl: "shell", "python-requests": "python", "python-httpx": "python",
  "javascript-fetch": "javascript", "javascript-axios": "javascript",
  "node-https": "javascript", "node-fetch": "javascript",
  go: "go", java: "java", "php-curl": "php", ruby: "ruby",
  csharp: "csharp", rust: "rust", kotlin: "kotlin", swift: "swift",
};

export default function CodeGenModal({ requestId, onClose }: Props) {
  const [language, setLanguage] = useState("curl");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const { push } = useToast();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    generateCode(requestId, language)
      .then((c) => { if (!cancelled) setCode(c); })
      .catch(() => { if (!cancelled) setCode("// Failed to generate code for this request/language"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [requestId, language]);

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-8" onClick={onClose}>
      <div
        className="bg-base-900 border border-base-700 rounded-lg w-full max-w-3xl h-[70vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-base-700">
          <h3 className="text-sm font-semibold text-slate-200">Generate Code</h3>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="ml-3 bg-base-800 border border-base-600 rounded px-2 py-1 text-xs text-slate-200"
          >
            {CODEGEN_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>
          <button
            onClick={async () => {
              const ok = await copyToClipboard(code);
              push(ok ? "Code copied" : "Copy failed", ok ? "success" : "error");
            }}
            className="ml-auto flex items-center gap-1.5 text-xs bg-accent/20 hover:bg-accent/30 text-accent px-2.5 py-1.5 rounded"
          >
            <Copy size={13} /> Copy
          </button>
          <button onClick={onClose} className="icon-btn"><X size={16} /></button>
        </div>
        <div className="flex-1 relative">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500 bg-base-900/60 z-10">
              Generating…
            </div>
          )}
          <Editor
            height="100%"
            language={MONACO_LANG[language] || "plaintext"}
            value={code}
            theme="vs-dark"
            options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, wordWrap: "on" }}
          />
        </div>
      </div>
    </div>
  );
}
