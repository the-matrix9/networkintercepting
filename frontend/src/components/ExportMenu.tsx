import { useState, useRef, useEffect } from "react";
import { Download, ChevronDown } from "lucide-react";
import { exportUrl } from "../api/client";

interface Props {
  sessionId: string;
}

const FORMATS: { id: "har" | "json" | "csv" | "txt"; label: string }[] = [
  { id: "har", label: "HAR" },
  { id: "json", label: "JSON" },
  { id: "csv", label: "CSV" },
  { id: "txt", label: "Plain Text" },
];

export default function ExportMenu({ sessionId }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white bg-base-800 hover:bg-base-700 border border-base-600 px-2.5 py-1.5 rounded"
      >
        <Download size={13} /> Export <ChevronDown size={12} />
      </button>
      {open && (
        <div className="absolute right-0 mt-1 w-40 bg-base-800 border border-base-600 rounded shadow-lg z-20 overflow-hidden">
          {FORMATS.map((f) => (
            <a
              key={f.id}
              href={exportUrl(sessionId, f.id)}
              download
              onClick={() => setOpen(false)}
              className="block px-3 py-2 text-xs text-slate-300 hover:bg-base-700 hover:text-white"
            >
              Export as {f.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
