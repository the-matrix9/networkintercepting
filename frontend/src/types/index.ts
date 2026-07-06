export type BrowserType = "chromium" | "firefox" | "webkit";

export interface BrowserSessionInfo {
  session_id: string;
  tab_id: string;
  browser_type: BrowserType;
  headless: boolean;
  incognito: boolean;
  status: string;
}

export interface RequestSummary {
  id: string;
  session_id: string;
  tab_id: string | null;
  url: string;
  method: string;
  domain: string;
  path: string;
  query_params: Record<string, any>;
  status: number | null;
  status_text: string | null;
  protocol: string | null;
  resource_type: string;
  mime_type: string | null;
  remote_ip: string | null;
  request_headers: Record<string, string>;
  response_headers: Record<string, string>;
  request_cookies: Record<string, string>;
  request_size: number;
  response_size: number;
  initiator: string | null;
  is_redirect: boolean;
  redirected_from: string | null;
  failed: boolean;
  failure_text: string | null;
  timestamp: string;
  duration_ms: number | null;
  timing: Record<string, any>;
}

export interface RequestDetail extends RequestSummary {
  request_body: string | null;
  response_body: string | null;
  response_body_truncated: boolean;
  request_body_is_base64: boolean;
  response_body_is_base64: boolean;
  security: Record<string, any>;
}

export interface Stats {
  total_requests: number;
  successful: number;
  failed: number;
  avg_response_time_ms: number;
  total_transferred_bytes: number;
  top_domains: { key: string; count: number }[];
  top_methods: { key: string; count: number }[];
  top_status_codes: { key: string; count: number }[];
}

export interface Filters {
  method: string | null;
  status: number | null;
  resourceType: string | null;
  domain: string | null;
  search: string;
}

export const RESOURCE_TYPES = [
  "document", "stylesheet", "script", "image", "font", "xhr", "fetch",
  "websocket", "media", "manifest", "other",
] as const;

export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"] as const;

export const CODEGEN_LANGUAGES = [
  { id: "curl", label: "cURL" },
  { id: "python-requests", label: "Python Requests" },
  { id: "python-httpx", label: "Python HTTPX" },
  { id: "javascript-fetch", label: "JavaScript Fetch" },
  { id: "javascript-axios", label: "Axios" },
  { id: "node-https", label: "Node HTTPS" },
  { id: "node-fetch", label: "Node Fetch" },
  { id: "go", label: "Go" },
  { id: "java", label: "Java" },
  { id: "php-curl", label: "PHP cURL" },
  { id: "ruby", label: "Ruby" },
  { id: "csharp", label: "C#" },
  { id: "rust", label: "Rust" },
  { id: "kotlin", label: "Kotlin" },
  { id: "swift", label: "Swift" },
] as const;
