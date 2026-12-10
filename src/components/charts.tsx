"use client";
/**
 * Lightweight accessible SVG charts. Every chart renders a text summary and
 * never interpolates missing days as zero.
 */
import { useId } from "react";
import { formatDateKey } from "@/domain/time";

export interface SeriesPoint {
  on: string;
  value: number;
}

export function Sparkline({ values, color = "var(--brand)", width = 96, height = 28, label }: { values: number[]; color?: string; width?: number; height?: number; label: string }) {
  if (values.length < 2) return <span className="text-xs text-subtle">{values.length ? "1 entry" : "No data yet"}</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * width},${height - 2 - ((v - min) / span) * (height - 4)}`).join(" ");
  return (
    <svg width={width} height={height} role="img" aria-label={`${label}: ${values.length} values from ${values[0]} to ${values[values.length - 1]}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export interface LineSeries {
  label: string;
  points: SeriesPoint[];
  color: string;
  dashed?: boolean;
  dots?: boolean;
}

export function LineChart({ series, height = 200, unit = "", goal, markers = [], summary, yMin, yMax }: { series: LineSeries[]; height?: number; unit?: string; goal?: { value: number; label: string }; markers?: { value: number; label: string }[]; summary: string; yMin?: number; yMax?: number }) {
  const id = useId();
  const all = series.flatMap((s) => s.points);
  if (all.length === 0) return <p className="py-8 text-center text-sm text-subtle">No entries in this range.</p>;
  const W = 640;
  const H = height;
  const pad = { l: 44, r: 12, t: 12, b: 26 };
  const dates = Array.from(new Set(all.map((p) => p.on))).sort();
  const t0 = Date.parse(dates[0]);
  const t1 = Date.parse(dates[dates.length - 1]);
  const tspan = t1 - t0 || 86_400_000;
  const vals = [...all.map((p) => p.value), ...(goal ? [goal.value] : []), ...markers.map((m) => m.value)];
  let lo = yMin ?? Math.min(...vals);
  let hi = yMax ?? Math.max(...vals);
  if (hi === lo) {
    hi += 1;
    lo -= 1;
  }
  const padV = (hi - lo) * 0.08;
  lo -= padV;
  hi += padV;
  const x = (on: string) => pad.l + ((Date.parse(on) - t0) / tspan) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const ticks = [lo + padV, (lo + hi) / 2, hi - padV];
  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-labelledby={`${id}-s`}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray="2 4" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)" className="num">
              {Math.round(t * 10) / 10}
            </text>
          </g>
        ))}
        {goal && (
          <g>
            <line x1={pad.l} x2={W - pad.r} y1={y(goal.value)} y2={y(goal.value)} stroke="var(--brand)" strokeDasharray="6 4" strokeWidth={1.5} />
            <text x={W - pad.r} y={y(goal.value) - 4} textAnchor="end" fontSize="11" fill="var(--brand)">
              {goal.label}
            </text>
          </g>
        )}
        {markers.map((m, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y(m.value)} y2={y(m.value)} stroke="var(--subtle)" strokeDasharray="1 5" />
            <text x={pad.l + 4} y={y(m.value) - 3} fontSize="10" fill="var(--subtle)">
              {m.label}
            </text>
          </g>
        ))}
        {series.map((s, si) => {
          const pts = [...s.points].sort((a, b) => (a.on < b.on ? -1 : 1));
          // break the line over gaps > 14 days rather than drawing through missing data
          const segs: SeriesPoint[][] = [];
          pts.forEach((p, i) => {
            if (i === 0 || (Date.parse(p.on) - Date.parse(pts[i - 1].on)) / 86_400_000 > 14) segs.push([p]);
            else segs[segs.length - 1].push(p);
          });
          return (
            <g key={si}>
              {segs.map((seg, k) =>
                seg.length > 1 ? (
                  <polyline key={k} points={seg.map((p) => `${x(p.on)},${y(p.value)}`).join(" ")} fill="none" stroke={s.color} strokeWidth={2.25} strokeDasharray={s.dashed ? "5 4" : undefined} strokeLinejoin="round" />
                ) : null,
              )}
              {(s.dots || pts.length < 40) && pts.map((p, i) => <circle key={i} cx={x(p.on)} cy={y(p.value)} r={s.dots ? 3 : 2.2} fill={s.color} />)}
            </g>
          );
        })}
        <text x={pad.l} y={H - 6} fontSize="11" fill="var(--muted)">
          {formatDateKey(dates[0], undefined, { day: "numeric", month: "short" })}
        </text>
        <text x={W - pad.r} y={H - 6} fontSize="11" fill="var(--muted)" textAnchor="end">
          {formatDateKey(dates[dates.length - 1], undefined, { day: "numeric", month: "short" })}
        </text>
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        {series.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden>
              <line x1="0" x2="18" y1="3" y2="3" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dashed ? "4 3" : undefined} />
            </svg>
            {s.label}
          </span>
        ))}
        {unit && <span>Unit: {unit}</span>}
      </figcaption>
      <p id={`${id}-s`} className="sr-only">
        {summary}
      </p>
      <p className="mt-1 text-xs text-subtle">{summary}</p>
    </figure>
  );
}

export function BarChart({ bars, color = "var(--brand)", target, unit = "", summary, height = 140 }: { bars: { label: string; value: number | null }[]; color?: string; target?: number; unit?: string; summary: string; height?: number }) {
  const id = useId();
  const max = Math.max(target ?? 0, ...bars.map((b) => b.value ?? 0), 1);
  return (
    <figure>
      <div className="flex items-end gap-1.5" style={{ height }} role="img" aria-labelledby={`${id}-s`}>
        {bars.map((b, i) => (
          <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            {b.value == null ? (
              <div className="w-full rounded-md border border-dashed border-line" style={{ height: 6 }} title="Not recorded" />
            ) : (
              <div className="w-full rounded-md" style={{ height: `${Math.max(3, (b.value / max) * 100)}%`, background: color }} title={`${b.label}: ${b.value}${unit}`} />
            )}
            <span className="w-full truncate text-center text-[10px] text-muted">{b.label}</span>
          </div>
        ))}
      </div>
      {target != null && <p className="mt-1 text-xs text-subtle">Target {target.toLocaleString()} {unit}</p>}
      <p id={`${id}-s`} className="sr-only">
        {summary}
      </p>
    </figure>
  );
}

/** Calendar heatmap: 0..1 intensities; null = not scheduled; undefined = not recorded. */
export function Heatmap({ days, label }: { days: { on: string; v: number | null | undefined }[]; label: string }) {
  return (
    <div role="img" aria-label={`${label}: ${days.filter((d) => (d.v ?? 0) > 0).length} of ${days.filter((d) => d.v !== null).length} scheduled days completed`} className="grid grid-flow-col grid-rows-7 gap-1">
      {days.map((d) => (
        <div
          key={d.on}
          title={`${d.on}: ${d.v == null ? (d.v === null ? "not scheduled" : "not recorded") : d.v > 0 ? "done" : "not done"}`}
          className="h-3.5 w-3.5 rounded-[3px]"
          style={{ background: d.v === null ? "transparent" : d.v ? `color-mix(in oklab, var(--brand) ${30 + d.v * 70}%, transparent)` : "var(--surface-3)", border: d.v === null ? "1px dashed var(--border)" : undefined }}
        />
      ))}
    </div>
  );
}
