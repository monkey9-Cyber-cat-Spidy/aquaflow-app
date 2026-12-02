"use client";
import { useMemo, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

/** Inclusive day range; both ends are local midnights. */
export type DateRange = { from: number; to: number; label: string };

const DAY = 864e5;
const midnight = (t: number | Date) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const today = () => midnight(Date.now());
const fmt = (t: number, year = false) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });

export const PRESETS: { key: string; label: string; make: () => DateRange }[] = [
  { key: "today", label: "Today", make: () => ({ from: today(), to: today(), label: "Today" }) },
  { key: "yesterday", label: "Yesterday", make: () => ({ from: today() - DAY, to: today() - DAY, label: "Yesterday" }) },
  { key: "7", label: "Last 7 days", make: () => ({ from: today() - 6 * DAY, to: today(), label: "Last 7 days" }) },
  { key: "14", label: "Last 14 days", make: () => ({ from: today() - 13 * DAY, to: today(), label: "Last 14 days" }) },
  { key: "30", label: "Last 30 days", make: () => ({ from: today() - 29 * DAY, to: today(), label: "Last 30 days" }) },
  { key: "90", label: "Last 90 days", make: () => ({ from: today() - 89 * DAY, to: today(), label: "Last 90 days" }) },
  { key: "month", label: "This month", make: () => { const d = new Date(); return { from: midnight(new Date(d.getFullYear(), d.getMonth(), 1)), to: today(), label: "This month" }; } },
  { key: "lastmonth", label: "Last month", make: () => { const d = new Date(); return { from: midnight(new Date(d.getFullYear(), d.getMonth() - 1, 1)), to: midnight(new Date(d.getFullYear(), d.getMonth(), 0)), label: "Last month" }; } },
];
export const defaultRange = () => PRESETS[2].make();

/** Number of days in the range, inclusive. */
export const spanDays = (r: DateRange) => Math.round((r.to - r.from) / DAY) + 1;
export const rangeText = (r: DateRange) => (r.from === r.to ? fmt(r.from, true) : `${fmt(r.from)} – ${fmt(r.to, true)}`);

function Month({ year, month, sel, hover, onPick, onHover }: {
  year: number; month: number; sel: { a: number | null; b: number | null }; hover: number | null; onPick: (t: number) => void; onHover: (t: number | null) => void;
}) {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Monday-first grid
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => midnight(new Date(year, month, i + 1)))];
  const lo = sel.a !== null ? Math.min(sel.a, sel.b ?? hover ?? sel.a) : null;
  const hi = sel.a !== null ? Math.max(sel.a, sel.b ?? hover ?? sel.a) : null;
  const max = today();
  return (
    <div className="cal-month">
      <b className="cal-title">{first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</b>
      <div className="cal-grid">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => <span key={w} className="cal-w">{w}</span>)}
        {cells.map((t, i) => {
          if (t === null) return <span key={`e${i}`} />;
          const inR = lo !== null && hi !== null && t >= lo && t <= hi;
          const edge = t === lo || t === hi;
          const future = t > max;
          return (
            <button key={t} type="button" disabled={future}
              className={`cal-d ${inR ? "in" : ""} ${edge ? "edge" : ""} ${t === max ? "now" : ""}`}
              onClick={() => onPick(t)} onMouseEnter={() => onHover(t)} onMouseLeave={() => onHover(null)}>
              {new Date(t).getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Calendar popover with presets and a two-month range picker. */
export function DateRangePicker({ value, onChange }: { value: DateRange; onChange: (r: DateRange) => void }) {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<{ a: number | null; b: number | null }>({ a: value.from, b: value.to });
  const [hover, setHover] = useState<number | null>(null);
  const [view, setView] = useState(() => { const d = new Date(value.to); return { y: d.getFullYear(), m: d.getMonth() - 1 }; });
  const months = useMemo(() => [0, 1].map((k) => { const d = new Date(view.y, view.m + k, 1); return { y: d.getFullYear(), m: d.getMonth() }; }), [view]);
  const atEnd = months[1].y === new Date().getFullYear() && months[1].m === new Date().getMonth();

  const show = () => { setSel({ a: value.from, b: value.to }); const d = new Date(value.to); setView({ y: d.getFullYear(), m: d.getMonth() - 1 }); setOpen(true); };
  const pick = (t: number) => setSel((s) => (s.a === null || s.b !== null ? { a: t, b: null } : { a: s.a, b: t }));
  const apply = () => {
    if (sel.a === null) return;
    const b = sel.b ?? sel.a;
    const from = Math.min(sel.a, b), to = Math.max(sel.a, b);
    onChange({ from, to, label: from === to ? fmt(from, true) : `${fmt(from)} – ${fmt(to, true)}` });
    setOpen(false);
  };
  const preset = (p: (typeof PRESETS)[number]) => { onChange(p.make()); setOpen(false); };
  const shift = (k: number) => setView((v) => { const d = new Date(v.y, v.m + k, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  return (
    <div className="drp">
      <button type="button" className={`chip drp-btn ${open ? "on" : ""}`} onClick={() => (open ? setOpen(false) : show())}>
        <CalendarDays size={15} />{rangeText(value)}<ChevronDown size={14} className="chev" />
      </button>
      {open && (
        <>
          <div className="menu-scrim" onClick={() => setOpen(false)} />
          <div className="drp-pop" role="dialog" aria-label="Choose date range">
            <div className="drp-presets">
              {PRESETS.map((p) => <button key={p.key} type="button" className={value.label === p.label ? "on" : ""} onClick={() => preset(p)}>{p.label}</button>)}
            </div>
            <div className="drp-main">
              <div className="drp-nav">
                <button type="button" className="iconbtn sm" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={16} /></button>
                <button type="button" className="iconbtn sm" onClick={() => shift(1)} disabled={atEnd} aria-label="Next month"><ChevronRight size={16} /></button>
              </div>
              <div className="drp-months">
                {months.map((mo) => <Month key={`${mo.y}-${mo.m}`} year={mo.y} month={mo.m} sel={sel} hover={sel.b === null ? hover : null} onPick={pick} onHover={setHover} />)}
              </div>
              <div className="drp-foot">
                <span className="sub" style={{ margin: 0 }}>
                  {sel.a === null ? "Pick a start date" : sel.b === null ? `${fmt(sel.a, true)} – pick an end date` : rangeText({ from: Math.min(sel.a, sel.b), to: Math.max(sel.a, sel.b), label: "" })}
                </span>
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>Cancel</button>
                  <button type="button" className="btn sm" onClick={apply} disabled={sel.a === null}>Apply</button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Compact preset dropdown (e.g. on the revenue card) bound to the same range. */
export function RangePresetMenu({ value, onChange }: { value: DateRange; onChange: (r: DateRange) => void }) {
  const [open, setOpen] = useState(false);
  const label = PRESETS.some((p) => p.label === value.label) ? value.label : "Custom";
  return (
    <div className="drp">
      <button type="button" className={`chip drp-btn ${open ? "on" : ""}`} style={{ padding: "6px 10px" }} onClick={() => setOpen((o) => !o)}>
        {label}<ChevronDown size={14} className="chev" />
      </button>
      {open && (
        <>
          <div className="menu-scrim" onClick={() => setOpen(false)} />
          <div className="menu" style={{ width: 180 }}>
            {PRESETS.filter((p) => ["7", "14", "30", "90", "month", "lastmonth"].includes(p.key)).map((p) => (
              <button key={p.key} type="button" className={value.label === p.label ? "sel" : ""} onClick={() => { onChange(p.make()); setOpen(false); }}>{p.label}</button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
