"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { Bell, CalendarDays, ChevronDown, UserRound, Droplets, LayoutDashboard, LogOut, MessagesSquare, Package, Search, Settings as SettingsIcon, ShieldAlert, ShoppingCart, Store, Users, Wrench, type LucideIcon } from "lucide-react";
import { auth, db, firebaseReady } from "../src/lib/firebase";
import { useCollection } from "../src/lib/data";
import { Customers, Dashboard, Dealers, OrderDrawer, Orders, Products, Service } from "../src/components/views";
import { Settings, Support } from "../src/components/support";
import { Profile } from "../src/components/profile";
import { DateRangePicker, defaultRange, type DateRange } from "../src/components/daterange";

type Tab = "dashboard" | "orders" | "support" | "products" | "dealers" | "service" | "customers" | "settings" | "profile";
const TABS: { key: Tab; label: string; icon: LucideIcon; sub: string }[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, sub: "Here's what's happening with AquaFlow today." },
  { key: "orders", label: "Orders", icon: ShoppingCart, sub: "Update status, collect COD and see every order's details." },
  { key: "support", label: "Support", icon: MessagesSquare, sub: "Live customer chats. The AI assistant answers first and hands over to you." },
  { key: "products", label: "Products", icon: Package, sub: "Prices, dealer prices, stock and visibility." },
  { key: "dealers", label: "Dealers", icon: Store, sub: "Approve wholesale accounts." },
  { key: "service", label: "Service", icon: Wrench, sub: "Installation, maintenance and repair visits." },
  { key: "customers", label: "Customers", icon: Users, sub: "Everyone who has signed up." },
  { key: "settings", label: "Settings", icon: SettingsIcon, sub: "AI assistant model and knowledge, and the cancellation policy." },
];

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; info?: string }>({});
  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg({});
    try { await signInWithEmailAndPassword(auth!, email.trim(), password); }
    catch (x: any) { setMsg({ error: x.code === "auth/invalid-credential" ? "Wrong email or password." : x.message }); }
    finally { setBusy(false); }
  };
  const reset = async () => {
    if (!email) return setMsg({ error: "Enter your email first." });
    await sendPasswordResetEmail(auth!, email.trim()).then(() => setMsg({ info: "Password reset email sent." }), (x) => setMsg({ error: x.message }));
  };
  return (
    <main className="center">
      <form className="login" onSubmit={login}>
        <img src="/icon.svg" alt="AquaFlow" width={48} height={48} style={{ borderRadius: 14 }} />
        <span className="eyebrow">AQUAFLOW · OPERATIONS</span>
        <h1>Admin sign in</h1>
        <p>For AquaFlow staff accounts with the admin role.</p>
        <input className="input" type="email" placeholder="Email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="input" type="password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button className="btn" disabled={busy} style={{ padding: 12 }}>{busy ? "Signing in…" : "Sign in"}</button>
        <button type="button" className="btn ghost" onClick={reset}>Forgot password</button>
        {msg.error && <p className="error">{msg.error}</p>}
        {msg.info && <p className="sub">{msg.info}</p>}
      </form>
    </main>
  );
}

export default function Admin() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [role, setRole] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchKey, setSearchKey] = useState(0);
  const [menu, setMenu] = useState(false);
  const [range, setRange] = useState<DateRange>(defaultRange);
  const [, setRenamed] = useState(0);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, async (u) => {
      setUser(u); setRole(null);
      if (!u || !db) return;
      // Force-refresh so a freshly granted `admin` claim is picked up without waiting for token expiry.
      const claims = (await u.getIdTokenResult(true).catch(() => null))?.claims;
      if (claims?.admin === true) return setRole("admin");
      setRole((await getDoc(doc(db, "users", u.uid)).catch(() => null))?.data()?.role ?? "none");
    });
  }, []);

  const isAdmin = role === "admin";
  const orders = useCollection("orders", isAdmin);
  const products = useCollection("products", isAdmin, false);
  const dealers = useCollection("dealerApplications", isAdmin);
  const services = useCollection("serviceRequests", isAdmin);
  const users = useCollection("users", isAdmin, false);
  const chats = useCollection("supportChats", isAdmin);
  const loadError = [orders, products, dealers, services, users, chats].map((c) => c.error).find(Boolean);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const act = (fn: () => Promise<unknown>, ok?: string) => {
    fn().then(() => ok && setToast(ok), (e: any) => setToast(e?.message ?? "Something went wrong"));
  };

  if (!firebaseReady) return <main className="center"><div className="login"><h1>Not configured</h1><p>Copy <code>.env.example</code> to <code>.env.local</code>, fill in the Firebase web app values and restart.</p></div></main>;
  if (user === undefined || (user && role === null)) return <main className="center"><p className="sub">Loading…</p></main>;
  if (!user) return <Login />;
  if (!isAdmin) return (
    <main className="center"><div className="login">
      <div className="logo" style={{ background: "rgba(255,107,107,.15)", color: "var(--bad)" }}><ShieldAlert size={22} /></div>
      <span className="eyebrow">ACCESS RESTRICTED</span><h1>No access</h1>
      <p>This account can&apos;t open the AquaFlow admin console. Sign in with a staff account instead.</p>
      <button className="btn ghost" onClick={() => signOut(auth!)}><LogOut size={15} />Sign in with another account</button>
    </div></main>
  );

  const counts: Partial<Record<Tab, number>> = {
    orders: orders.rows.filter((o) => ["confirmed", "processing"].includes(o.status)).length,
    dealers: dealers.rows.filter((d) => d.status === "pending").length,
    service: services.rows.filter((s) => s.status === "open").length,
    support: chats.rows.filter((c) => c.status === "waiting" || (c.status === "agent" && c.adminUnread)).length,
  };
  const alerts = (counts.orders ?? 0) + (counts.dealers ?? 0) + (counts.service ?? 0) + (counts.support ?? 0);
  // Profile is reached from the avatar menu, so it is not one of the sidebar TABS.
  const meta = tab === "profile"
    ? { key: "profile" as Tab, label: "My profile", icon: UserRound, sub: "Your account, password and how you get alerts." }
    : TABS.find((t) => t.key === tab)!;
  const open = orders.rows.find((o) => o.id === openId);
  const name = user.displayName || user.email?.split("@")[0] || "Admin";
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const search = (e: React.FormEvent) => { e.preventDefault(); setTab("orders"); setSearchKey((k) => k + 1); };

  return (
    <div className="shell">
      <nav className="side">
        <div className="brand"><img src="/icon.svg" alt="" width={40} height={40} style={{ borderRadius: 12 }} /><div><b>AquaFlow</b><small>Admin console</small></div></div>
        {TABS.map((t) => (
          <button key={t.key} className={`nav ${tab === t.key ? "on" : ""}`} onClick={() => setTab(t.key)}>
            <t.icon size={18} />{t.label}{!!counts[t.key] && <span className="count">{counts[t.key]}</span>}
          </button>
        ))}
        <div className="promo">
          <Droplets size={26} />
          <b>Pure water, delivered.</b>
          <span>Orders, installs and dealers, all live from Firestore.</span>
        </div>
        <button className="nav" onClick={() => signOut(auth!)}><LogOut size={18} />Sign out</button>
      </nav>

      <main className="main">
        <header className="topbar">
          <form className="field" style={{ flex: 1, maxWidth: 460 }} onSubmit={search}>
            <Search size={16} /><input placeholder="Search orders, customers, phone…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <span className="kbd">Enter</span>
          </form>
          <div className="row" style={{ gap: 12, flexWrap: "nowrap", marginLeft: "auto" }}>
            <button className="iconbtn" title={`${alerts} items need attention`} onClick={() => setTab(counts.support ? "support" : counts.orders ? "orders" : counts.service ? "service" : "dealers")}>
              <Bell size={18} />{alerts > 0 && <span className="dot" />}
            </button>
            <div className="me-wrap">
              <button className={`me ${menu ? "on" : ""}`} onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}>
                <div className="avatar">{name[0]?.toUpperCase()}</div><div><b>{name}</b><small>Administrator</small></div>
                <ChevronDown size={16} className="chev" />
              </button>
              {menu && (
                <>
                  <div className="menu-scrim" onClick={() => setMenu(false)} />
                  <div className="menu" role="menu">
                    <div className="menu-h"><div className="avatar">{name[0]?.toUpperCase()}</div><div><b>{name}</b><small>{user.email}</small></div></div>
                    <button role="menuitem" onClick={() => { setTab("profile"); setMenu(false); }}><UserRound size={16} />My profile</button>
                    <button role="menuitem" onClick={() => { setTab("settings"); setMenu(false); }}><SettingsIcon size={16} />Settings</button>
                    <hr />
                    <button role="menuitem" className="danger" onClick={() => signOut(auth!)}><LogOut size={16} />Sign out</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <div className="content">
          <div className="hello">
            <div>
              <h1>{tab === "dashboard" ? `${greet}, ${name}` : meta.label}</h1>
              <p>{meta.sub}</p>
            </div>
            {tab === "dashboard"
              ? <DateRangePicker value={range} onChange={setRange} />
              : <span className="chip"><CalendarDays size={15} />{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>}
          </div>
          {loadError && <div className="card" style={{ borderColor: "var(--bad)", color: "var(--bad)", marginBottom: 18 }}>Couldn&apos;t load {loadError}</div>}
          {tab === "dashboard" && <Dashboard orders={orders.rows} products={products.rows} dealers={dealers.rows} services={services.rows} users={users.rows} open={(o) => setOpenId(o.id)} go={(t) => setTab(t as Tab)} range={range} setRange={setRange} />}
          {tab === "orders" && <Orders key={searchKey} orders={orders.rows} query={query} open={(o) => setOpenId(o.id)} />}
          {tab === "support" && <Support chats={chats.rows} agentName={name} openOrder={setOpenId} act={act} />}
          {tab === "settings" && <Settings act={act} />}
          {tab === "profile" && <Profile user={user} act={act} onRenamed={() => setRenamed((n) => n + 1)} />}
          {tab === "products" && <Products products={products.rows} act={act} />}
          {tab === "dealers" && <Dealers dealers={dealers.rows} orders={orders.rows} act={act} />}
          {tab === "service" && <Service services={services.rows} act={act} />}
          {tab === "customers" && <Customers users={users.rows} orders={orders.rows} />}
        </div>
      </main>

      {open && <OrderDrawer order={open} close={() => setOpenId(null)} act={act} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
