"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Bot, CheckCircle2, KeyRound, Headset, MessagesSquare, Phone, Play, RefreshCw, Save, Send, ShieldCheck, X } from "lucide-react";
import { db, functions } from "../lib/firebase";
import { label, when, type Row } from "../lib/data";
import { plainText } from "../../../../packages/shared/src/text";
import { DEFAULT_POLICY, policyLines, type CancellationPolicy } from "../../../../packages/shared/src/policy";

type Act = (fn: () => Promise<unknown>, ok?: string) => void;

const STATUS_TONE: Record<string, string> = { ai: "", waiting: "warn", agent: "ok", closed: "mute" };
const STATUS_LABEL: Record<string, string> = { ai: "AI assistant", waiting: "Needs agent", agent: "With agent", closed: "Closed" };
const ts = (r: Row) => r.updatedAt?.seconds ?? r.createdAt?.seconds ?? 0;

/* ───────────────────────── Support inbox ───────────────────────── */

export function Support({ chats, agentName, openOrder, act }: { chats: Row[]; agentName: string; openOrder: (id: string) => void; act: Act }) {
  const [filter, setFilter] = useState<"queue" | "all" | "closed">("queue");
  const [openId, setOpenId] = useState<string | null>(null);
  const sorted = useMemo(() => [...chats].sort((a, b) => ts(b) - ts(a)), [chats]);
  const rows = sorted.filter((c) =>
    filter === "queue" ? c.status === "waiting" || c.status === "agent" : filter === "closed" ? c.status === "closed" : true);
  const open = chats.find((c) => c.id === openId) ?? null;
  const queued = chats.filter((c) => c.status === "waiting").length;

  useEffect(() => {
    if (!openId && rows[0]) setOpenId(rows[0].id);
  }, [rows, openId]);

  return (
    <div className="support">
      <div className="card chats">
        <div className="seg" style={{ marginBottom: 12 }}>
          {([["queue", `Queue${queued ? ` · ${queued}` : ""}`], ["all", "All"], ["closed", "Closed"]] as const).map(([k, l]) => (
            <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {!rows.length && <div className="empty"><MessagesSquare size={28} />No conversations here</div>}
        <div className="list">
          {rows.map((c) => (
            <button key={c.id} className={`chatrow ${c.id === openId ? "on" : ""}`} onClick={() => setOpenId(c.id)}>
              <div className="avatar sm">{String(c.userName ?? "?")[0]?.toUpperCase()}</div>
              <div className="txt">
                <b>{c.userName ?? "Customer"}</b>
                <small>{c.lastMessage ? plainText(c.lastMessage) : "—"}</small>
              </div>
              <div className="meta">
                <span className={`badge ${STATUS_TONE[c.status] ?? ""}`}>{STATUS_LABEL[c.status] ?? c.status}</span>
                {!!c.adminUnread && c.status !== "closed" && <span className="unread">{c.adminUnread}</span>}
              </div>
            </button>
          ))}
        </div>
      </div>
      {open ? <Conversation chat={open} agentName={agentName} openOrder={openOrder} act={act} /> : <div className="card empty">Select a conversation</div>}
    </div>
  );
}

function Conversation({ chat, agentName, openOrder, act }: { chat: Row; agentName: string; openOrder: (id: string) => void; act: Act }) {
  const [messages, setMessages] = useState<Row[]>([]);
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const ref = db ? doc(db, "supportChats", chat.id) : null;

  useEffect(() => {
    if (!db) return;
    return onSnapshot(query(collection(db, "supportChats", chat.id, "messages"), orderBy("createdAt", "asc")), (s) =>
      setMessages(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [chat.id]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length]);
  // Opening a conversation marks it read.
  useEffect(() => { if (ref && chat.adminUnread) updateDoc(ref, { adminUnread: 0 }).catch(() => {}); }, [chat.id, chat.adminUnread]);

  const system = (text: string) => addDoc(collection(db!, "supportChats", chat.id, "messages"), { role: "system", text, createdAt: serverTimestamp() });
  const setStatus = (status: string, note: string, ok: string) => act(async () => {
    await updateDoc(ref!, { status, ...(status === "agent" ? { agentName } : {}), updatedAt: serverTimestamp(), adminUnread: 0 });
    await system(note);
  }, ok);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !db) return;
    setDraft("");
    act(async () => {
      await addDoc(collection(db!, "supportChats", chat.id, "messages"), { role: "agent", text, agentName, createdAt: serverTimestamp() });
      await updateDoc(ref!, { status: "agent", agentName, lastMessage: text, updatedAt: serverTimestamp(), adminUnread: 0 });
    });
  };

  const closed = chat.status === "closed";
  return (
    <div className="card convo">
      <div className="convo-h">
        <div className="avatar">{String(chat.userName ?? "?")[0]?.toUpperCase()}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b>{chat.userName ?? "Customer"}</b>
          <div className="row" style={{ gap: 12 }}>
            {chat.userPhone && <a className="sub" href={`tel:${chat.userPhone}`}><Phone size={12} /> {chat.userPhone}</a>}
            {chat.orderId && <button className="link" onClick={() => openOrder(chat.orderId)}>Order #{String(chat.orderId).slice(0, 8).toUpperCase()}</button>}
            <span className="sub">Started {when(chat.createdAt)}</span>
          </div>
        </div>
        <span className={`badge ${STATUS_TONE[chat.status] ?? ""}`}>{STATUS_LABEL[chat.status] ?? label(chat.status)}</span>
      </div>
      {chat.handoffReason && chat.status === "waiting" && <div className="note"><Headset size={14} /> Handed over: {chat.handoffReason}</div>}

      <div className="msgs">
        {messages.map((m) => m.role === "system" ? (
          <div key={m.id} className="msg-sys">{m.text}</div>
        ) : (
          <div key={m.id} className={`msg ${m.role === "user" ? "them" : "us"} ${m.role}`}>
            <small>{m.role === "user" ? chat.userName ?? "Customer" : m.role === "ai" ? "Aqua · AI" : m.agentName ?? "Agent"} · {when(m.createdAt)}</small>
            <p>{m.role === "user" ? m.text : plainText(m.text)}</p>
          </div>
        ))}
        <div ref={end} />
      </div>

      <div className="row" style={{ justifyContent: "flex-end", marginBottom: 10 }}>
        {!closed && chat.status !== "agent" && <button className="btn sm" onClick={() => setStatus("agent", `${agentName} from AquaFlow support has joined the chat.`, "You're now handling this chat")}><Headset size={14} />Take over</button>}
        {!closed && chat.status !== "ai" && <button className="btn ghost sm" onClick={() => setStatus("ai", "You're chatting with Aqua, our AI assistant, again.", "Handed back to the AI assistant")}><Bot size={14} />Hand back to AI</button>}
        {!closed && <button className="btn bad sm" onClick={() => setStatus("closed", "This chat was closed by AquaFlow support. Start a new chat anytime.", "Chat closed")}><X size={14} />Close chat</button>}
      </div>
      {closed ? <div className="sub" style={{ textAlign: "center" }}>This conversation is closed.</div> : (
        <form className="composer" onSubmit={send}>
          <textarea className="input" rows={2} placeholder={`Reply as ${agentName}… (Enter to send, Shift+Enter for a new line)`} value={draft} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }} />
          <button className="btn" disabled={!draft.trim()}><Send size={15} />Send</button>
        </form>
      )}
    </div>
  );
}

/* ───────────────────────── Settings ───────────────────────── */

type AiSettings = { enabled: boolean; model: string; temperature: number; assistantName: string; instructions: string; knowledge: string };
// Matches DEFAULT_SETTINGS in functions/src/support.ts, so the first save doesn't drop the default facts.
const AI_DEFAULTS: AiSettings = {
  enabled: true, model: "llama-3.3-70b-versatile", temperature: 0.3, assistantName: "Aqua", instructions: "",
  knowledge: [
    "Orders are cancelled from the order screen with the Cancel order button (see the cancellation policy for when that's allowed).",
    "Cash on delivery is available. Delivery is free.",
    "Dealers get wholesale prices and order in packs of 5 after an admin approves their dealer application (Profile → Dealer account).",
    "Installation, maintenance and repair visits are booked from the Service tab.",
  ].join("\n"),
};

export function Settings({ act }: { act: Act }) {
  return (
    <div className="dash">
      <div className="c7"><AiCard act={act} /></div>
      <div className="c5"><PolicyCard act={act} /></div>
    </div>
  );
}

function AiCard({ act }: { act: Act }) {
  const [s, setS] = useState<AiSettings | null>(null);
  const [models, setModels] = useState<{ id: string; owner?: string; context?: number }[]>([]);
  const [modelErr, setModelErr] = useState<string | null>(null);
  const [question, setQuestion] = useState("Which purifier would you recommend for a family of four, and can I cancel after ordering?");
  const [test, setTest] = useState<{ text?: string; transfer?: boolean; reason?: string; ms?: number; error?: string } | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!db) return;
    getDoc(doc(db, "settings", "support")).then((d) => setS({ ...AI_DEFAULTS, ...(d.data() ?? {}) } as AiSettings));
  }, []);
  const loadModels = () => {
    if (!functions) return;
    setModelErr(null);
    httpsCallable(functions, "supportModels")({}).then((r: any) => setModels(r.data.models ?? []), (e) => setModelErr(e.code === "functions/internal" || e.code === "functions/not-found"
      ? "Couldn't load models. Save a Groq API key above, then press reload."
      : e.message));
  };
  useEffect(loadModels, []);

  if (!s) return <div className="card">Loading…</div>;
  const set = <K extends keyof AiSettings>(k: K, v: AiSettings[K]) => setS({ ...s, [k]: v });
  const save = () => act(() => setDoc(doc(db!, "settings", "support"), { ...s, updatedAt: serverTimestamp() }, { merge: true }), "AI settings saved · live for new messages");
  const run = () => {
    if (!functions) return;
    setTesting(true); setTest(null);
    httpsCallable(functions, "supportTest", { timeout: 70000 })({ settings: s, question })
      .then((r: any) => setTest(r.data), (e) => setTest({ error: e.message }))
      .finally(() => setTesting(false));
  };
  const known = models.some((m) => m.id === s.model);

  return (
    <div className="card form">
      <div className="card-h"><h2><Bot size={17} style={{ verticalAlign: -3, marginRight: 6 }} />AI support assistant</h2>
        <label className="toggle"><input type="checkbox" checked={s.enabled} onChange={(e) => set("enabled", e.target.checked)} /><span />{s.enabled ? "On" : "Off: all chats go to agents"}</label>
      </div>
      <p className="sub" style={{ marginTop: -6 }}>Runs on Groq. Every reply is grounded in the live catalogue, the customer&apos;s own orders and service visits, the cancellation policy, and the knowledge below.</p>
      <GroqKey act={act} onSaved={loadModels} />

      <div className="grid2">
        <label>Model
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <select className="input" style={{ flex: 1 }} value={s.model} onChange={(e) => set("model", e.target.value)}>
              {!known && <option value={s.model}>{s.model}{models.length ? " (not available)" : ""}</option>}
              {models.map((m) => <option key={m.id} value={m.id}>{m.id}{m.context ? ` · ${Math.round(m.context / 1000)}k ctx` : ""}</option>)}
            </select>
            <button type="button" className="btn ghost icon" title="Reload models from Groq" onClick={loadModels}><RefreshCw size={15} /></button>
          </div>
          {modelErr && <small className="error">{modelErr}</small>}
        </label>
        <label>Assistant name<input className="input" value={s.assistantName} onChange={(e) => set("assistantName", e.target.value)} /></label>
      </div>
      <label>Creativity · {s.temperature.toFixed(1)}
        <input type="range" min={0} max={1} step={0.1} value={s.temperature} onChange={(e) => set("temperature", Number(e.target.value))} />
        <small className="sub">Lower is more factual and consistent. 0.2–0.4 suits support.</small>
      </label>
      <label>Instructions (tone, what to promote, what to avoid)
        <textarea className="input" rows={3} placeholder="e.g. Always mention free installation. Reply in Telugu if the customer writes in Telugu." value={s.instructions} onChange={(e) => set("instructions", e.target.value)} />
      </label>
      <label>Knowledge base (policies, FAQs, delivery areas, warranty, store hours)
        <textarea className="input" rows={8} placeholder="One fact per line. The assistant only answers from what it's given here and the live data." value={s.knowledge} onChange={(e) => set("knowledge", e.target.value)} />
      </label>
      <div className="row"><button className="btn" onClick={save}><Save size={15} />Save settings</button></div>

      <div className="testbox">
        <b>Try it before saving</b>
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <input className="input" style={{ flex: 1 }} value={question} onChange={(e) => setQuestion(e.target.value)} />
          <button className="btn ghost" onClick={run} disabled={testing}><Play size={14} />{testing ? "Asking…" : "Test"}</button>
        </div>
        {test && (test.error ? <p className="error">{test.error}</p> : (
          <div className="msg us ai" style={{ maxWidth: "100%" }}>
            <small>{s.assistantName} · {s.model} · {test.ms} ms{test.transfer ? ` · would hand over: ${test.reason}` : ""}</small>
            <p>{test.text ? plainText(test.text) : "(no text, only a hand-over)"}</p>
          </div>
        ))}
        <small className="sub">Uses your own admin account as the sample customer.</small>
      </div>
    </div>
  );
}

/**
 * The key goes to secrets/groq, which rules make write-only: once saved, no browser can read it back.
 * settings/groqKey keeps only the last 4 characters so admins can tell which key is active.
 */
function GroqKey({ act, onSaved }: { act: Act; onSaved: () => void }) {
  const [hint, setHint] = useState<{ hint?: string; setAt?: any } | null | undefined>(undefined);
  const [value, setValue] = useState("");
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(doc(db, "settings", "groqKey"), (d) => setHint(d.exists() ? d.data() : null));
  }, []);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const key = value.trim();
    if (!key || !db) return;
    act(async () => {
      await setDoc(doc(db!, "secrets", "groq"), { apiKey: key, updatedAt: serverTimestamp() });
      await setDoc(doc(db!, "settings", "groqKey"), { hint: key.slice(-4), setAt: serverTimestamp() });
      setValue(""); setEditing(false);
      setTimeout(onSaved, 500);
    }, "Groq key saved. The assistant is live within a minute.");
  };
  const remove = () => act(async () => {
    await deleteDoc(doc(db!, "secrets", "groq"));
    await deleteDoc(doc(db!, "settings", "groqKey"));
  }, "Groq key removed. New chats go straight to your team.");

  if (hint === undefined) return null;
  return (
    <div className={`keybox ${hint ? "ok" : "missing"}`}>
      <KeyRound size={18} />
      {hint && !editing ? (
        <>
          <div style={{ flex: 1 }}><b>Groq API key saved</b><small>Ends in ••••{hint.hint}{hint.setAt ? ` · ${when(hint.setAt)}` : ""}. It can&apos;t be viewed again.</small></div>
          <button className="btn ghost sm" onClick={() => setEditing(true)}>Replace</button>
          <button className="btn bad sm" onClick={remove}>Remove</button>
        </>
      ) : (
        <form className="row" style={{ flex: 1, flexWrap: "nowrap" }} onSubmit={save}>
          <div style={{ flex: 1 }}>
            {!hint && <><b>No Groq API key yet</b><small>Until you add one, every chat goes straight to your support team. Create a key at console.groq.com → API Keys.</small></>}
            <input className="input" style={{ width: "100%", marginTop: 8 }} type="password" autoComplete="off" spellCheck={false} placeholder="gsk_…" value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <button className="btn sm" disabled={!value.trim()} style={{ alignSelf: "flex-end" }}>Save key</button>
          {hint && <button type="button" className="btn ghost sm" style={{ alignSelf: "flex-end" }} onClick={() => { setEditing(false); setValue(""); }}>Cancel</button>}
        </form>
      )}
    </div>
  );
}

function PolicyCard({ act }: { act: Act }) {
  const [p, setP] = useState<CancellationPolicy | null>(null);
  useEffect(() => {
    if (!db) return;
    getDoc(doc(db, "config", "cancellation")).then((d) => setP({ ...DEFAULT_POLICY, ...(d.data() ?? {}) } as CancellationPolicy));
  }, []);
  if (!p) return <div className="card">Loading…</div>;
  const set = <K extends keyof CancellationPolicy>(k: K, v: CancellationPolicy[K]) => setP({ ...p, [k]: v });
  const num = (v: string, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const save = () => act(() => setDoc(doc(db!, "config", "cancellation"), { ...p, updatedAt: serverTimestamp() }), "Cancellation policy saved · live in the app");

  return (
    <div className="card form">
      <div className="card-h"><h2><ShieldCheck size={17} style={{ verticalAlign: -3, marginRight: 6 }} />Cancellation & returns policy</h2></div>
      <div className="grid2">
        <label>Customers can cancel until
          <select className="input" value={p.allowUntil} onChange={(e) => {
            const v = e.target.value as CancellationPolicy["allowUntil"];
            setP({ ...p, allowUntil: v, freeUntil: v === "confirmed" ? "confirmed" : p.freeUntil });
          }}>
            <option value="processing">Shipped (allowed while packed)</option>
            <option value="confirmed">Packed (not once packed)</option>
          </select>
        </label>
        <label>Free cancellation until
          <select className="input" value={p.freeUntil} disabled={p.allowUntil === "confirmed"} onChange={(e) => set("freeUntil", e.target.value as CancellationPolicy["freeUntil"])}>
            <option value="processing">Shipped (always free)</option>
            <option value="confirmed">Packed (fee after packing)</option>
          </select>
        </label>
        <label>Fee after packing (%)
          <input className="input" type="number" min={0} max={50} value={p.feePercent} disabled={p.freeUntil === p.allowUntil} onChange={(e) => set("feePercent", num(e.target.value, 50))} />
        </label>
        <label>Time limit (hours, 0 = none)
          <input className="input" type="number" min={0} max={720} value={p.windowHours} onChange={(e) => set("windowHours", num(e.target.value, 720))} />
        </label>
        <label>Return window after delivery (days)
          <input className="input" type="number" min={0} max={90} value={p.returnDays} onChange={(e) => set("returnDays", num(e.target.value, 90))} />
        </label>
      </div>
      <label>Extra terms (one per line)
        <textarea className="input" rows={3} placeholder="e.g. Installed units can't be returned unless defective." value={p.notes} onChange={(e) => set("notes", e.target.value)} />
      </label>
      <div className="preview">
        <small className="eyebrow">CUSTOMERS SEE</small>
        <ul>{policyLines(p).map((l) => <li key={l}><CheckCircle2 size={14} />{l}</li>)}</ul>
        <small className="sub">The fee is only deducted from online refunds; cash on delivery orders are never charged. The app, the cancel button and the AI assistant all use this policy.</small>
      </div>
      <div className="row"><button className="btn" onClick={save}><Save size={15} />Save policy</button></div>
    </div>
  );
}

