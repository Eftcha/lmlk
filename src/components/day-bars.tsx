"use client";

import { useState } from "react";
import { fmtDate } from "@/lib/format";

/**
 * Baskets per excavation day: one series, thin bars rounded at the top and anchored to the
 * baseline, 2px gaps, recessive axis, a tooltip per bar (hit area = the whole column), and a
 * screen-reader table. Colour comes from the theme's primary token, so dark mode follows.
 */
export function DayBars({ data, label }: { data: { date: string; n: number }[]; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!data.length) return <p className="text-sm text-muted-foreground">No baskets recorded in this area this season.</p>;
  const max = Math.max(...data.map((d) => d.n));
  const W = 560, H = 140, top = 14, bottom = 22, gap = 2;
  const colW = W / data.length;
  const barW = Math.max(4, Math.min(28, colW - gap * 2));
  const y = (n: number) => top + (H - top - bottom) * (1 - n / max);
  const day = (d: string) => fmtDate(d).slice(0, 5); // dd/mm
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-36 w-full" role="img" aria-label={`${label}: ${data.map((d) => `${day(d.date)} ${d.n}`).join(", ")}`} onMouseLeave={() => setHover(null)}>
        <line x1={0} x2={W} y1={H - bottom} y2={H - bottom} className="stroke-border" strokeWidth={1} />
        <text x={0} y={top - 4} className="fill-muted-foreground text-[10px]">{max}</text>
        {data.map((d, i) => {
          const x = i * colW + (colW - barW) / 2;
          const yy = y(d.n);
          const h0 = H - bottom - yy;
          const r = Math.min(4, barW / 2, h0);
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${fmtDate(d.date)}: ${d.n} baskets`}>
              <rect x={i * colW} y={0} width={colW} height={H} fill="transparent" />
              <path
                d={`M${x},${H - bottom} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + barW - r} Q${x + barW},${yy} ${x + barW},${yy + r} V${H - bottom} Z`}
                className={hover === null || hover === i ? "fill-primary" : "fill-primary/40"}
              />
              {(i === 0 || i === data.length - 1 || data.length <= 8) && (
                <text x={i * colW + colW / 2} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">{day(d.date)}</text>
              )}
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="pointer-events-none absolute top-0 rounded-md border bg-popover px-2 py-1 text-xs shadow-sm"
          style={{ left: `clamp(0px, calc(${((hover! + 0.5) / data.length) * 100}% - 48px), calc(100% - 96px))` }}>
          <div className="font-medium">{fmtDate(h.date)}</div>
          <div className="text-muted-foreground"><span className="tabular-nums text-foreground">{h.n}</span> baskets</div>
        </div>
      )}
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{data.map((d) => <tr key={d.date}><th>{fmtDate(d.date)}</th><td>{d.n}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
