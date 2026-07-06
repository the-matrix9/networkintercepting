export function methodColor(method: string): string {
  switch (method) {
    case "GET": return "text-method-get";
    case "POST": return "text-method-post";
    case "PUT": return "text-method-put";
    case "PATCH": return "text-method-patch";
    case "DELETE": return "text-method-delete";
    default: return "text-slate-300";
  }
}

export function statusColor(status: number | null): string {
  if (!status) return "text-slate-500";
  if (status >= 500) return "text-status-server";
  if (status >= 400) return "text-status-client";
  if (status >= 300) return "text-status-redirect";
  if (status >= 200) return "text-status-ok";
  return "text-slate-400";
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let val = bytes;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i += 1;
  }
  return `${val.toFixed(val >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatMs(ms: number | null): string {
  if (ms === null || ms === undefined) return "-";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }) +
    `.${String(d.getMilliseconds()).padStart(3, "0")}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
