"use client";
import { useId, useState } from "react";

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
function smooth(pts: [number, number][]) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export function Sparkline({ values, w = 96, h = 34 }: { values: number[]; w?: number; h?: number }) {
  const id = useId();
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i / Math.max(values.length - 1, 1)) * w, h - 3 - (v / max) * (h - 6)] as [number, number]);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: "visible" }}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2F8BFF" stopOpacity=".35" /><stop offset="1" stopColor="#2F8BFF" stopOpacity="0" /></linearGradient></defs>
      <path d={`${smooth(pts)} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={smooth(pts)} fill="none" stroke="#5CB0FF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function AreaChart({ data, format }: { data: { label: string; value: number }[]; format: (n: number) => string }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const W = 600, H = 200, L = 40, B = 24, T = 10;
  const max = Math.max(...data.map((d) => d.value), 1) * 1.15;
  const x = (i: number) => L + (i / Math.max(data.length - 1, 1)) * (W - L - 10);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const pts = data.map((d, i) => [x(i), y(d.value)] as [number, number]);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  // With no hover, pin the tooltip to the best day rather than (often empty) today.
  const peak = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), data.length - 1);
  const h = hover ?? peak;
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2F8BFF" stopOpacity=".45" /><stop offset="1" stopColor="#2F8BFF" stopOpacity="0" /></linearGradient>
          <filter id={`${id}g`}><feGaussianBlur stdDeviation="3" /></filter>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - 10} y1={y(t)} y2={y(t)} stroke="rgba(120,160,230,.12)" />
            <text x={L - 8} y={y(t) + 4} fill="#5E739A" fontSize="11" textAnchor="end">{t >= 1000 ? `${Math.round(t / 1000)}k` : Math.round(t)}</text>
          </g>
        ))}
        <path d={`${smooth(pts)} L${x(data.length - 1)},${H - B} L${L},${H - B} Z`} fill={`url(#${id})`} />
        <path d={smooth(pts)} fill="none" stroke="#5CB0FF" strokeWidth="5" opacity=".35" filter={`url(#${id}g)`} />
        <path d={smooth(pts)} fill="none" stroke="#5CB0FF" strokeWidth="2.5" strokeLinecap="round" />
        <line x1={x(h)} x2={x(h)} y1={y(data[h].value)} y2={H - B} stroke="#5CB0FF" strokeDasharray="3 4" opacity=".6" />
        <circle cx={x(h)} cy={y(data[h].value)} r="6" fill="#fff" stroke="#2F8BFF" strokeWidth="3" />
        {data.map((d, i) => (
          <g key={d.label}>
            <text x={x(i)} y={H - 4} fill="#8FA4C8" fontSize="11" textAnchor="middle">{d.label}</text>
            <rect x={x(i) - (W - L) / data.length / 2} y={0} width={(W - L) / data.length} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
          </g>
        ))}
      </svg>
      <div className="tip" style={{ left: `${(x(h) / W) * 100}%`, top: `${(y(data[h].value) / H) * 100}%` }}>
        <span className="sub" style={{ marginTop: 0 }}>{data[h].label}</span><b>{format(data[h].value)}</b>
      </div>
    </div>
  );
}

export const PALETTE = ["#2F8BFF", "#5CB0FF", "#8B7CFF", "#34D399", "#F5B83D", "#9FB6D8"];

export function Donut({ parts, center, sub }: { parts: { label: string; value: number }[]; center: string; sub: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const R = 70, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <svg viewBox="0 0 180 180" width="100%" style={{ maxWidth: 180 }}>
      <circle cx="90" cy="90" r={R} fill="none" stroke="rgba(120,160,230,.12)" strokeWidth="22" />
      {parts.map((p, i) => {
        const len = (p.value / total) * C;
        const el = <circle key={p.label} cx="90" cy="90" r={R} fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="22"
          strokeDasharray={`${Math.max(len - 2, 0)} ${C}`} strokeDashoffset={-acc} transform="rotate(-90 90 90)" />;
        acc += len;
        return el;
      })}
      <circle cx="90" cy="90" r="52" fill="#0A1A36" />
      <text x="90" y="88" textAnchor="middle" fill="#EAF1FF" fontSize="24" fontWeight="800">{center}</text>
      <text x="90" y="108" textAnchor="middle" fill="#8FA4C8" fontSize="12">{sub}</text>
    </svg>
  );
}

export function StackedBars({ data, keys }: { data: { label: string; values: number[] }[]; keys: { label: string; color: string }[] }) {
  const W = 420, H = 170, L = 26, B = 22;
  const max = Math.max(...data.map((d) => d.values.reduce((a, b) => a + b, 0)), 1);
  const step = (W - L) / data.length, bw = Math.min(26, step * 0.55);
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}><line x1={L} x2={W} y1={(H - B) * (1 - f)} y2={(H - B) * (1 - f)} stroke="rgba(120,160,230,.12)" />
            <text x={L - 6} y={(H - B) * (1 - f) + 4} fill="#5E739A" fontSize="10" textAnchor="end">{Math.round(max * f)}</text></g>
        ))}
        {data.map((d, i) => {
          let top = H - B;
          return (
            <g key={d.label}>
              {d.values.map((v, k) => {
                const hgt = (v / max) * (H - B - 6);
                top -= hgt;
                return hgt > 0 ? <rect key={k} x={L + i * step + (step - bw) / 2} y={top} width={bw} height={hgt} rx="4" fill={keys[k].color} /> : null;
              })}
              <text x={L + i * step + step / 2} y={H - 5} fill="#8FA4C8" fontSize="11" textAnchor="middle">{d.label}</text>
            </g>
          );
        })}
      </svg>
      <div className="row" style={{ justifyContent: "center", gap: 18, marginTop: 6 }}>
        {keys.map((k) => <span key={k.label} className="sub" style={{ marginTop: 0, display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 9, height: 9, borderRadius: 9, background: k.color, display: "inline-block" }} />{k.label}</span>)}
      </div>
    </div>
  );
}
