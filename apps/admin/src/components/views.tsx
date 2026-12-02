"use client";
import { serverTimestamp } from "firebase/firestore";
import { PRESETS, RangePresetMenu, spanDays, type DateRange } from "./daterange";
import { useMemo, useState } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BadgeCheck, Ban, Bell, Boxes, CalendarClock, Check, CircleDollarSign, ClipboardList, CreditCard,
  Droplets, Eye, EyeOff, Filter, IndianRupee, Mail, MapPin, Package, PackageCheck, Phone, Repeat, Save, Search, ShoppingCart, Star, Store,
  Truck, UserRound, Users, Wrench, X,
} from "lucide-react";
import { ORDER_STATUSES, SERVICE_STATUSES, decideDealer, inr, label, patch, tone, when, type Row } from "../lib/data";
import { AreaChart, Donut, PALETTE, Sparkline, StackedBars } from "./charts";

type Act = (fn: () => Promise<unknown>, ok?: string) => void;

export const Badge = ({ s }: { s?: string }) => <span className={`badge ${tone(s)}`}>{label(s)}</span>;
const Empty = ({ icon: I = ClipboardList, children }: { icon?: typeof Package; children: React.ReactNode }) => <div className="empty"><I size={28} />{children}</div>;
const short = (id: string) => "#" + id.slice(0, 8).toUpperCase();
const DAY = 86_400_000;
const dateOf = (ts: any): Date | null => ts?.toDate?.() ?? null;

/**
 * Chart buckets covering a date range: daily up to 31 days, weekly beyond. `back` shifts the whole
 * range into the past by whole periods, so back=1 is the equal-length period just before it.
 */
function buckets(range: DateRange, back = 0) {
  const n = spanDays(range), step = n <= 31 ? 1 : 7, shift = back * n * DAY;
  const out: { label: string; short: string; from: number; to: number }[] = [];
  const end = range.to + DAY - shift;
  for (let t = range.from - shift; t < end; t += step * DAY) {
    const d = new Date(t);
    out.push({
      label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      short: step === 1 && n <= 7 ? d.toLocaleDateString("en-IN", { weekday: "short" }) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      from: t, to: Math.min(t + step * DAY, end),
    });
  }
  return out;
}

const inRange = (ts: any, from: number, to: number) => { const t = dateOf(ts)?.getTime(); return t !== undefined && t >= from && t < to; };

function Delta({ now, prev, suffix = "vs prev 7 days" }: { now: number; prev: number; suffix?: string }) {
  if (!prev && !now) return <span className="delta flat">No change<small>{suffix}</small></span>;
  if (!prev) return <span className="delta"><ArrowUpRight size={14} />New<small>{suffix}</small></span>;
  const pct = ((now - prev) / prev) * 100;
  const Icon = pct >= 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`delta ${pct >= 0 ? "" : "down"}`}><Icon size={14} />{Math.abs(pct).toFixed(1)}%<small>{suffix}</small></span>;
}

function Kpi({ icon: I, title, value, now, prev, spark, suffix }: { icon: typeof Package; title: string; value: string; now: number; prev: number; spark: number[]; suffix?: string }) {
  return (
    <div className="card kpi">
      <div className="ic"><I size={22} /></div>
      <span>{title}</span>
      <strong>{value}</strong>
      <div className="foot"><Delta now={now} prev={prev} suffix={suffix} /><Sparkline values={spark} /></div>
    </div>
  );
}

/* ───────────────────────── Dashboard ───────────────────────── */
export function Dashboard({ orders, products, dealers, services, users, open, go, range, setRange }: {
  orders: Row[]; products: Row[]; dealers: Row[]; services: Row[]; users: Row[]; open: (o: Row) => void; go: (tab: string) => void;
  range: DateRange; setRange: (r: DateRange) => void;
}) {
  const d = useMemo(() => {
    const live = orders.filter((o) => o.status !== "cancelled");
    const week = buckets(range), prevWeek = buckets(range, 1);
    const sum = (rows: Row[]) => rows.reduce((s, o) => s + (o.total ?? 0), 0);
    const per = (rows: Row[], days = week) => days.map((b) => rows.filter((r) => inRange(r.createdAt, b.from, b.to)));
    const ordersWeek = per(orders), ordersPrev = per(orders, prevWeek);
    const salesWeek = per(live).map(sum), salesPrev = per(live, prevWeek).map(sum);
    const customers = users.filter((u) => u.role !== "admin");
    const custWeek = per(customers), custPrev = per(customers, prevWeek);
    const svcWeek = per(services), svcPrev = per(services, prevWeek);

    const catOf = new Map(products.map((p) => [p.id, p.category as string]));
    const byCat = new Map<string, number>();
    const byProduct = new Map<string, { qty: number; name: string }>();
    live.forEach((o) => (o.items ?? []).forEach((i: Row) => {
      const c = catOf.get(i.productId) ?? "other";
      byCat.set(c, (byCat.get(c) ?? 0) + i.quantity);
      const cur = byProduct.get(i.productId) ?? { qty: 0, name: i.name };
      byProduct.set(i.productId, { ...cur, qty: cur.qty + i.quantity });
    }));
    const cats = [...byCat.entries()].map(([k, v]) => ({ label: k, value: v })).sort((a, b) => b.value - a.value);
    const topId = [...byProduct.entries()].sort((a, b) => b[1].qty - a[1].qty)[0]?.[0];
    const top = products.find((p) => p.id === topId) ?? products.find((p) => p.featured) ?? products[0];

    const buyers = new Map<string, number>();
    live.forEach((o) => buyers.set(o.userId, (buyers.get(o.userId) ?? 0) + 1));
    const repeat = buyers.size ? ([...buyers.values()].filter((n) => n > 1).length / buyers.size) * 100 : 0;

    return {
      week, ordersWeek, ordersPrev, salesWeek, salesPrev, custWeek, custPrev, svcWeek, svcPrev, cats, top, topQty: topId ? byProduct.get(topId)!.qty : 0,
      gross: sum(live), customers: customers.length, repeat, buyers: buyers.size, aov: live.length ? sum(live) / live.length : 0,
      pendingCod: sum(live.filter((o) => o.paymentMethod === "cod" && o.paymentStatus !== "paid")),
    };
  }, [orders, products, users, services, range]);

  const totalWeek = (rows: Row[][]) => rows.reduce((s, r) => s + r.length, 0);
  const n = spanDays(range);
  // Short label for KPI titles, and the comparison wording under each number.
  const spanLabel = PRESETS.some((p) => p.label === range.label) ? range.label.replace("Last ", "") : `${n} day${n === 1 ? "" : "s"}`;
  const vs = n === 1 ? "vs previous day" : `vs previous ${n} days`;
  const salesTotal = d.salesWeek.reduce((a, b) => a + b, 0), salesPrevTotal = d.salesPrev.reduce((a, b) => a + b, 0);
  const lowStock = [...products].filter((p) => p.active).sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0)).slice(0, 4);
  const activity = [
    ...orders.slice(0, 6).map((o) => ({ at: dateOf(o.createdAt), icon: ShoppingCart, text: `New order ${short(o.id)}`, sub: o.customerName, right: inr(o.total) })),
    ...dealers.slice(0, 3).map((x) => ({ at: dateOf(x.createdAt), icon: Store, text: "Dealer application", sub: x.businessName, right: label(x.status) })),
    ...services.slice(0, 3).map((x) => ({ at: dateOf(x.createdAt), icon: Wrench, text: `Service: ${x.serviceType}`, sub: x.name, right: label(x.status) })),
  ].filter((a) => a.at).sort((a, b) => b.at!.getTime() - a.at!.getTime()).slice(0, 4);

  return (
    <>
      <section className="g4">
        <Kpi icon={ShoppingCart} title={`Orders · ${spanLabel}`} value={String(totalWeek(d.ordersWeek))} now={totalWeek(d.ordersWeek)} prev={totalWeek(d.ordersPrev)} spark={d.ordersWeek.map((r) => r.length)} suffix={vs} />
        <Kpi icon={IndianRupee} title={`Sales · ${spanLabel}`} value={inr(salesTotal)} now={salesTotal} prev={salesPrevTotal} spark={d.salesWeek} suffix={vs} />
        <Kpi icon={Wrench} title={`Service requests · ${spanLabel}`} value={String(totalWeek(d.svcWeek))} now={totalWeek(d.svcWeek)} prev={totalWeek(d.svcPrev)} spark={d.svcWeek.map((r) => r.length)} suffix={vs} />
        <Kpi icon={Users} title={`New customers · ${spanLabel}`} value={String(totalWeek(d.custWeek))} now={totalWeek(d.custWeek)} prev={totalWeek(d.custPrev)} spark={d.custWeek.map((r) => r.length)} suffix={vs} />
      </section>

      <section className="dash">
        <div className="card c5">
          <div className="card-h"><h2>Revenue overview</h2><RangePresetMenu value={range} onChange={setRange} /></div>
          <div className="row" style={{ gap: 12, marginBottom: 6 }}><span className="big">{inr(salesTotal)}</span><Delta now={salesTotal} prev={salesPrevTotal} suffix="" /></div>
          <AreaChart data={d.week.map((b, i) => ({ label: b.label, value: d.salesWeek[i] }))} format={inr} />
        </div>
        <div className="card c4">
          <div className="card-h"><h2>Sales by category</h2><span className="sub" style={{ marginTop: 0 }}>Units, all time</span></div>
          {d.cats.length ? (
            <div className="row" style={{ gap: 20, flexWrap: "nowrap" }}>
              <div style={{ flex: "0 0 46%" }}><Donut parts={d.cats} center={String(d.cats.reduce((s, c) => s + c.value, 0))} sub="Units" /></div>
              <div className="legend" style={{ flex: 1 }}>
                {d.cats.map((c, i) => <div key={c.label}><i style={{ background: PALETTE[i % PALETTE.length] }} /><span style={{ textTransform: "capitalize" }}>{c.label}</span><b>{Math.round((c.value / d.cats.reduce((s, x) => s + x.value, 0)) * 100)}%</b></div>)}
              </div>
            </div>
          ) : <Empty icon={Package}>No sales yet.</Empty>}
        </div>
        <div className="hero c3">
          <div>
            <span className="badge" style={{ background: "rgba(255,255,255,.16)", color: "#fff" }}><Star size={12} style={{ marginRight: 4 }} />{d.topQty ? "Best seller" : "Featured"}</span>
            <h3 style={{ marginTop: 12 }}>{d.top?.name ?? "AquaFlow"}</h3>
            <p>{d.topQty ? `${d.topQty} units sold · ${inr(d.top?.price)}` : d.top?.description}</p>
          </div>
          <button className="btn light sm" style={{ alignSelf: "flex-start", position: "relative" }} onClick={() => go("products")}>View products <ArrowRight size={14} /></button>
          {d.top?.imageUrl ? <div className="shot"><img src={d.top.imageUrl} alt="" /></div> : <div className="art"><Droplets size={110} strokeWidth={1.2} /></div>}
        </div>
      </section>

      <section className="dash">
        <div className="card c5">
          <div className="card-h"><h2>Recent orders</h2><button className="link" onClick={() => go("orders")}>View all <ArrowRight size={13} /></button></div>
          {orders.length ? (
            <table>
              <thead><tr><th>Order</th><th>Customer</th><th className="num">Amount</th><th>Status</th></tr></thead>
              <tbody>{orders.slice(0, 5).map((o) => (
                <tr key={o.id} className="click" onClick={() => open(o)}>
                  <td><b>{short(o.id)}</b><small>{o.items?.[0]?.name}{o.items?.length > 1 ? ` +${o.items.length - 1}` : ""}</small></td>
                  <td>{o.customerName}</td><td className="num">{inr(o.total)}</td><td><Badge s={o.status} /></td>
                </tr>))}</tbody>
            </table>
          ) : <Empty icon={ShoppingCart}>No orders yet.</Empty>}
        </div>
        <div className="card c4">
          <div className="card-h"><h2>Service &amp; installation</h2><span className="sub" style={{ marginTop: 0 }}>{range.label}</span></div>
          <div className="mini">
            <div><Wrench size={20} color="#5CB0FF" /><span><b>{services.filter((s) => s.serviceType === "installation").length}</b><small>Installations</small></span></div>
            <div><CalendarClock size={20} color="#B3A9FF" /><span><b>{services.filter((s) => s.serviceType !== "installation").length}</b><small>Service visits</small></span></div>
          </div>
          <StackedBars
            data={d.week.map((b, i) => ({ label: b.short, values: [d.svcWeek[i].filter((s) => s.serviceType === "installation").length, d.svcWeek[i].filter((s) => s.serviceType !== "installation").length] }))}
            keys={[{ label: "Installations", color: "#2F8BFF" }, { label: "Service visits", color: "#8B7CFF" }]}
          />
        </div>
        <div className="card c3">
          <div className="card-h"><h2>Inventory status</h2><button className="link" onClick={() => go("products")}>View all <ArrowRight size={13} /></button></div>
          <div className="list">
            {lowStock.map((p) => (
              <div className="li" key={p.id}>
                <div className="thumb">{p.imageUrl ? <img src={p.imageUrl} alt="" /> : <Boxes size={20} />}</div>
                <div className="txt"><b>{p.name}</b><small className="sub">SKU {p.sku}</small></div>
                <span className={`badge ${(p.stock ?? 0) === 0 ? "bad" : (p.stock ?? 0) <= 5 ? "warn" : "ok"}`}>{p.stock ?? 0}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="dash" style={{ marginBottom: 0 }}>
        <div className="card c3 kpi">
          <div className="ic"><Users size={22} /></div><span>Customers</span><strong>{d.customers}</strong>
          <div className="foot"><span className="delta flat">{d.buyers} have ordered</span></div>
        </div>
        <div className="card c3 kpi">
          <div className="ic"><Repeat size={22} /></div><span>Repeat purchase rate</span><strong>{d.repeat.toFixed(1)}%</strong>
          <div className="foot"><span className="delta flat">of customers who ordered</span></div>
        </div>
        <div className="card c3 kpi">
          <div className="ic"><CircleDollarSign size={22} /></div><span>Average order value</span><strong>{inr(d.aov)}</strong>
          <div className="foot"><span className="delta flat">{inr(d.pendingCod)} COD to collect</span></div>
        </div>
        <div className="card c3">
          <div className="card-h"><h2>Recent activity</h2></div>
          <div className="list">
            {activity.length ? activity.map((a, i) => (
              <div className="li" key={i}>
                <div className="thumb"><a.icon size={18} /></div>
                <div className="txt"><b>{a.text}</b><small className="sub">{a.sub} · {when({ toDate: () => a.at })}</small></div>
                <span className="sub" style={{ marginTop: 0, textTransform: "capitalize" }}>{a.right}</span>
              </div>
            )) : <Empty icon={Bell}>Nothing yet.</Empty>}
          </div>
        </div>
      </section>
    </>
  );
}

/* ───────────────────────── Orders ───────────────────────── */
export function Orders({ orders, open, query }: { orders: Row[]; open: (o: Row) => void; query: string }) {
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState(query);
  const shown = useMemo(() => orders.filter((o) => (status === "all" || o.status === status) &&
    (!q || `${o.id} ${o.customerName} ${o.customerPhone} ${o.address?.city}`.toLowerCase().includes(q.toLowerCase()))), [orders, status, q]);
  return (
    <div className="card">
      <div className="toolbar">
        <div className="field" style={{ flex: 1, minWidth: 240 }}><Search size={16} /><input placeholder="Search order #, name, phone, city" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="seg">
          {["all", ...ORDER_STATUSES].map((s) => (
            <button key={s} className={status === s ? "on" : ""} onClick={() => setStatus(s)}>{label(s)} {s === "all" ? orders.length : orders.filter((o) => o.status === s).length}</button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th className="num">Total</th><th>Payment</th><th>Status</th></tr></thead>
          <tbody>{shown.map((o) => (
            <tr key={o.id} className="click" onClick={() => open(o)}>
              <td><b>{short(o.id)}</b><small>{when(o.createdAt)}</small></td>
              <td>{o.customerName} {o.role === "dealer" && <span className="badge violet">dealer</span>}<small>{o.customerPhone} · {o.address?.city}</small></td>
              <td>{o.items?.reduce((s: number, i: Row) => s + i.quantity, 0) ?? 0}</td>
              <td className="num"><b>{inr(o.total)}</b></td>
              <td><Badge s={o.paymentStatus} /><small>{o.paymentMethod === "cod" ? "Cash on delivery" : "Razorpay"}</small></td>
              <td><Badge s={o.status} /></td>
            </tr>))}</tbody>
        </table>
      ) : <Empty icon={Filter}>No orders match.</Empty>}
    </div>
  );
}

export function OrderDrawer({ order, close, act }: { order: Row; close: () => void; act: Act }) {
  const a = order.address ?? {};
  return (
    <div className="scrim" onClick={close}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
          <div><h3>Order {short(order.id)}</h3><span className="sub">{when(order.createdAt)}</span></div>
          <button className="iconbtn" onClick={close} aria-label="Close"><X size={18} /></button>
        </div>

        <div className="card">
          <div className="card-h" style={{ marginBottom: 10 }}><h2>Status</h2><Badge s={order.status} /></div>
          <div className="row">
            <select className="input" value={order.status} onChange={(e) => act(() => patch("orders", order.id, { status: e.target.value }), "Status updated · customer notified")}>
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
            {order.paymentMethod === "cod" && order.paymentStatus !== "paid" && order.status !== "cancelled" && (
              <button className="btn ok sm" onClick={() => act(() => patch("orders", order.id, { paymentStatus: "paid", paidAt: new Date() }), "Marked as paid")}><Check size={14} />Mark COD paid</button>
            )}
          </div>
          <p className="sub" style={{ marginTop: 10 }}>Changing the status notifies the customer in the app and by push, email and SMS.</p>
        </div>

        <div className="kv">
          <UserRound size={17} /><div><b>{order.customerName}</b> {order.role === "dealer" && <span className="badge violet">dealer</span>}</div>
          <Phone size={17} /><a href={`tel:${order.customerPhone}`}>{order.customerPhone}</a>
          <MapPin size={17} /><div>{a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{a.city}, {a.state} {a.pincode}</div>
          <CreditCard size={17} /><div><Badge s={order.paymentStatus} /> <span className="sub" style={{ display: "inline" }}>{order.paymentMethod === "cod" ? "Cash on delivery" : "Razorpay (test)"}</span>{order.razorpayPaymentId && <small className="sub">{order.razorpayPaymentId}</small>}</div>
        </div>

        <div className="card">
          <div className="card-h" style={{ marginBottom: 6 }}><h2>Items</h2></div>
          {(order.items ?? []).map((i: Row) => (
            <div className="line" key={i.productId}><span>{i.name} <span className="sub" style={{ display: "inline" }}>× {i.quantity}</span></span><b>{inr(i.unitPrice * i.quantity)}</b></div>
          ))}
          <div className="line"><span className="sub" style={{ marginTop: 0 }}>Shipping</span><span>{order.shipping ? inr(order.shipping) : "Free"}</span></div>
          <div className="line" style={{ borderBottom: 0 }}><b>Total</b><b>{inr(order.total)}</b></div>
        </div>

        {order.notifications && (
          <div className="card">
            <div className="card-h" style={{ marginBottom: 6 }}><h2>Notifications sent</h2></div>
            {Object.entries(order.notifications as Record<string, Row>).map(([s, n]) => (
              <div className="line" key={s}><Badge s={s} /><span className="row" style={{ gap: 6 }}>
                {(["push", "email", "sms"] as const).map((ch) => <span key={ch} className={`badge ${n[ch] === "sent" ? "ok" : n[ch] === "failed" ? "bad" : "mute"}`}>{ch}</span>)}
              </span></div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}

/* ───────────────────────── Products ───────────────────────── */
function ProductRow({ p, act }: { p: Row; act: Act }) {
  const [f, setF] = useState({ price: String(p.price ?? ""), dealerPrice: String(p.dealerPrice ?? ""), stock: String(p.stock ?? 0), imageUrl: p.imageUrl ?? "" });
  const dirty = f.price !== String(p.price ?? "") || f.dealerPrice !== String(p.dealerPrice ?? "") || f.stock !== String(p.stock ?? 0) || f.imageUrl !== (p.imageUrl ?? "");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const save = () => {
    const price = Number(f.price), dealerPrice = Number(f.dealerPrice), stock = Number(f.stock);
    if (!(price > 0) || !(dealerPrice > 0) || !Number.isInteger(stock) || stock < 0) return act(async () => { throw new Error("Prices must be above 0 and stock a whole number."); });
    if (dealerPrice > price) return act(async () => { throw new Error("Dealer price can't be higher than the customer price."); });
    act(() => patch("products", p.id, { price, dealerPrice, stock, imageUrl: f.imageUrl.trim() || null }), `Saved ${p.name}`);
  };
  return (
    <tr style={{ opacity: p.active ? 1 : 0.55 }}>
      <td style={{ minWidth: 240 }}>
        <div className="li">
          <div className="thumb">{p.imageUrl ? <img src={p.imageUrl} alt="" /> : <Droplets size={18} />}</div>
          <div className="txt"><b>{p.name}</b><small className="sub">{p.sku} · {p.category}</small></div>
        </div>
      </td>
      <td><input className="input" style={{ width: 92 }} type="number" min="1" value={f.price} onChange={set("price")} /></td>
      <td><input className="input" style={{ width: 92 }} type="number" min="1" value={f.dealerPrice} onChange={set("dealerPrice")} /></td>
      <td><input className="input" style={{ width: 72, borderColor: Number(f.stock) <= 5 ? "var(--warn)" : undefined }} type="number" min="0" value={f.stock} onChange={set("stock")} /></td>
      <td><input className="input" style={{ width: 170 }} placeholder="https://…" value={f.imageUrl} onChange={set("imageUrl")} /></td>
      <td>
        <div className="row" style={{ flexWrap: "nowrap", gap: 6 }}>
          <button className="btn sm" disabled={!dirty} onClick={save}><Save size={14} />Save</button>
          <button className="btn ghost icon" title={p.active ? "Hide from the app" : "Show in the app"} onClick={() => act(() => patch("products", p.id, { active: !p.active }), p.active ? "Hidden from the app" : "Visible in the app")}>{p.active ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button className="btn ghost icon" title="Feature on the app's home screen" style={{ color: p.featured ? "var(--warn)" : undefined }} onClick={() => act(() => patch("products", p.id, { featured: !p.featured }), p.featured ? "Removed from featured" : "Featured on home")}><Star size={15} fill={p.featured ? "currentColor" : "none"} /></button>
        </div>
      </td>
    </tr>
  );
}

export function Products({ products, act }: { products: Row[]; act: Act }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const cats = [...new Set(products.map((p) => p.category as string))].sort();
  const shown = products
    .filter((p) => (cat === "all" || p.category === cat) && (!q || `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => String(a.name).localeCompare(b.name));
  return (
    <div className="card">
      <div className="toolbar">
        <div className="field" style={{ flex: 1, minWidth: 240 }}><Search size={16} /><input placeholder="Search name, SKU, brand" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="seg">
          {["all", ...cats].map((c) => <button key={c} className={cat === c ? "on" : ""} style={{ textTransform: "capitalize" }} onClick={() => setCat(c)}>{c} {c === "all" ? products.length : products.filter((p) => p.category === c).length}</button>)}
        </div>
      </div>
      <table>
        <thead><tr><th>Product</th><th>Price</th><th>Dealer price</th><th>Stock</th><th>Image URL</th><th /></tr></thead>
        <tbody>{shown.map((p) => <ProductRow key={p.id} p={p} act={act} />)}</tbody>
      </table>
      {!shown.length && <Empty icon={Package}>No products match.</Empty>}
    </div>
  );
}

/* ───────────────────────── Dealers ───────────────────────── */
export function Dealers({ dealers, orders, act }: { dealers: Row[]; orders: Row[]; act: Act }) {
  const [tab, setTab] = useState("approved");
  // Per-dealer trade from their dealer-priced orders (cancelled and unpaid online orders excluded).
  const stats = useMemo(() => {
    const m = new Map<string, { count: number; value: number; units: number; saved: number; last: number }>();
    for (const o of orders) {
      if (o.role !== "dealer" || ["cancelled", "pending_payment"].includes(o.status)) continue;
      const s = m.get(o.userId) ?? { count: 0, value: 0, units: 0, saved: 0, last: 0 };
      s.count++; s.value += Number(o.total) || 0; s.saved += Number(o.tierDiscount) || 0;
      s.units += (o.items ?? []).reduce((n: number, l: Row) => n + Number(l.quantity || 0), 0);
      s.last = Math.max(s.last, o.createdAt?.toMillis?.() ?? 0);
      m.set(o.userId, s);
    }
    return m;
  }, [orders]);
  const approved = dealers.filter((d) => d.status === "approved");
  const totals = approved.reduce((t, d) => { const s = stats.get(d.userId); return s ? { value: t.value + s.value, units: t.units + s.units, active: t.active + 1 } : t; }, { value: 0, units: 0, active: 0 });
  const shown = dealers.filter((d) => tab === "all" || d.status === tab);
  return (
    <div className="card">
      <div className="toolbar"><div className="seg">
        {["pending", "approved", "rejected", "all"].map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{label(t)} {t === "all" ? dealers.length : dealers.filter((d) => d.status === t).length}</button>)}
      </div>
        <span className="sub" style={{ margin: 0 }}>{approved.length} approved · {totals.active} ordering · {inr(totals.value)} trade · {totals.units} units</span>
      </div>
      {shown.length ? (
        <table>
          <thead><tr><th>Business</th><th>Contact</th><th>GSTIN</th><th>Orders</th><th>Trade value</th><th>Last order</th><th>Status</th><th /></tr></thead>
          <tbody>{shown.map((d) => (
            <tr key={d.id}>
              <td><b>{d.businessName}</b><small>{d.address}</small></td>
              <td><span className="row" style={{ gap: 6 }}><Mail size={13} />{d.email}</span><small><span className="row" style={{ gap: 6 }}><Phone size={13} />{d.phone}</span></small></td>
              <td>{d.gstin || "—"}</td>
              {(() => { const st = stats.get(d.userId); return st ? (<>
                <td><b>{st.count}</b><small>{st.units} units</small></td>
                <td><b>{inr(st.value)}</b>{st.saved ? <small>{inr(st.saved)} tier discounts</small> : null}</td>
                <td>{st.last ? new Date(st.last).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"}</td>
              </>) : (<><td>—</td><td>—</td><td><small>Applied {when(d.createdAt, false)}</small></td></>); })()}
              <td><Badge s={d.status} /></td>
              <td>{d.status === "pending" && (
                <div className="row" style={{ flexWrap: "nowrap", gap: 6 }}>
                  <button className="btn ok sm" onClick={() => act(() => decideDealer(d, true), `${d.businessName} approved · dealer prices are live for them`)}><BadgeCheck size={14} />Approve</button>
                  <button className="btn bad sm" onClick={() => confirm(`Reject ${d.businessName}?`) && act(() => decideDealer(d, false), "Application rejected")}><Ban size={14} />Reject</button>
                </div>)}
              </td>
            </tr>))}</tbody>
        </table>
      ) : <Empty icon={Store}>No {tab === "all" ? "" : tab} applications. Dealers apply from Profile → Dealer account in the app.</Empty>}
    </div>
  );
}

/* ───────────────────────── Service ───────────────────────── */
export function Service({ services, act }: { services: Row[]; act: Act }) {
  const [tab, setTab] = useState("open");
  const shown = services.filter((s) => tab === "all" || s.status === tab);
  return (
    <div className="card">
      <div className="toolbar"><div className="seg">
        {[...SERVICE_STATUSES, "all"].map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{label(t)} {t === "all" ? services.length : services.filter((s) => s.status === t).length}</button>)}
      </div></div>
      {shown.length ? (
        <table>
          <thead><tr><th>Request</th><th>Customer</th><th>Visit</th><th>Address</th><th>Status</th></tr></thead>
          <tbody>{shown.map((s) => (
            <tr key={s.id}>
              <td><div className="li"><div className="thumb">{s.serviceType === "installation" ? <PackageCheck size={18} /> : s.serviceType === "repair" ? <Wrench size={18} /> : <Truck size={18} />}</div>
                <div className="txt"><b style={{ textTransform: "capitalize" }}>{s.serviceType}</b><small className="sub">{s.product}{s.notes ? ` · “${s.notes}”` : ""}</small></div></div></td>
              <td>{s.name}<small><a href={`tel:${s.phone}`}>{s.phone}</a></small></td>
              <td>{s.preferredDate}<small>{s.preferredSlot}</small></td>
              <td style={{ maxWidth: 240 }}><small style={{ marginTop: 0 }}>{s.address}</small></td>
              <td><select className="input" value={s.status} onChange={(e) => act(() => patch("serviceRequests", s.id, { status: e.target.value, [`${e.target.value}At`]: serverTimestamp() }), "Service request updated")}>
                {SERVICE_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
              </select></td>
            </tr>))}</tbody>
        </table>
      ) : <Empty icon={Wrench}>No {tab === "all" ? "" : tab} service requests.</Empty>}
    </div>
  );
}

/* ───────────────────────── Customers ───────────────────────── */
export function Customers({ users, orders }: { users: Row[]; orders: Row[] }) {
  const [q, setQ] = useState("");
  const spend = (uid: string) => orders.filter((o) => o.userId === uid && o.status !== "cancelled");
  const shown = users.filter((u) => !q || `${u.displayName} ${u.email} ${u.phone}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="card">
      <div className="toolbar"><div className="field" style={{ flex: 1 }}><Search size={16} /><input placeholder="Search name, email, phone" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      {shown.length ? (
        <table>
          <thead><tr><th>Name</th><th>Contact</th><th>Role</th><th>Verified</th><th className="num">Orders</th><th className="num">Spent</th></tr></thead>
          <tbody>{shown.map((u) => {
            const os = spend(u.id);
            const name = u.displayName || u.email?.split("@")[0] || "—";
            return (
              <tr key={u.id}>
                <td><div className="li"><div className="avatar" style={{ width: 34, height: 34, fontSize: 13 }}>{name[0]?.toUpperCase()}</div><div className="txt"><b>{name}</b><small className="sub">{u.defaultAddress?.city ?? ""}</small></div></div></td>
                <td>{u.email}<small>{u.phone ?? ""}</small></td>
                <td><span className={`badge ${u.role === "admin" ? "" : u.role === "dealer" ? "violet" : "mute"}`}>{u.role}</span></td>
                <td><span className="row" style={{ gap: 6 }}>
                  {u.phoneVerified && <span className="badge ok"><Phone size={11} style={{ marginRight: 4 }} />phone</span>}
                  {u.emailVerified && <span className="badge ok"><Mail size={11} style={{ marginRight: 4 }} />email</span>}
                  {!u.phoneVerified && !u.emailVerified && <span className="sub" style={{ marginTop: 0 }}>—</span>}
                </span></td>
                <td className="num">{os.length}</td>
                <td className="num">{inr(os.reduce((s, o) => s + (o.total ?? 0), 0))}</td>
              </tr>);
          })}</tbody>
        </table>
      ) : <Empty icon={Users}>No users match.</Empty>}
    </div>
  );
}
