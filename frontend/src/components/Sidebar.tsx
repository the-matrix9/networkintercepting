import { Search } from "lucide-react";
import { HTTP_METHODS, RESOURCE_TYPES, type Filters } from "../types";
import clsx from "clsx";

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  requestCount: number;
}

export default function Sidebar({ filters, onChange, requestCount }: Props) {
  const toggleResourceType = (rt: string) => {
    onChange({ ...filters, resourceType: filters.resourceType === rt ? null : rt });
  };
  const toggleMethod = (m: string) => {
    onChange({ ...filters, method: filters.method === m ? null : m });
  };

  return (
    <aside className="w-56 shrink-0 border-r border-base-700 bg-base-900 flex flex-col overflow-y-auto scrollbar-thin">
      <div className="p-3 border-b border-base-800">
        <div className="flex items-center gap-2 bg-base-800 border border-base-600 rounded px-2 py-1.5">
          <Search size={13} className="text-slate-500 shrink-0" />
          <input
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search URL, header, body..."
            className="flex-1 bg-transparent outline-none text-xs text-slate-200 placeholder:text-slate-600"
          />
        </div>
        <p className="text-[11px] text-slate-500 mt-2">{requestCount} requests</p>
      </div>

      <div className="p-3 border-b border-base-800">
        <h4 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Method</h4>
        <div className="flex flex-wrap gap-1.5">
          {HTTP_METHODS.map((m) => (
            <button
              key={m}
              onClick={() => toggleMethod(m)}
              className={clsx(
                "text-[11px] px-2 py-0.5 rounded border transition-colors",
                filters.method === m
                  ? "bg-accent/20 border-accent text-accent"
                  : "border-base-600 text-slate-400 hover:border-base-500"
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="p-3 border-b border-base-800">
        <h4 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Type</h4>
        <div className="flex flex-col gap-1">
          {RESOURCE_TYPES.map((rt) => (
            <label key={rt} className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer hover:text-slate-200">
              <input
                type="checkbox"
                checked={filters.resourceType === rt}
                onChange={() => toggleResourceType(rt)}
                className="accent-accent"
              />
              {rt}
            </label>
          ))}
        </div>
      </div>

      <div className="p-3">
        <h4 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Status</h4>
        <div className="flex flex-wrap gap-1.5">
          {[200, 301, 400, 401, 403, 404, 500].map((s) => (
            <button
              key={s}
              onClick={() => onChange({ ...filters, status: filters.status === s ? null : s })}
              className={clsx(
                "text-[11px] px-2 py-0.5 rounded border transition-colors",
                filters.status === s
                  ? "bg-accent/20 border-accent text-accent"
                  : "border-base-600 text-slate-400 hover:border-base-500"
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
