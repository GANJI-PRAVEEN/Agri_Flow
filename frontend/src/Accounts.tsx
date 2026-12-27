import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  useApp,
  api,
  useData,
  Status,
  message,
  time,
  type Market,
  type Crop,
  type User,
} from "./api";
type Form = FormEvent<HTMLFormElement>;
const values = (e: Form) =>
  Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
function Details({ profile = {} }: { profile?: Record<string, string> }) {
  return (
    <>
      {["name", "phone", "village", "district", "state", "pincode"].map((k) => (
        <label key={k}>
          {k === "name" ? "Full name" : k}
          <input
            required
            name={k}
            defaultValue={profile[k] || ""}
            maxLength={100}
            pattern={
              k === "phone"
                ? "[0-9]{10}"
                : k === "pincode"
                  ? "[1-9][0-9]{5}"
                  : undefined
            }
            placeholder={
              k === "phone" ? "10 digits" : k === "pincode" ? "6 digits" : ""
            }
          />
        </label>
      ))}
    </>
  );
}
export function Auth({ register = false }) {
  const { identify } = useApp(),
    nav = useNavigate(),
    { state } = useLocation();
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [busy]);
  async function submit(e: Form) {
    e.preventDefault();
    if (busy) return;
    setSlow(false);
    wait(true);
    fail("");
    const { email, password, ...profile } = values(e);
    try {
      const { data } = await api.post<User>(
        register ? "/auth/register" : "/auth/login",
        {
          email: email.trim(),
          password,
          profile: register ? profile : undefined,
        },
      );
      identify(data);
      nav(state?.next || (data.role === "ADMIN" ? "/admin" : "/"), {
        replace: true,
      });
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <form
      key={String(register)}
      className={"panel mx-auto " + (register ? "max-w-2xl" : "max-w-md")}
      onSubmit={submit}
    >
      <h2>{register ? "Create your farmer account" : "Sign in to AgriFlow"}</h2>
      <div className={register ? "fields" : "grid gap-4 my-5"}>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={8}
            maxLength={72}
            required
            placeholder="At least 8 characters"
            autoComplete={register ? "new-password" : "current-password"}
          />
        </label>
        {register && <Details />}
      </div>
      {error && <Status error={error} />}
      {busy && slow && (
        <p role="status">
          Waiting for AgriFlow to respond. The first request after inactivity
          can take a couple of minutes. Keep this page open.
        </p>
      )}
      <button disabled={busy} className="btn w-full">
        {busy ? "Please wait…" : register ? "Register" : "Sign in"}
      </button>
      <Link
        className="textlink mt-5"
        to={register ? "/login" : "/register"}
        state={state}
      >
        {register ? "Already registered? Sign in" : "Create a farmer account"}
      </Link>
    </form>
  );
}
export function Profile() {
  const { data, error } = useData<Record<string, string>>("/farmer/profile");
  const [note, set] = useState("");
  async function save(e: Form) {
    e.preventDefault();
    try {
      await api.put("/farmer/profile", values(e));
      set("Profile saved");
    } catch (e) {
      set(message(e));
    }
  }
  return data ? (
    <form className="panel" onSubmit={save}>
      <h2>{data.email}</h2>
      <div className="fields">
        <Details profile={data} />
      </div>
      <button className="btn">Save profile</button>
      <p>{note}</p>
    </form>
  ) : (
    <Status error={error} />
  );
}
type Stats = {
  stats: Record<string, number>;
  markets: Market[];
  commodities: Crop[];
  activity: { event: string; created_at: string }[];
};
type Log = {
  id: number;
  source: string;
  status: string;
  rows: number;
  message: string;
  created_at: string;
};
export function Admin() {
  const { refresh } = useApp();
  const { data, error } = useData<Stats>("/admin/dashboard");
  const logs = useData<Log[]>("/admin/ingestion-logs");
  const [note, set] = useState(""),
    [mode, select] = useState("markets"),
    [id, pick] = useState("");
  if (!data) return <Status error={error} />;
  const markets = mode === "markets";
  const list = markets ? data.markets : data.commodities;
  const item = list.find((x) => String(x.id) === id) as Market | undefined;
  async function submit(e: Form) {
    e.preventDefault();
    const { batch, active, ...rest } = values(e);
    try {
      await api.post(
        "/admin/" + (batch ? "prices/import" : mode),
        batch
          ? JSON.parse(batch)
          : { ...rest, id: id || null, active: !!active },
      );
      refresh();
    } catch (e) {
      set(message(e));
    }
  }
  return (
    <>
      <div className="cards">
        {Object.entries(data.stats).map(([k, v]) => (
          <article key={k}>
            <div className="capitalize">
              {k}
              <strong>{v}</strong>
            </div>
          </article>
        ))}
      </div>
      <section className="panel">
        <h2>Manage catalogue</h2>
        <div className="filters">
          <select
            aria-label="Type"
            value={mode}
            onChange={(e) => {
              select(e.target.value);
              pick("");
            }}
          >
            <option value="markets">Markets</option>
            <option value="commodities">Commodities</option>
          </select>
          <select
            aria-label="Record"
            value={id}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">Add new</option>
            {list.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name} {"district" in x ? String(x.district) : ""}{" "}
                {x.active ? "" : "(inactive)"}
              </option>
            ))}
          </select>
        </div>
        <form key={mode + id} onSubmit={submit}>
          <div className="fields">
            <label>
              Name
              <input name="name" required defaultValue={item?.name} />
            </label>
            {markets &&
              (["state", "district", "lat", "lon", "minimum"] as const).map(
                (k, i) => (
                  <label key={k}>
                    {
                      [
                        "State",
                        "District",
                        "Latitude",
                        "Longitude",
                        "Minimum kg",
                      ][i]
                    }
                    <input
                      name={k}
                      type={i > 1 ? "number" : "text"}
                      step="any"
                      required={i < 2 || i === 4}
                      defaultValue={item?.[k] ?? (i === 4 ? 0 : "")}
                    />
                  </label>
                ),
              )}
            <label className="check">
              <input
                type="checkbox"
                name="active"
                defaultChecked={item?.active ?? true}
              />
              Active
            </label>
          </div>
          <button className="btn">Save record</button>
        </form>
      </section>
      {note && <Status error={note} />}
      <form className="panel" onSubmit={submit}>
        <h3>Import prices</h3>
        <p>
          Paste a verified JSON batch in ₹/kg. See the API guide for the schema.
          Live imports are hidden in demo mode.
        </p>
        <textarea
          required
          name="batch"
          placeholder='{"source":"…","items":[…]}'
        />
        <button className="btn mt-3">Import batch</button>
      </form>
      <section className="panel">
        <h3>Ingestion logs</h3>
        {logs.data ? (
          logs.data.map((l) => (
            <p key={l.id}>
              {time(l.created_at)} · {l.source} · {l.status} · {l.rows} changed{" "}
              {l.message}
            </p>
          ))
        ) : (
          <Status error={logs.error} />
        )}
      </section>
      <section className="panel">
        <h3>Recent activity</h3>
        {data.activity.map((a, i) => (
          <p key={i}>
            {time(a.created_at)} · {a.event}
          </p>
        ))}
      </section>
    </>
  );
}
