import { Phone } from "lucide-react";
import type { SafetyAlert } from "@/domain/safety";

export function SafetyAlertView({ alert }: { alert: SafetyAlert }) {
  return (
    <div role="alert" className="rounded-2xl border-2 border-danger bg-danger/10 p-4">
      <p className="text-base font-bold text-danger">⚠ {alert.title}</p>
      <p className="mt-1 text-sm">{alert.body}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {alert.actions.map((a) =>
          a.tel ? (
            <a key={a.label} href={`tel:${a.tel}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-danger px-4 text-sm font-bold text-white">
              <Phone className="h-4 w-4" aria-hidden /> {a.label}
            </a>
          ) : (
            <span key={a.label} className="inline-flex min-h-11 items-center rounded-full border border-danger px-4 text-sm font-semibold">
              {a.label}
            </span>
          ),
        )}
      </div>
      <p className="mt-2 text-xs text-muted">Safety wording pending clinical review. DANG IT. cannot assess or diagnose symptoms.</p>
    </div>
  );
}
