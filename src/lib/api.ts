export const IS_PRODUCTION = ["true", "1", "yes", "on"].includes(
  (process.env.NEXT_PUBLIC_IS_PRODUCTION || "false").trim().toLowerCase()
);

const LOCAL_API_URL =
  process.env.NEXT_PUBLIC_API_URL_LOCAL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:8081";

const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_URL_PROD ||
  "https://backendleads-production.up.railway.app";

export const API_BASE = (IS_PRODUCTION ? PROD_API_URL : LOCAL_API_URL).replace(
  /\/+$/,
  ""
);

const ENV_APP_NAME = (process.env.NEXT_PUBLIC_APP_NAME || "").trim();
export const APP_NAME =
  !ENV_APP_NAME || ENV_APP_NAME.toLowerCase() === "maps leads"
    ? "Prospex AI"
    : ENV_APP_NAME;

const TOKEN_STORAGE_KEY = "ml-jwt-token";

export function getAuthToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setAuthToken(token: string) {
  if (typeof window === "undefined") return;
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {}
}

export function clearAuthToken() {
  setAuthToken("");
}

export interface AuthUser {
  authenticated: boolean;
  auth_enabled: boolean;
  user: string;
  name: string;
  role: "admin" | "cliente";
  plan: string;
  token_type?: string;
  token_expires_at?: string;
  token_days_left?: number;
}

export interface JobProgress {
  keywords_done: number;
  keywords_total: number;
  places: number;
  percent: number;
  stage: string;
  reviews_done?: number;
  reviews_total?: number;
}

export interface JobItem {
  ID: string;
  Name: string;
  Date: string;
  Status: "pending" | "working" | "ok" | "failed";
  Error: string;
  Owner?: string;
  Progress: JobProgress;
}

export interface CityOption {
  label: string;
  lat: string;
  lon: string;
  country: string;
  kind?: "city" | "address";
}

export interface LeadRow {
  title?: string;
  category?: string;
  phone?: string;
  emails?: string;
  website?: string;
  address?: string;
  latitude?: string;
  longitude?: string;
  link?: string;
  review_rating?: string;
  review_count?: string;
  instagram?: string;
  facebook?: string;
  linkedin?: string;
  tiktok?: string;
  youtube?: string;
  x?: string;
  [key: string]: string | undefined;
}

export interface ClientUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  plan: string;
  active: boolean;
  created_at: string;
  last_login: string;
}

export interface HealthStatus {
  status: string;
  version: string;
  web_mode: boolean;
  auth_enabled: boolean;
  database?: {
    configured: boolean;
    connected?: boolean;
    status?: string;
    name: string;
    url_masked?: string;
  };
}

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };
  const token = getAuthToken();
  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (init.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });
  if (res.status === 401) {
    clearAuthToken();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
    const err = await res.json().catch(() => ({ message: "Autenticação necessária." }));
    throw new Error(err.message || "Autenticação necessária.");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: `Erro HTTP ${res.status}` }));
    throw new Error(err.message || err.error || `Erro HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function downloadJobFile(job: JobItem, fmt: "leads" | "csv" | "json") {
  const query = fmt === "csv" ? "" : `?format=${fmt}`;
  const token = getAuthToken();
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${API_BASE}/api/v1/jobs/${job.ID}/download${query}`, {
    credentials: "include",
    headers,
  });
  if (!res.ok) {
    throw new Error("Ainda não há empresas disponíveis para download nesta busca.");
  }
  const blob = await res.blob();
  const slug =
    job.Name.normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "empresas";
  const ext = fmt === "leads" ? "-empresas.csv" : `.${fmt}`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${slug}-${job.ID.slice(0, 8)}${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function foldText(s: string): string {
  return (s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
