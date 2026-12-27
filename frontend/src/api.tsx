import axios from "axios";
import { useState, useEffect, createContext, useContext } from "react";
export type User = { email: string; token: string; role: string };
export type Market = {
  id: number;
  name: string;
  state: string;
  district: string;
  active: boolean;
  lat?: number;
  lon?: number;
  minimum: number;
};
export type Crop = { id: number; name: string; active: boolean };
export type Quote = {
  id: number;
  commodity_id: number;
  market_id: number;
  commodity: string;
  market: string;
  district: string;
  state: string;
  variety: string;
  modal: number;
  low: number;
  high: number;
  price_date: string;
  updated_at: string;
  source: string;
  archived: boolean;
  demo: boolean;
};
export type Prices = {
  items: Quote[];
  today: string;
  demo: boolean;
  maxAge: number;
  total: number;
};
export type Result = {
  quote: Quote;
  km: number;
  net: number;
  perKg: number;
  transport: number;
  expenses: number;
  extras: number;
  revenue: number;
};
export type Saved = {
  id: number;
  created_at: string;
  snapshot: {
    input: Record<string, string | number>;
    origin: string;
    results: Result[];
    warnings: string[];
    explanation: string;
    difference: number | null;
  };
};
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 60000,
});
export const session = () =>
  JSON.parse(sessionStorage.getItem("session") || "null") as User | null;
// A sleeping Render instance can take longer to start than our API timeout.
// Share one readiness check and only retry the GET, never a credentials POST.
export function readinessGate(url: string) {
  let pending: Promise<void> | undefined;
  let readyUntil = 0;
  async function wait() {
    const deadline = Date.now() + 180_000;
    while (Date.now() < deadline) {
      try {
        const response = await axios.get(url, {
          timeout: Math.max(1, Math.min(25_000, deadline - Date.now())),
        });
        if (response.data?.status === "UP") {
          readyUntil = Date.now() + 60_000;
          return;
        }
      } catch (e) {
        if (!axios.isAxiosError(e) || (e.response && e.response.status < 500))
          throw e;
      }
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    throw new Error("API_NOT_READY");
  }
  return () => {
    if (Date.now() < readyUntil) return Promise.resolve();
    return (pending ??= wait().finally(() => {
      pending = undefined;
    }));
  };
}
const base = new URL(api.defaults.baseURL || "/api", window.location.origin);
const ready = base.hostname.endsWith(".onrender.com")
  ? readinessGate(new URL("/health", base).href)
  : undefined;
const isAuth = (url?: string) => url?.startsWith("/auth/");
api.interceptors.request.use(async (c) => {
  await ready?.();
  const u = session();
  if (u && !isAuth(c.url)) c.headers.Authorization = "Bearer " + u.token;
  return c;
});
api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (e.response?.status === 401 && !isAuth(e.config?.url) && session()) {
      sessionStorage.removeItem("session");
      location.assign("/login");
    }
    return Promise.reject(e);
  },
);
export function message(e: unknown) {
  if (e instanceof Error && e.message === "API_NOT_READY")
    return "AgriFlow is still starting or unavailable. Try again in a minute.";
  if (!axios.isAxiosError(e)) return "Check the input format and try again.";
  if (e.response?.data?.message) return e.response.data.message;
  if (e.response?.status === 401) return "Incorrect email or password.";
  if (e.response?.status === 429)
    return "Too many attempts. Try again in a minute.";
  if (e.code === "ECONNABORTED")
    return "The server took too long to respond. Please try again.";
  if (e.response)
    return (
      "The server returned an error (" +
      e.response.status +
      "). Please try again."
    );
  return "Unable to reach AgriFlow. Check your connection and try again.";
}
export function useData<T>(url: string) {
  const [state, set] = useState<{ key: string; data?: T; error?: string }>({
    key: "",
  });
  useEffect(() => {
    if (!url) return;
    const abort = new AbortController();
    api
      .get<T>(url, { signal: abort.signal })
      .then((r) => set({ key: url, data: r.data }))
      .catch((e) => {
        if (!abort.signal.aborted) set({ key: url, error: message(e) });
      });
    return () => abort.abort();
  }, [url]);
  return state.key === url
    ? state
    : { key: url, data: undefined, error: undefined };
}
export const Context = createContext<{
  user: User | null;
  identify: (user: User | null) => void;
  crops: Crop[];
  markets: Market[];
  meta?: Prices;
  refresh: () => void;
}>({
  user: null,
  identify: () => {},
  crops: [],
  markets: [],
  refresh: () => {},
});
export const useApp = () => useContext(Context);
export const money = (n: number) =>
  "₹" +
  n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export const time = (s: string) =>
  new Date(s).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }) + " IST";
export function Status({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="notice">
      {error}
    </p>
  ) : (
    <p role="status" className="muted p-6">
      Loading…
    </p>
  );
}
export function Source({ q }: { q: Quote }) {
  return (
    <small>
      {q.source} · {date(q.price_date)}
      <br />
      Updated {time(q.updated_at)}
    </small>
  );
}
export function Pager({
  page,
  set,
  more,
}: {
  page: number;
  set: (p: number) => void;
  more: boolean;
}) {
  return (
    <div className="row end">
      <button disabled={!page} onClick={() => set(page - 1)}>
        Previous
      </button>
      Page {page + 1}
      <button disabled={!more} onClick={() => set(page + 1)}>
        Next
      </button>
    </div>
  );
}
