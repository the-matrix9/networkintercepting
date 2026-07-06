import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell,
} from "recharts";
import { getStats } from "../api/client";
import type { Stats } from "../types";
import { formatBytes, formatMs } from "../utils/format";

interface Props {
  sessionId: string | null;
  refreshKey: number;
}

const PIE_COLORS = ["#3fb6a8", "#5fb0f0", "#e0b34d", "#c98ee0", "#f06767", "#5fd97a", "#f0975f"];

export default function StatsDashboard({ sessionId, refreshKey }: Props) {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    getStats(sessionId).then((s) => { if (!cancelled) setStats(s); });
    return () => { cancelled = true; };
  }, [sessionId, refreshKey]);

  if (!sessionId) {
    return <div className="flex-1 flex items-center justify-center text-sm text-slate-600">Launch a browser session to see statistics.</div>;
  }
  if (!stats) {
    return <div className="flex-1 flex items-center justify-center text-sm text-slate-600">Loading stats…</div>;
  }

  const cards = [
    { label: "Total Requests", value: stats.total_requests },
    { label: "Successful", value: stats.successful, className: "text-status-ok" },
    { label: "Failed", value: stats.failed, className: "text-status-server" },
    { label: "Avg Response Time", value: formatMs(stats.avg_response_time_ms) },
    { label: "Transferred", value: formatBytes(stats.total_transferred_bytes) },
  ];

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin p-6 bg-base-950">
      <div className="grid grid-cols-5 gap-4 mb-8">
        {cards.map((c) => (
          <div key={c.label} className="bg-base-900 border border-base-700 rounded-lg p-4">
            <p className="text-[11px] uppercase tracking-wide text-slate-500 mb-1">{c.label}</p>
            <p className={`text-2xl font-semibold ${c.className || "text-slate-100"}`}>{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-base-900 border border-base-700 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Top Domains</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats.top_domains} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#212838" horizontal={false} />
              <XAxis type="number" stroke="#64748b" fontSize={11} />
              <YAxis type="category" dataKey="key" stroke="#64748b" fontSize={10} width={110} />
              <Tooltip contentStyle={{ background: "#171d2c", border: "1px solid #2c3548", fontSize: 12 }} />
              <Bar dataKey="count" fill="#3fb6a8" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-base-900 border border-base-700 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Methods</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={stats.top_methods} dataKey="count" nameKey="key" outerRadius={80} label>
                {stats.top_methods.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ background: "#171d2c", border: "1px solid #2c3548", fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-base-900 border border-base-700 rounded-lg p-4 col-span-2">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Status Codes</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={stats.top_status_codes}>
              <CartesianGrid strokeDasharray="3 3" stroke="#212838" />
              <XAxis dataKey="key" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={{ background: "#171d2c", border: "1px solid #2c3548", fontSize: 12 }} />
              <Bar dataKey="count" fill="#5fb0f0" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
