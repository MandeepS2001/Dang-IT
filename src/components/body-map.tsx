"use client";
import type { BodyRegion, Side } from "@/domain/types";

export interface RegionPick {
  region: BodyRegion;
  side: Side;
}

type Shape = { region: BodyRegion; side: Side; label: string; d: { cx: number; cy: number; rx: number; ry: number } };

// Simple schematic figure (viewer's left = person's right on the front view).
const FRONT: Shape[] = [
  { region: "head", side: "none", label: "Head", d: { cx: 100, cy: 30, rx: 18, ry: 22 } },
  { region: "neck", side: "none", label: "Neck", d: { cx: 100, cy: 60, rx: 9, ry: 7 } },
  { region: "shoulder", side: "right", label: "Right shoulder", d: { cx: 68, cy: 78, rx: 13, ry: 10 } },
  { region: "shoulder", side: "left", label: "Left shoulder", d: { cx: 132, cy: 78, rx: 13, ry: 10 } },
  { region: "chest", side: "none", label: "Chest", d: { cx: 100, cy: 92, rx: 24, ry: 16 } },
  { region: "abdomen", side: "none", label: "Abdomen", d: { cx: 100, cy: 128, rx: 22, ry: 18 } },
  { region: "elbow", side: "right", label: "Right elbow", d: { cx: 56, cy: 124, rx: 8, ry: 9 } },
  { region: "elbow", side: "left", label: "Left elbow", d: { cx: 144, cy: 124, rx: 8, ry: 9 } },
  { region: "wrist", side: "right", label: "Right wrist", d: { cx: 48, cy: 162, rx: 7, ry: 7 } },
  { region: "wrist", side: "left", label: "Left wrist", d: { cx: 152, cy: 162, rx: 7, ry: 7 } },
  { region: "hand", side: "right", label: "Right hand", d: { cx: 45, cy: 180, rx: 8, ry: 10 } },
  { region: "hand", side: "left", label: "Left hand", d: { cx: 155, cy: 180, rx: 8, ry: 10 } },
  { region: "hip", side: "right", label: "Right hip", d: { cx: 84, cy: 158, rx: 12, ry: 10 } },
  { region: "hip", side: "left", label: "Left hip", d: { cx: 116, cy: 158, rx: 12, ry: 10 } },
  { region: "knee", side: "right", label: "Right knee", d: { cx: 86, cy: 222, rx: 10, ry: 10 } },
  { region: "knee", side: "left", label: "Left knee", d: { cx: 114, cy: 222, rx: 10, ry: 10 } },
  { region: "ankle", side: "right", label: "Right ankle", d: { cx: 88, cy: 278, rx: 7, ry: 7 } },
  { region: "ankle", side: "left", label: "Left ankle", d: { cx: 112, cy: 278, rx: 7, ry: 7 } },
  { region: "foot", side: "right", label: "Right foot", d: { cx: 86, cy: 294, rx: 10, ry: 6 } },
  { region: "foot", side: "left", label: "Left foot", d: { cx: 114, cy: 294, rx: 10, ry: 6 } },
];
const BACK: Shape[] = [
  { region: "head", side: "none", label: "Head", d: { cx: 100, cy: 30, rx: 18, ry: 22 } },
  { region: "neck", side: "none", label: "Neck", d: { cx: 100, cy: 60, rx: 9, ry: 7 } },
  { region: "shoulder", side: "left", label: "Left shoulder", d: { cx: 68, cy: 78, rx: 13, ry: 10 } },
  { region: "shoulder", side: "right", label: "Right shoulder", d: { cx: 132, cy: 78, rx: 13, ry: 10 } },
  { region: "upper_back", side: "none", label: "Upper back", d: { cx: 100, cy: 94, rx: 24, ry: 16 } },
  { region: "spine", side: "none", label: "Spine", d: { cx: 100, cy: 118, rx: 4, ry: 34 } },
  { region: "lower_back", side: "none", label: "Lower back", d: { cx: 100, cy: 138, rx: 20, ry: 11 } },
  { region: "elbow", side: "left", label: "Left elbow", d: { cx: 56, cy: 124, rx: 8, ry: 9 } },
  { region: "elbow", side: "right", label: "Right elbow", d: { cx: 144, cy: 124, rx: 8, ry: 9 } },
  { region: "wrist", side: "left", label: "Left wrist", d: { cx: 48, cy: 162, rx: 7, ry: 7 } },
  { region: "wrist", side: "right", label: "Right wrist", d: { cx: 152, cy: 162, rx: 7, ry: 7 } },
  { region: "glutes", side: "both", label: "Glutes", d: { cx: 100, cy: 166, rx: 26, ry: 13 } },
  { region: "knee", side: "left", label: "Back of left knee", d: { cx: 86, cy: 222, rx: 10, ry: 10 } },
  { region: "knee", side: "right", label: "Back of right knee", d: { cx: 114, cy: 222, rx: 10, ry: 10 } },
  { region: "ankle", side: "left", label: "Left ankle", d: { cx: 88, cy: 278, rx: 7, ry: 7 } },
  { region: "ankle", side: "right", label: "Right ankle", d: { cx: 112, cy: 278, rx: 7, ry: 7 } },
];

const SILHOUETTE =
  "M100 8 a22 22 0 1 1 0.1 0 Z M82 64 h36 l26 10 l10 50 l8 50 l-12 4 l-12 -48 l-6 -26 l0 70 l-6 112 l-14 0 l-2 -100 l-4 0 l-2 100 l-14 0 l-6 -112 l0 -70 l-6 26 l-12 48 l-12 -4 l8 -50 l10 -50 Z";

export function BodyMap({ selected, onToggle, highlighted = [] }: { selected: RegionPick[]; onToggle: (r: RegionPick) => void; highlighted?: RegionPick[] }) {
  const isSel = (s: Shape, list: RegionPick[]) => list.some((p) => p.region === s.region && (p.side === s.side || p.side === "both" || s.side === "both" || s.side === "none"));
  const view = (title: string, shapes: Shape[]) => (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 0 200 310" className="h-72 w-auto" role="group" aria-label={`${title} body view. Select affected areas.`}>
        <path d={SILHOUETTE} fill="var(--surface-2)" stroke="var(--border)" strokeWidth={1.5} aria-hidden />
        {shapes.map((s) => {
          const sel = isSel(s, selected);
          const hi = isSel(s, highlighted);
          return (
            <ellipse
              key={`${s.region}-${s.side}`}
              {...s.d}
              role="checkbox"
              aria-checked={sel}
              aria-label={`${s.label}${hi ? " (has a record)" : ""}`}
              tabIndex={0}
              onClick={() => onToggle({ region: s.region, side: s.side })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onToggle({ region: s.region, side: s.side });
                }
              }}
              className="cursor-pointer outline-none focus-visible:stroke-[var(--fg)] focus-visible:[stroke-width:3]"
              fill={sel ? "var(--brand)" : hi ? "var(--warning)" : "transparent"}
              fillOpacity={sel ? 0.85 : hi ? 0.5 : 1}
              stroke={sel ? "var(--brand)" : "var(--muted)"}
              strokeDasharray={sel ? undefined : "3 3"}
              strokeWidth={1.5}
            >
              <title>{s.label}</title>
            </ellipse>
          );
        })}
      </svg>
      <figcaption className="text-xs text-muted">{title}</figcaption>
    </figure>
  );
  return (
    <div>
      <div className="flex flex-wrap justify-center gap-6">
        {view("Front", FRONT)}
        {view("Back", BACK)}
      </div>
      <p className="mt-2 text-center text-xs text-subtle">Filled = selected · amber = existing record. You don&apos;t need to know the exact anatomical structure.</p>
    </div>
  );
}
