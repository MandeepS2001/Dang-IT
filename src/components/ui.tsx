"use client";
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { ChevronDown, HelpCircle, X } from "lucide-react";
import { PROVENANCE_LABEL, type Provenance } from "@/domain/types";
import { STATUS_LABEL, STATUS_SYMBOL, type CompatibilityStatus } from "@/domain/compatibility";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

// --------------------------------------------------------------- layout ----

export function PageHeader({ title, kicker, children, description }: { title: string; kicker?: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">{kicker}</p>}
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description && <div className="mt-1 max-w-2xl text-sm text-muted">{description}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Card({ title, icon, action, children, className, tone, id, as: As = "section" }: { title?: ReactNode; icon?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string; tone?: string; id?: string; as?: "section" | "div" | "article" }) {
  return (
    <As id={id} className={cx("print-card rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold tracking-tight">
            {icon && <span className="shrink-0" style={tone ? { color: `var(--${tone})` } : undefined} aria-hidden>{icon}</span>}
            <span className="truncate">{title}</span>
          </h2>
          {action}
        </div>
      )}
      {children}
    </As>
  );
}

export function Grid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3", className)}>{children}</div>;
}

// -------------------------------------------------------------- buttons ----

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "outline"; size?: "sm" | "md" | "lg" };

export function Button({ variant = "secondary", size = "md", className, type = "button", ...p }: BtnProps) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "min-h-9 px-3 text-xs",
        size === "md" && "px-4 text-sm",
        size === "lg" && "min-h-12 px-6 text-base",
        variant === "primary" && "bg-brand text-brand-fg hover:brightness-95",
        variant === "secondary" && "bg-surface-2 text-fg hover:bg-surface-3",
        variant === "outline" && "border border-line text-fg hover:bg-surface-2",
        variant === "ghost" && "text-muted hover:bg-surface-2 hover:text-fg",
        variant === "danger" && "bg-danger/15 text-danger hover:bg-danger/25",
        className,
      )}
      {...p}
    />
  );
}

export function IconButton({ label, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx("inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-fg", className)} {...p}>
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- forms ----

const fieldBase = "w-full rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-sm text-fg placeholder:text-subtle focus:border-brand focus:outline-none";

export function Field({ label, hint, error, children, htmlFor, className }: { label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; htmlFor?: string; className?: string }) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}

export function Input({ label, hint, error, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode; hint?: ReactNode; error?: string }) {
  const id = useId();
  const el = <input id={p.id ?? id} aria-invalid={!!error || undefined} className={cx(fieldBase, "num", className)} {...p} />;
  if (!label) return el;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={p.id ?? id}>
      {el}
    </Field>
  );
}

export function Textarea({ label, hint, className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: ReactNode; hint?: ReactNode }) {
  const id = useId();
  const el = <textarea id={p.id ?? id} className={cx(fieldBase, "min-h-24", className)} {...p} />;
  if (!label) return el;
  return (
    <Field label={label} hint={hint} htmlFor={p.id ?? id}>
      {el}
    </Field>
  );
}

export function Select({ label, hint, options, className, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label?: ReactNode; hint?: ReactNode; options: { value: string; label: string }[] }) {
  const id = useId();
  const el = (
    <div className="relative">
      <select id={p.id ?? id} className={cx(fieldBase, "appearance-none pr-9", className)} {...p}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
    </div>
  );
  if (!label) return el;
  return (
    <Field label={label} hint={hint} htmlFor={p.id ?? id}>
      {el}
    </Field>
  );
}

/** Accessible 1–N scale rendered as a radio group of large buttons. */
export function Scale({ label, value, onChange, min = 1, max = 10, lowLabel, highLabel, allowClear = true }: { label: string; value?: number; onChange: (v: number | undefined) => void; min?: number; max?: number; lowLabel?: string; highLabel?: string; allowClear?: boolean }) {
  const id = useId();
  const nums = Array.from({ length: max - min + 1 }, (_, i) => i + min);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div role="radiogroup" aria-labelledby={id} className="flex flex-wrap gap-1.5">
        {nums.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}${n === min && lowLabel ? ` (${lowLabel})` : ""}${n === max && highLabel ? ` (${highLabel})` : ""}`}
            onClick={() => onChange(allowClear && value === n ? undefined : n)}
            className={cx("num h-10 min-w-10 rounded-xl border text-sm font-semibold", value === n ? "border-brand bg-brand text-brand-fg" : "border-line bg-surface-2 text-fg hover:bg-surface-3")}
          >
            {n}
          </button>
        ))}
      </div>
      {(lowLabel || highLabel) && (
        <div className="flex justify-between text-xs text-muted" id={id}>
          <span>{lowLabel}</span>
          <span>{highLabel}</span>
        </div>
      )}
    </fieldset>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="min-w-0">
        <div id={id} className="text-sm font-medium">
          {label}
        </div>
        {description && <div className="text-xs text-muted">{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx("relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-50", checked ? "border-brand bg-brand" : "border-line bg-surface-3")}
      >
        <span className={cx("absolute top-0.5 h-5 w-5 rounded-full transition-all", checked ? "left-6 bg-brand-fg" : "left-0.5 bg-fg")} />
        <span className="sr-only">{checked ? "On" : "Off"}</span>
      </button>
    </div>
  );
}

export function Chip({ selected, onClick, children, className }: { selected?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx("min-h-10 rounded-full border px-3.5 py-1.5 text-sm transition-colors", selected ? "border-brand bg-brand/15 text-fg" : "border-line bg-surface-2 text-muted hover:text-fg", className)}
    >
      {selected && <span aria-hidden>✓ </span>}
      {children}
    </button>
  );
}

// -------------------------------------------------------------- display ----

export function Badge({ children, tone = "subtle", className }: { children: ReactNode; tone?: string; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold", className)} style={{ borderColor: `color-mix(in oklab, var(--${tone}) 45%, transparent)`, color: `var(--${tone})` }}>
      {children}
    </span>
  );
}

export function ProvenanceBadge({ p }: { p: Provenance }) {
  const tone = p === "clinician_confirmed" || p === "physio_provided" ? "success" : p === "unconfirmed" || p === "unknown" ? "warning" : "subtle";
  return <Badge tone={tone}>{PROVENANCE_LABEL[p]}</Badge>;
}

const STATUS_TONE: Record<CompatibilityStatus, string> = {
  no_known_conflict: "success",
  modified_version_available: "info",
  requires_assessment: "warning",
  insufficient_information: "warning",
  excluded_restriction: "danger",
  excluded_clinician: "danger",
  excluded_by_you: "danger",
};

export function StatusBadge({ status }: { status: CompatibilityStatus }) {
  return (
    <Badge tone={STATUS_TONE[status]}>
      <span aria-hidden>{STATUS_SYMBOL[status]}</span> {STATUS_LABEL[status]}
    </Badge>
  );
}

export function Stat({ label, value, unit, sub, tone }: { label: string; value: ReactNode; unit?: string; sub?: ReactNode; tone?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted">{label}</div>
      <div className="num mt-0.5 text-2xl font-bold tracking-tight" style={tone ? { color: `var(--${tone})` } : undefined}>
        {value}
        {unit && <span className="ml-1 text-sm font-medium text-muted">{unit}</span>}
      </div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
}

export const NOT_RECORDED = <span className="text-sm font-medium text-subtle">Not recorded</span>;

export function Empty({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-4 py-8 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-brand" aria-hidden>
        {icon ?? <span className="text-xl font-black leading-none">.</span>}
      </div>
      <p className="text-sm font-semibold">{title}</p>
      {children && <div className="max-w-sm text-sm text-muted">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Ring({ value, max, size = 88, stroke = 9, color = "var(--brand)", label, children }: { value?: number; max?: number; size?: number; stroke?: number; color?: string; label: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value != null && max ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={value == null ? `${label}: not recorded` : `${label}: ${Math.round(value)} of ${max}`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring-track)" strokeWidth={stroke} />
        {value != null && pct > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} className="transition-[stroke-dasharray] duration-500" />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Bar({ value, max, color = "var(--brand)", label }: { value: number; max: number; color?: string; label: string }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/** "Why this?" disclosure — shows the actual inputs behind a recommendation. */
export function Why({ reasons, title = "Why this?", children }: { reasons: string[]; title?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!reasons.length && !children) return null;
  return (
    <div className="mt-2">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-muted hover:text-fg">
        <HelpCircle className="h-3.5 w-3.5" aria-hidden /> {title}
      </button>
      {open && (
        <div id={id} className="fade-in mt-1 rounded-xl bg-surface-2 p-3 text-xs text-muted">
          <ul className="list-disc space-y-1 pl-4">
            {reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
          {children}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- dialog ---

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-label={title}
      className={cx("m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-3xl border border-line bg-surface p-0 text-fg shadow-2xl", wide ? "max-w-3xl" : "max-w-lg")}
    >
      {open && (
        <div className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold tracking-tight">{title}</h2>
            <IconButton label="Close" onClick={onClose}>
              <X className="h-5 w-5" />
            </IconButton>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

// ----------------------------------------------------------------- toast ---

type ToastMsg = { id: number; text: string; tone?: "success" | "danger" | "info" };
const listeners = new Set<(t: ToastMsg) => void>();
let toastSeq = 0;
export function toast(text: string, tone: ToastMsg["tone"] = "success") {
  const t = { id: ++toastSeq, text, tone };
  listeners.forEach((l) => l(t));
}

export function Toaster() {
  const [items, setItems] = useState<ToastMsg[]>([]);
  useEffect(() => {
    const l = (t: ToastMsg) => {
      setItems((x) => [...x, t]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), 3500);
    };
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {items.map((t) => (
        <div key={t.id} className="fade-in pointer-events-auto rounded-full border border-line bg-surface-2 px-4 py-2 text-sm font-medium shadow-lg">
          <span aria-hidden style={{ color: `var(--${t.tone ?? "success"})` }}>{t.tone === "danger" ? "⚠ " : "✓ "}</span>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="mb-4 flex gap-1 overflow-x-auto rounded-full bg-surface-2 p-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx("min-h-9 shrink-0 rounded-full px-4 text-sm font-semibold", value === t.value ? "bg-surface text-fg shadow" : "text-muted hover:text-fg")}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Notice({ tone = "info", title, children, icon }: { tone?: "info" | "warning" | "danger" | "success"; title?: ReactNode; children?: ReactNode; icon?: ReactNode }) {
  const symbol = tone === "danger" ? "⚠" : tone === "warning" ? "△" : tone === "success" ? "✓" : "ℹ";
  return (
    <div className="rounded-2xl border p-3.5 text-sm" style={{ borderColor: `color-mix(in oklab, var(--${tone}) 45%, transparent)`, background: `color-mix(in oklab, var(--${tone}) 9%, transparent)` }} role={tone === "danger" ? "alert" : undefined}>
      <div className="flex gap-2.5">
        <span aria-hidden className="mt-0.5 font-bold" style={{ color: `var(--${tone})` }}>
          {icon ?? symbol}
        </span>
        <div className="min-w-0">
          {title && <div className="font-semibold">{title}</div>}
          {children && <div className="text-muted [&_a]:underline">{children}</div>}
        </div>
      </div>
    </div>
  );
}

export function download(filename: string, content: string | Blob, mime = "application/json") {
  const blob = typeof content === "string" ? new Blob([content], { type: mime }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function num(v: string): number | undefined {
  if (v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}
