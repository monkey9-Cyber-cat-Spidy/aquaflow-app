"use client";
import { useEffect, useState } from "react";
import { sendPasswordResetEmail, signOut, updateProfile, type User } from "firebase/auth";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { Bell, Building2, KeyRound, LogOut, Mail, MessageSquareText, Phone, Save, ShieldCheck, UserRound, Wrench } from "lucide-react";
import { auth, db } from "../lib/firebase";

/** Who gets alerted, and how. Read by the notifyAdmins Cloud Function. */
export type AdminAlerts = { email: boolean; push: boolean; sms: boolean; phone: string; chats: boolean; service: boolean };
export const DEFAULT_ALERTS: AdminAlerts = { email: true, push: true, sms: false, phone: "", chats: true, service: true };

const fmt = (s?: string) => (s ? new Date(s).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—");

function Toggle({ label, hint, checked, onChange, icon: Icon }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void; icon: typeof Bell }) {
  return (
    <div className="pref">
      <span className="pref-ic"><Icon size={16} /></span>
      <div style={{ flex: 1 }}><b>{label}</b><small>{hint}</small></div>
      <label className="toggle"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span /></label>
    </div>
  );
}

export function Profile({ user, onRenamed, act }: { user: User; onRenamed: () => void; act: (fn: () => Promise<unknown>, ok?: string) => void }) {
  const [name, setName] = useState(user.displayName ?? "");
  const [alerts, setAlerts] = useState<AdminAlerts>(DEFAULT_ALERTS);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!db) return;
    return onSnapshot(doc(db, "users", user.uid), (d) => {
      const data = d.data() ?? {};
      if (!dirty) setAlerts({ ...DEFAULT_ALERTS, ...(data.adminAlerts ?? {}) });
      if (!user.displayName && data.displayName) setName(data.displayName);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.uid]);

  const set = <K extends keyof AdminAlerts>(k: K, v: AdminAlerts[K]) => { setAlerts((a) => ({ ...a, [k]: v })); setDirty(true); };
  const initial = (name || user.email || "A")[0].toUpperCase();
  const phoneOk = !alerts.sms || /^[6-9]\d{9}$/.test(alerts.phone);

  const saveName = () => act(async () => {
    const n = name.trim();
    if (!n) throw new Error("Enter a name.");
    await updateProfile(user, { displayName: n });
    await setDoc(doc(db!, "users", user.uid), { displayName: n, updatedAt: serverTimestamp() }, { merge: true });
    onRenamed();
  }, "Name updated");

  const saveAlerts = () => act(async () => {
    if (!phoneOk) throw new Error("Enter a valid 10-digit mobile number for SMS alerts.");
    await setDoc(doc(db!, "users", user.uid), { adminAlerts: alerts, updatedAt: serverTimestamp() }, { merge: true });
    setDirty(false);
  }, "Alert preferences saved");

  const resetPassword = () => act(() => sendPasswordResetEmail(auth!, user.email!), `Password reset link sent to ${user.email}`);

  return (
    <section className="profile">
      <div className="card profile-hero">
        <div className="avatar xl">{initial}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ margin: 0 }}>{name || "Admin"}</h2>
          <p className="sub" style={{ margin: "4px 0 0" }}>{user.email}</p>
        </div>
        <span className="badge ok"><ShieldCheck size={13} style={{ marginRight: 4 }} />Administrator</span>
      </div>

      <div className="profile-grid">
        <div className="card">
          <div className="card-h"><h2><UserRound size={17} /> Account</h2></div>
          <div className="form">
            <label>Display name
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={60} />
            </label>
            <button className="btn sm" style={{ alignSelf: "flex-start" }} onClick={saveName} disabled={!name.trim() || name.trim() === (user.displayName ?? "")}><Save size={14} />Save name</button>
            <div className="kv">
              <span>Email</span><b>{user.email}</b>
              <span>Email verified</span><b>{user.emailVerified ? "Yes" : "No"}</b>
              <span>Account created</span><b>{fmt(user.metadata.creationTime)}</b>
              <span>Last sign-in</span><b>{fmt(user.metadata.lastSignInTime)}</b>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-h"><h2><KeyRound size={17} /> Security</h2></div>
          <div className="form">
            <p className="sub" style={{ margin: 0 }}>We&apos;ll email you a secure link to choose a new password. Your current session stays signed in.</p>
            <button className="btn ghost sm" style={{ alignSelf: "flex-start" }} onClick={resetPassword}><Mail size={14} />Send password reset link</button>
            <hr className="sep" />
            <p className="sub" style={{ margin: 0 }}>Signed in on this browser. Signing out clears this session.</p>
            <button className="btn ghost sm danger" style={{ alignSelf: "flex-start" }} onClick={() => signOut(auth!)}><LogOut size={14} />Sign out</button>
          </div>
        </div>

        <div className="card span2">
          <div className="card-h">
            <h2><Bell size={17} /> Alerts</h2>
            <button className="btn sm" onClick={saveAlerts} disabled={!dirty}><Save size={14} />Save preferences</button>
          </div>
          <p className="sub" style={{ margin: "0 0 12px" }}>How you hear about work that needs a person, even when this panel is closed.</p>
          <div className="prefs">
            <Toggle icon={MessageSquareText} label="Support chats" hint="A customer asks for a person, or the assistant hands over" checked={alerts.chats} onChange={(v) => set("chats", v)} />
            <Toggle icon={Wrench} label="Service requests" hint="New bookings and customer cancellations" checked={alerts.service} onChange={(v) => set("service", v)} />
          </div>
          <h3 className="mini">Send alerts by</h3>
          <div className="prefs">
            <Toggle icon={Mail} label="Email" hint={user.email ?? ""} checked={alerts.email} onChange={(v) => set("email", v)} />
            <Toggle icon={Bell} label="Push" hint="To the AquaFlow app, if you're signed in there with this account" checked={alerts.push} onChange={(v) => set("push", v)} />
            <Toggle icon={Phone} label="SMS" hint="Through the TextBee gateway" checked={alerts.sms} onChange={(v) => set("sms", v)} />
          </div>
          {alerts.sms && (
            <div className="form" style={{ marginTop: 12, maxWidth: 320 }}>
              <label>Mobile for SMS alerts
                <input className="input" inputMode="numeric" maxLength={10} value={alerts.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))} placeholder="10-digit mobile" />
              </label>
              {!phoneOk && <small className="error">Enter a valid 10-digit Indian mobile number.</small>}
            </div>
          )}
        </div>

        <BusinessDetails act={act} />
      </div>
    </section>
  );
}

type Business = { name: string; address: string; state: string; gstin: string };
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** Seller details printed on dealer GST invoices (stored in `config/business`, readable by signed-in app users). */
function BusinessDetails({ act }: { act: (fn: () => Promise<unknown>, ok?: string) => void }) {
  const [b, setB] = useState<Business>({ name: "", address: "", state: "", gstin: "" });
  useEffect(() => onSnapshot(doc(db!, "config", "business"), (s) => s.exists() && setB((x) => ({ ...x, ...(s.data() as Partial<Business>) })), () => {}), []);
  const set = (k: keyof Business) => (e: React.ChangeEvent<HTMLInputElement>) => setB((x) => ({ ...x, [k]: k === "gstin" ? e.target.value.toUpperCase() : e.target.value }));
  const gstOk = !b.gstin || GSTIN_RE.test(b.gstin);
  return (
    <div className="card span2">
      <div className="card-h"><h2><Building2 size={17} /> Business details</h2></div>
      <p className="sub" style={{ margin: "0 0 12px" }}>Printed as the seller on every dealer GST invoice. The state decides CGST + SGST (same state) or IGST (other states).</p>
      <div className="form biz">
        <label>Legal / trade name<input className="input" value={b.name} onChange={set("name")} placeholder="AquaFlow" /></label>
        <label>GSTIN<input className="input" value={b.gstin} onChange={set("gstin")} maxLength={15} placeholder="15-character GSTIN" /></label>
        <label>Address<input className="input" value={b.address} onChange={set("address")} placeholder="Shop, street, city, PIN" /></label>
        <label>State<input className="input" value={b.state} onChange={set("state")} placeholder="e.g. Telangana" /></label>
      </div>
      {!gstOk && <small className="error">That doesn&apos;t look like a valid GSTIN.</small>}
      <button className="btn sm" style={{ marginTop: 12 }} disabled={!b.name.trim() || !gstOk}
        onClick={() => act(() => setDoc(doc(db!, "config", "business"), { ...b, name: b.name.trim(), updatedAt: serverTimestamp() }, { merge: true }), "Business details saved")}>
        <Save size={14} />Save business details
      </button>
    </div>
  );
}
