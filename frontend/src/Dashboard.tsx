import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Store,
  Wheat,
  IndianRupee,
  TrendingUp,
  MapPin,
  ArrowUpRight,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import {
  api,
  useApp,
  useData,
  Status,
  money,
  date,
  time,
  message,
  Pager,
  type Prices,
  type Quote,
} from "./api";
const green = "#157649";
const unique = (a: string[]) => [...new Set(a)].sort();
const average = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;
function useCrop() {
  const { crops } = useApp();
  const [params] = useSearchParams();
  const [id, set] = useState(params.get("commodity") || "");
  const crop =
    crops.find((c) => String(c.id) === id) ||
    crops.find((c) => c.name === "Tomato") ||
    crops[0];
  const select = (
    <select
      aria-label="Commodity"
      value={crop?.id || ""}
      onChange={(e) => set(e.target.value)}
    >
      {crops.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
  return { crop, select };
}
export function useAll(path: string) {
  const [s, set] = useState<{ path: string; items?: Quote[]; error?: string }>({
    path: "",
  });
  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    async function load() {
      const items: Quote[] = [];
      for (let page = 0; !abort.signal.aborted; page++) {
        const { data } = await api.get<Prices>(
          path + "&size=500&page=" + page,
          { signal: abort.signal },
        );
        items.push(...data.items);
        if (items.length >= data.total || !data.items.length) break;
      }
      if (!abort.signal.aborted) set({ path, items });
    }
    load().catch((e) => {
      if (!abort.signal.aborted) set({ path, error: message(e) });
    });
    return () => abort.abort();
  }, [path]);
  return path === s.path ? s : { items: undefined, error: undefined };
}
function group(day: string, period: string) {
  if (period === "Monthly") return day.slice(0, 7) + "-01";
  if (period === "Daily") return day;
  const d = new Date(day);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
function TrendChart({
  rows,
  period,
}: {
  rows: Pick<Quote, "price_date" | "modal">[];
  period: string;
}) {
  const groups = new Map<string, number[]>();
  for (const q of rows) {
    const key = group(q.price_date, period);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(q.modal);
  }
  const keys = [...groups.keys()].sort();
  if (keys.length < 2)
    return (
      <p className="empty">
        Not enough historical observations for this interval.
      </p>
    );
  const points: { key: string; value: number | null }[] = [];
  const cursor = new Date(keys[0]);
  const end = new Date(keys[keys.length - 1]);
  while (cursor <= end) {
    const key = cursor.toISOString().slice(0, 10);
    const samples = groups.get(key);
    points.push({ key, value: samples ? average(samples) : null });
    if (period === "Monthly") cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + (period === "Weekly" ? 7 : 1));
  }
  return (
    <>
      <ResponsiveContainer width="100%" height={210}>
        <AreaChart
          data={points}
          margin={{ top: 12, right: 16, bottom: 0, left: -15 }}
        >
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#39ad74" stopOpacity=".29" />
              <stop offset="100%" stopColor="#39ad74" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            strokeDasharray="4 4"
            stroke="#e6ede8"
          />
          <XAxis
            dataKey="key"
            tickFormatter={(v) =>
              points.length > 90 || period !== "Daily"
                ? date(v)
                : date(v).slice(0, -5)
            }
            minTickGap={25}
            tickMargin={10}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={["auto", "auto"]}
            tickFormatter={(v) => "₹" + v}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(v) => [money(Number(v)), "Average / kg"]}
            labelFormatter={(v) => date(String(v))}
          />
          <Area
            type="linear"
            connectNulls={false}
            dot={points.length <= 60 ? { r: 2 } : false}
            dataKey="value"
            stroke={green}
            strokeWidth={2.6}
            fill="url(#area)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      {points.length > keys.length && (
        <small>Gaps indicate periods without reported prices.</small>
      )}
    </>
  );
}
export function Bars({
  points,
}: {
  points: { name: string; value: number }[];
}) {
  return (
    <ResponsiveContainer
      width="100%"
      height={Math.max(210, points.length * 38)}
    >
      <BarChart
        data={points}
        layout="vertical"
        margin={{ right: 72, left: 0, top: 0, bottom: 0 }}
      >
        <XAxis hide type="number" />
        <YAxis
          width={105}
          type="category"
          dataKey="name"
          axisLine={false}
          tickLine={false}
          interval={0}
          tickFormatter={(s) => (s.length > 16 ? s.slice(0, 15) + "…" : s)}
        />
        <Tooltip
          cursor={{ fill: "#f3f7f4" }}
          formatter={(v) => money(Number(v))}
        />
        <Bar
          dataKey="value"
          barSize={16}
          radius={[0, 5, 5, 0]}
          isAnimationActive={false}
          label={{
            position: "right",
            formatter: (v: unknown) => money(Number(v)),
            fill: "#254237",
            fontWeight: 600,
          }}
        >
          {points.map((p, i) => (
            <Cell
              key={i}
              fill={p.value < 0 ? "#bf6149" : i === 0 ? green : "#91cfaa"}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
function Table({ rows }: { rows: Quote[] }) {
  const { meta } = useApp();
  if (!rows.length)
    return <p className="empty">No prices match this selection.</p>;
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {[
              "Commodity",
              "Market",
              "Minimum",
              "Maximum",
              "Modal / kg",
              "Price date",
              "Source · updated (IST)",
            ].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((q) => (
            <tr key={q.id}>
              <td>
                <b>{q.commodity}</b>
                <small>
                  {q.variety.replace(" · Grade Grade ", " · Grade ")}
                </small>
              </td>
              <td>
                {q.market}
                <small>
                  {q.district}, {q.state}
                </small>
              </td>
              <td>{money(q.low)}</td>
              <td>{money(q.high)}</td>
              <td className="green">{money(q.modal)}</td>
              <td>
                {date(q.price_date)}
                {meta &&
                  Date.parse(meta.today) - Date.parse(q.price_date) >
                    meta.maxAge * 86400000 && (
                    <small className="warn">Stale</small>
                  )}
              </td>
              <td>
                {q.source}
                <small>{time(q.updated_at)}</small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Provenance({ rows }: { rows: Quote[] }) {
  return (
    <small>
      {unique(rows.map((q) => q.source)).join(", ")} ·{" "}
      {date(rows.at(-1)!.price_date)} – {date(rows[0].price_date)} · Last import{" "}
      {time(
        rows.reduce((a, b) => (a.updated_at > b.updated_at ? a : b)).updated_at,
      )}
    </small>
  );
}
export function Dashboard() {
  const { meta, user } = useApp(),
    { crop, select } = useCrop();
  const [range, set] = useState("30");
  const latest = useAll(crop ? "/prices/latest?commodity=" + crop.id : "");
  const snapshot = latest.items?.[0];
  const rows = (latest.items || []).filter(
    (q) => q.price_date === snapshot?.price_date,
  );
  const history = useAll(
    crop && snapshot
      ? "/prices/history?commodity=" +
          crop.id +
          "&from=" +
          new Date(Date.parse(snapshot.price_date) - (+range - 1) * 86400000)
            .toISOString()
            .slice(0, 10)
      : "",
  );
  const coverage = useAll("/prices/latest?all=true");
  const grouped = new Map<number, Quote[]>();
  rows.forEach((q) => {
    if (!grouped.has(q.market_id)) grouped.set(q.market_id, []);
    grouped.get(q.market_id)!.push(q);
  });
  const points = [...grouped.values()]
    .map((a) => ({ name: a[0].market, value: average(a.map((q) => q.modal)) }))
    .sort((a, b) => b.value - a.value);
  const values = rows.map((q) => q.modal);
  const cards = [
    {
      label: "Markets covered",
      value: new Set(coverage.items?.map((q) => q.market_id)).size,
      Icon: Store,
    },
    {
      label: "Commodities",
      value: new Set(coverage.items?.map((q) => q.commodity_id)).size,
      Icon: Wheat,
    },
    {
      label: "Average price",
      value: rows.length ? money(average(values)) : "—",
      Icon: IndianRupee,
      unit: "/kg",
    },
    {
      label: "Highest price",
      value: rows.length ? money(Math.max(...values)) : "—",
      Icon: TrendingUp,
      unit: "/kg",
    },
  ];
  return (
    <>
      <section className="hero">
        <div className="eyebrow">
          <MapPin size={14} />
          {meta?.demo
            ? "Nalgonda, Telangana · Demo"
            : snapshot?.archived
              ? "AGMARKNET · Kaggle archive"
              : "India · Mandi prices"}
        </div>
        <h1>{user ? "Welcome back" : "Market overview"}</h1>
        <p>
          {snapshot?.archived
            ? "Historical wholesale prices through " +
              date(snapshot.price_date) +
              ". These are not today's rates."
            : "Compare crop prices and find the best returns for your harvest."}
        </p>
        <Link
          to={snapshot?.archived ? "/trends?commodity=" + crop.id : "/find"}
          className="btn"
        >
          {snapshot?.archived ? "Explore price history" : "Find best market"}{" "}
          <ArrowRight size={17} />
        </Link>
      </section>
      <div className="row between">
        <h2>Market snapshot {snapshot && "· " + date(snapshot.price_date)}</h2>
        {select}
      </div>
      {coverage.error && <Status error={coverage.error} />}
      <div className="cards">
        {cards.map(({ label, value, Icon, unit }) => (
          <article key={label}>
            <div className="symbol">
              <Icon size={21} />
            </div>
            <div>
              <span>{label}</span>
              <strong>
                {value}
                <em>{unit}</em>
              </strong>
            </div>
          </article>
        ))}
      </div>
      {latest.error || (!latest.items && crop) ? (
        <Status error={latest.error} />
      ) : !rows.length ? (
        <div className="panel">
          No quotes available. Check the import status or choose a different
          crop.
        </div>
      ) : (
        <>
          <div className="charts">
            <section className="panel">
              <div className="row between">
                <h3>Price trend</h3>
                <select
                  aria-label="Period"
                  value={range}
                  onChange={(e) => set(e.target.value)}
                >
                  {[7, 14, 30, 90].map((n) => (
                    <option key={n} value={n}>
                      Last {n} days
                    </option>
                  ))}
                </select>
              </div>
              <p className="caption">
                <i />
                {crop.name} · Average modal price (₹/kg)
              </p>
              {history.items ? (
                <TrendChart rows={history.items} period="Daily" />
              ) : (
                <Status error={history.error} />
              )}
              {history.items?.length ? (
                <Provenance rows={history.items} />
              ) : null}
            </section>
            <section className="panel">
              <div className="row between">
                <h3>Market comparison</h3>
                <Link
                  className="icon"
                  aria-label="See market prices"
                  to="/prices"
                >
                  <ArrowUpRight size={19} />
                </Link>
              </div>
              <p className="caption">
                {crop.name} · Top five market averages · Low{" "}
                {money(Math.min(...values))}
                /kg
              </p>
              <Bars points={points.slice(0, 5)} />
              <Provenance rows={rows} />
            </section>
          </div>
          <section className="panel">
            <div className="row between mb-4">
              <h3>Latest recorded prices</h3>
              <Link className="textlink" to="/prices">
                View all <ArrowRight size={15} />
              </Link>
            </div>
            <Table rows={rows.slice(0, 5)} />
          </section>
        </>
      )}
    </>
  );
}
export function PricesPage() {
  const { markets, crops } = useApp();
  const [f, set] = useState<Record<string, string>>({}),
    [page, go] = useState(0);
  const change = (key: string, v: string) => {
    set({ ...f, [key]: v, ...(key === "state" ? { district: "" } : {}) });
    go(0);
  };
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
  const { data, error } = useData<Prices>(
    "/prices/latest?size=20&page=" + page + "&" + params,
  );
  return (
    <section className="panel">
      <h2>Market prices</h2>
      <p>All prices in ₹ per kg. Select a date for historical quotes.</p>
      <div className="filters">
        {["state", "district", "commodity"].map((k) => (
          <label key={k}>
            {k}
            <select
              value={f[k] || ""}
              onChange={(e) => change(k, e.target.value)}
            >
              <option value="">All</option>
              {k === "commodity"
                ? crops.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                : unique(
                    markets
                      .filter(
                        (m) => k === "state" || !f.state || m.state === f.state,
                      )
                      .map((m) => (k === "state" ? m.state : m.district)),
                  ).map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
        ))}
        <label>
          Date
          <input
            type="date"
            value={f.date || ""}
            onChange={(e) => change("date", e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            set({});
            go(0);
          }}
        >
          Reset
        </button>
      </div>
      {data ? (
        <>
          <Table rows={data.items} />
          <Pager page={page} set={go} more={(page + 1) * 20 < data.total} />
        </>
      ) : (
        <Status error={error} />
      )}
    </section>
  );
}
export function Trends() {
  const { markets } = useApp(),
    { crop, select } = useCrop(),
    [market, set] = useState(""),
    [period, choose] = useState("Monthly"),
    [page, go] = useState(0);
  const query = crop
    ? "?commodity=" + crop.id + (market ? "&market=" + market : "")
    : "";
  type Point = Pick<Quote, "price_date" | "modal" | "source"> & {
    reports: number;
    first_date: string;
    last_date: string;
  };
  const { data: items, error } = useData<Point[]>(
    query ? "/prices/trend" + query + "&period=" + period : "",
  );
  const reports = useData<Prices>(
    query ? "/prices/history" + query + "&size=20&page=" + page : "",
  );
  return (
    <section className="panel">
      <h2>Historical prices</h2>
      <p>
        Average modal prices in ₹/kg across available observations. Weeks begin
        on Monday.
      </p>
      <div className="filters" onChange={() => go(0)}>
        {select}
        <select
          aria-label="Market"
          value={market}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">All markets</option>
          {markets.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} · {m.district}
            </option>
          ))}
        </select>
        <select
          aria-label="Interval"
          value={period}
          onChange={(e) => choose(e.target.value)}
        >
          {["Daily", "Weekly", "Monthly"].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
      {!crop ? (
        <p>No crops available.</p>
      ) : items ? (
        <>
          <TrendChart rows={items} period={period} />
          {!!items.length && (
            <p>
              {unique(items.map((q) => q.source)).join(", ")} ·{" "}
              {date(items[0].first_date)} – {date(items.at(-1)!.last_date)} ·{" "}
              {items
                .reduce((sum, x) => sum + x.reports, 0)
                .toLocaleString("en-IN")}{" "}
              observations
            </p>
          )}
          {reports.data ? (
            <>
              <Table rows={reports.data.items} />
              <Pager
                page={page}
                set={go}
                more={reports.data.total > (page + 1) * 20}
              />
            </>
          ) : (
            <Status error={reports.error} />
          )}
        </>
      ) : (
        <Status error={error} />
      )}
    </section>
  );
}
