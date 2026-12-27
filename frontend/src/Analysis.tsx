import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import {
  api,
  useApp,
  useData,
  Source,
  Status,
  Pager,
  money,
  message,
  time,
  type Saved,
  type Result,
} from "./api";
import { Bars, useAll } from "./Dashboard";

export function Find() {
  const { meta, crops } = useApp();
  const [id, choose] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [saved, show] = useState<Saved>();
  const crop =
    id ||
    String((crops.find((c) => c.name === "Tomato") || crops[0])?.id || "");
  const { items, error: loadError } = useAll(
    crop ? "/prices/latest?commodity=" + crop : "",
  );

  const current = items?.filter((q) => !q.archived);
  const varieties = [...new Set(current?.map((q) => q.variety))];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const inputs = Object.fromEntries(new FormData(e.currentTarget));
    wait(true);
    fail("");
    show(undefined);
    try {
      const r = await api.post<Saved>("/recommendations/analyze", inputs);
      show(r.data);
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section className="panel">
        <h2>Find the best market</h2>
        <p>
          Modal prices are historical, not guaranteed. Estimates assume the
          entire lot sells and exclude production costs.
        </p>
        {meta?.demo && (
          <p className="notice">
            Demo prices and illustrative road distances. Use Nalgonda or 508001.
          </p>
        )}
        {items?.length && !current?.length ? (
          <div className="notice">
            Only historical rates are available for this crop. Selling
            recommendations require current prices.{" "}
            <Link className="textlink" to="/trends">
              Explore price history
            </Link>
          </div>
        ) : null}
        <form
          onSubmit={submit}
          onChange={() => {
            show(undefined);
            fail("");
          }}
        >
          <h3>1. Your harvest</h3>
          <div className="fields">
            <label>
              Crop
              <select
                name="commodity"
                value={crop}
                required
                onChange={(e) => choose(e.target.value)}
              >
                {crops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Variety
              <select name="variety" key={crop}>
                {varieties.map((v) => (
                  <option key={v} value={v}>
                    {v || "Unspecified"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity (kg)
              <input
                name="quantity"
                type="number"
                min=".001"
                step=".001"
                required
                defaultValue="1000"
              />
            </label>
            <label>
              Village or pincode
              <input
                name="location"
                key={String(meta?.demo)}
                required
                defaultValue={meta?.demo ? "Nalgonda" : ""}
                placeholder="Village, district, state"
              />
            </label>
          </div>
          <h3>2. Round-trip costs</h3>
          <div className="fields">
            <label>
              Vehicle
              <select name="vehicle">
                <option>Mini truck</option>
                <option>Tractor</option>
                <option>Truck</option>
                <option>Other</option>
              </select>
            </label>
            {["rate", "loading", "unloading", "other"].map((k, i) => (
              <label key={k}>
                {
                  [
                    "Rate (₹/km)",
                    "Loading (₹)",
                    "Unloading (₹)",
                    "Other expenses (₹)",
                  ][i]
                }
                <input
                  name={k}
                  type="number"
                  step=".01"
                  min={i ? 0 : 0.01}
                  required
                  defaultValue={i ? 0 : meta?.demo ? 15 : undefined}
                />
              </label>
            ))}
          </div>
          <p>
            Enter your vehicle’s actual rate. Quotes older than {meta?.maxAge}{" "}
            days are excluded. Successful analyses are saved automatically.
          </p>
          {loadError && <Status error={loadError} />}
          {error && <Status error={error} />}
          <button className="btn" disabled={busy || !current?.length}>
            {busy ? "Analyzing…" : "Analyze markets"}
            <ArrowRight size={16} />
          </button>
          {items && !items.length && <p>No prices for this crop.</p>}
        </form>
      </section>
      {saved && <Results saved={saved} />}
    </>
  );
}
function Results({ saved }: { saved: Saved }) {
  const { results, warnings, origin, explanation, input } = saved.snapshot;
  return (
    <>
      <section className="panel">
        <h2>{explanation}</h2>
        <p>
          {origin} · {input.quantity} kg · {input.vehicle} · ₹{input.rate}/km
        </p>
        <p>
          Loading ₹{input.loading} · Unloading ₹{input.unloading} · Other ₹
          {input.other}
        </p>
        {warnings.map((w, i) => (
          <p className="warn" key={i}>
            {w}
          </p>
        ))}
        {!!results.length && (
          <Link className="textlink" to={"/compare?id=" + saved.id}>
            Compare side by side <ArrowRight size={16} />
          </Link>
        )}
      </section>
      {results.map(
        ({ quote: q, km, revenue, net, transport, extras, perKg }, i) => (
          <section
            className={"panel " + (!i && net > 0 ? "winner" : "")}
            key={q.id}
          >
            <div className="row between">
              <h3>
                #{i + 1} · {q.market}
              </h3>
              {!i && net > 0 && (
                <span className="textlink">
                  <CheckCircle2 size={17} />
                  Top return
                </span>
              )}
            </div>
            <p>
              {q.commodity} · {q.variety} · {money(q.modal)}/kg · {km} km round
              trip
            </p>
            <div className="metrics">
              {[revenue, transport, extras, net, perKg].map((n, j) => (
                <div key={j}>
                  <small>
                    {
                      [
                        "Revenue",
                        "Transport",
                        "Other costs",
                        "Net earnings",
                        "Net / kg",
                      ][j]
                    }
                  </small>
                  <b>{money(n)}</b>
                </div>
              ))}
            </div>
            <Source q={q} />
          </section>
        ),
      )}
    </>
  );
}
export function Comparison({ results }: { results: Result[] }) {
  const [hidden, hide] = useState<number[]>([]);
  const selected = results.filter((r) => !hidden.includes(r.quote.id));
  const fields = [
    "modal",
    "km",
    "transport",
    "extras",
    "revenue",
    "net",
    "perKg",
  ] as const;
  return (
    <section className="panel">
      <h2>Compare markets</h2>
      <p>
        Ranked by estimated net earnings. Distances include the return journey.
      </p>
      <div className="filters">
        {results.map(({ quote: q }) => (
          <label key={q.id} className="check">
            <input
              type="checkbox"
              checked={!hidden.includes(q.id)}
              onChange={() =>
                hide(
                  hidden.includes(q.id)
                    ? hidden.filter((h) => h !== q.id)
                    : [...hidden, q.id],
                )
              }
            />
            {q.market}
          </label>
        ))}
      </div>
      {selected.length ? (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  {selected.map(({ quote: q }, i) => (
                    <th key={q.id} className={!i ? "green" : ""}>
                      {q.market}
                      <small>
                        {q.commodity} · {q.variety}
                      </small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map((key, j) => (
                  <tr key={key}>
                    <td>
                      {
                        [
                          "Selling price / kg",
                          "Distance",
                          "Transport",
                          "Other expenses",
                          "Gross revenue",
                          "Net earnings",
                          "Net / kg",
                        ][j]
                      }
                    </td>
                    {selected.map((r, i) => (
                      <td className={i === 0 ? "green" : ""} key={r.quote.id}>
                        {key === "km"
                          ? r.km + " km"
                          : money(key === "modal" ? r.quote.modal : r[key])}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td>Price source</td>
                  {selected.map((r) => (
                    <td key={r.quote.id}>
                      <Source q={r.quote} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <h3>Net earnings (₹)</h3>
          <Bars
            points={selected.map((r) => ({
              name: r.quote.market,
              value: r.net,
            }))}
          />
        </>
      ) : (
        <p>Select at least one market.</p>
      )}
    </section>
  );
}
export function Compare() {
  const id = new URLSearchParams(location.search).get("id");
  const { data, error } = useData<Saved[]>(
    id ? "" : "/recommendations/history?size=1",
  );
  const one = useData<Saved>(id ? "/recommendations/" + id : "");
  const saved = id ? one.data : data?.[0];
  return (
    <>
      {saved ? (
        <>
          <p>
            Saved estimate · {time(saved.created_at)} ·{" "}
            {saved.snapshot.input.quantity} kg · {saved.snapshot.origin}
          </p>
          <Comparison results={saved.snapshot.results} />
        </>
      ) : data ? (
        <p>Run an analysis first to compare markets.</p>
      ) : (
        <Status error={error || one.error} />
      )}
      <Link className="btn" to="/find">
        New analysis
      </Link>
    </>
  );
}
export function Review() {
  const { id } = useParams();
  const { data, error } = useData<Saved>("/recommendations/" + id);
  return data ? (
    <>
      <p>Saved {time(data.created_at)} · Historical estimates only</p>
      <Results saved={data} />
    </>
  ) : (
    <Status error={error} />
  );
}
export function HistoryPage() {
  const [page, set] = useState(0),
    [selected, pick] = useState<Saved[]>([]);
  const { data, error } = useData<Saved[]>(
    "/recommendations/history?page=" + page,
  );
  return (
    <section className="panel">
      <h2>Saved analyses</h2>
      <p>Choose two past recommendations to compare their estimated returns.</p>
      {selected.length === 2 && (
        <div className="notice">
          Net difference between selected lots ·{" "}
          {money(
            Math.abs(
              selected[0].snapshot.results[0].net -
                selected[1].snapshot.results[0].net,
            ),
          )}
        </div>
      )}
      {data ? (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Compare</th>
                  <th>Saved</th>
                  <th>Lot</th>
                  <th>Top market</th>
                  <th>Net</th>
                  <th>Quote</th>
                </tr>
              </thead>
              <tbody>
                {data.map((s) => {
                  const r = s.snapshot.results[0],
                    checked = selected.some((x) => x.id === s.id);
                  return (
                    <tr key={s.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={"Select " + s.id}
                          checked={checked}
                          disabled={!checked && selected.length === 2}
                          onChange={() =>
                            pick(
                              checked
                                ? selected.filter((x) => x.id !== s.id)
                                : [...selected, s],
                            )
                          }
                        />
                      </td>
                      <td>
                        <Link className="textlink" to={"/history/" + s.id}>
                          {time(s.created_at)}
                        </Link>
                      </td>
                      <td>
                        {s.snapshot.input.quantity} kg {r.quote.commodity}
                      </td>
                      <td>{r.quote.market}</td>
                      <td>{money(r.net)}</td>
                      <td>
                        <Source q={r.quote} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!data.length && (
            <Link className="textlink" to="/find">
              Start an analysis
            </Link>
          )}
          <Pager page={page} set={set} more={data.length === 20} />
        </>
      ) : (
        <Status error={error} />
      )}
    </section>
  );
}
