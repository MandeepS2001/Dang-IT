"use client";
import { useState } from "react";
import { Info } from "lucide-react";
import { useApp } from "@/components/store";
import { Badge, Card, Chip, Notice, PageHeader } from "@/components/ui";
import { CAPABILITIES, STATUS_TEXT, type CapabilityStatus } from "@/domain/capabilities";

const TONE: Record<CapabilityStatus, string> = {
  implemented: "success",
  requires_configuration: "info",
  in_development: "warning",
  requires_review: "warning",
  requires_integration: "info",
  planned: "subtle",
  unsupported: "danger",
};

export default function StatusPage() {
  const { mode } = useApp();
  const [filter, setFilter] = useState<CapabilityStatus | "all">("all");
  const rows = CAPABILITIES.filter((c) => filter === "all" || c.status === filter);
  const counts = Object.fromEntries((Object.keys(STATUS_TEXT) as CapabilityStatus[]).map((s) => [s, CAPABILITIES.filter((c) => c.status === s).length]));
  return (
    <div className="space-y-6">
      <PageHeader kicker="You" title="Capabilities & status" description="What works today, what needs configuration or professional review, and what isn't available. Nothing on this list is claimed beyond what's actually built." />
      <Notice tone="warning" title="Not production-ready">
        This build runs in {mode === "local" ? "device-only mode" : "cloud mode"}. It has not had an independent security review, clinical content review, or legal/privacy review — required before any public release.
      </Notice>
      <div className="flex flex-wrap gap-2">
        <Chip selected={filter === "all"} onClick={() => setFilter("all")}>All ({CAPABILITIES.length})</Chip>
        {(Object.keys(STATUS_TEXT) as CapabilityStatus[]).filter((s) => counts[s]).map((s) => <Chip key={s} selected={filter === s} onClick={() => setFilter(s)}>{STATUS_TEXT[s]} ({counts[s]})</Chip>)}
      </div>
      <Card icon={<Info className="h-4 w-4" />} title="Registry">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-subtle"><tr><th scope="col" className="py-2 pr-3">Spec §</th><th scope="col" className="py-2 pr-3">Capability</th><th scope="col" className="py-2 pr-3">Status</th><th scope="col" className="py-2">Notes</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((c) => (
                <tr key={c.spec + c.name} className="align-top">
                  <td className="py-2 pr-3 tabular-nums text-subtle">{c.spec}</td>
                  <td className="py-2 pr-3">{c.name}</td>
                  <td className="py-2 pr-3"><Badge tone={TONE[c.status]}>{STATUS_TEXT[c.status]}</Badge></td>
                  <td className="py-2 text-muted">{c.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
