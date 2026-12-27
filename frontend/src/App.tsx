import { useState } from "react";
import {
  NavLink,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Sprout,
  LayoutDashboard,
  Store,
  ChartSpline,
  GitCompareArrows,
  History,
  UserRound,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  CalendarDays,
  Signpost,
  ArrowRight,
  Leaf,
} from "lucide-react";
import {
  Context,
  session,
  useData,
  date,
  Status,
  type User,
  type Crop,
  type Market,
  type Prices,
} from "./api";
import { Dashboard, PricesPage, Trends } from "./Dashboard";
import { Auth, Profile, Admin } from "./Accounts";
import { Find, HistoryPage, Compare, Review } from "./Analysis";
const links = [
  ["/", LayoutDashboard, "Dashboard"],
  ["/prices", Store, "Market Prices"],
  ["/find", Signpost, "Find Best Market"],
  ["/compare", GitCompareArrows, "Compare Markets"],
  ["/trends", ChartSpline, "Price Trends"],
  ["/history", History, "Analysis History"],
  ["/profile", UserRound, "My Profile"],
  ["/admin", ShieldCheck, "Admin Dashboard"],
] as const;
export default function App() {
  const [user, setUser] = useState(session),
    [open, toggle] = useState(false),
    [rev, bump] = useState(0);
  const { pathname } = useLocation(),
    nav = useNavigate();
  const crops = useData<Crop[]>("/commodities?r=" + rev),
    markets = useData<Market[]>("/markets?r=" + rev),
    meta = useData<Prices>("/prices/latest?size=1&r=" + rev);
  function identify(u: User | null) {
    sessionStorage.setItem("session", JSON.stringify(u));
    setUser(u);
    if (!u) {
      nav("/");
    }
  }
  const protect = (page: React.ReactNode) =>
    user ? page : <Navigate replace to="/login" state={{ next: pathname }} />;
  const error = crops.error || markets.error || meta.error;
  return (
    <Context.Provider
      value={{
        user,
        identify,
        crops: crops.data || [],
        markets: markets.data || [],
        meta: meta.data,
        refresh: () => bump((n) => n + 1),
      }}
    >
      {open && <div className="veil" onClick={() => toggle(false)} />}
      <aside className={open ? "open" : ""} onClick={() => toggle(false)}>
        <Link to="/welcome" className="logo">
          <span>
            <Sprout size={26} />
          </span>
          AgriFlow
          <X className="mobile ml-auto" />
        </Link>
        <nav>
          {links.map(([path, Icon, name], i) =>
            i === 7 && user?.role !== "ADMIN" ? null : (
              <div key={path}>
                {i === 0 && <h6>Workspace</h6>}
                {i === 6 && <h6>Account</h6>}
                <NavLink to={path}>
                  <Icon size={19} />
                  {name}
                </NavLink>
              </div>
            ),
          )}
        </nav>
        <div className="mt-auto">
          {user ? (
            <button className="plain" onClick={() => identify(null)}>
              <LogOut size={17} /> Sign out
            </button>
          ) : (
            <Link className="btn w-full" to="/register">
              Create account <ArrowRight size={16} />
            </Link>
          )}
          <div className="foot">
            <Leaf size={15} />{" "}
            {meta.data?.demo ? (
              "Agricultural intelligence"
            ) : (
              <a href="https://www.openstreetmap.org/copyright">
                © OpenStreetMap contributors
              </a>
            )}
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <strong>
            {links.find(([p]) => p === pathname)?.[2] || "AgriFlow"}
          </strong>
          <div className="row ml-auto">
            {meta.data?.demo && <span className="badge">Demo data</span>}
            {meta.data?.items[0]?.archived && (
              <span className="badge">Historical data</span>
            )}
            <span className="desktop row">
              <CalendarDays size={16} />
              {date(new Date().toISOString())}
            </span>
            {user ? (
              <Link className="avatar" to="/profile" title={user.email}>
                {user.email.slice(0, 2).toUpperCase()}
              </Link>
            ) : (
              <Link to="/login" className="btn small">
                Sign in
              </Link>
            )}
          </div>
        </header>
        <div className="content" key={rev}>
          {error && <Status error={error} />}
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/prices" element={<PricesPage />} />
            <Route path="/trends" element={<Trends />} />
            <Route path="/login" element={<Auth />} />
            <Route path="/register" element={<Auth register />} />
            <Route path="/profile" element={protect(<Profile />)} />
            <Route path="/find" element={protect(<Find />)} />
            <Route path="/compare" element={protect(<Compare />)} />
            <Route path="/history" element={protect(<HistoryPage />)} />
            <Route path="/history/:id" element={protect(<Review />)} />
            <Route
              path="/admin"
              element={
                user?.role === "ADMIN" ? <Admin /> : <Navigate to="/" replace />
              }
            />
            <Route
              path="/welcome"
              element={
                <section className="hero landing">
                  <h1>
                    Find the right market
                    <br />
                    for your harvest.
                  </h1>
                  <p>
                    Explore mandi prices and compare what you’ll take home after
                    transport and handling.
                  </p>
                  <Link className="btn" to="/">
                    Explore markets <ArrowRight size={17} />
                  </Link>
                </section>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </Context.Provider>
  );
}
