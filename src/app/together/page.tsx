"use client";
import { Lock, ShieldCheck, Users } from "lucide-react";
import { useApp } from "@/components/store";
import { Badge, Card, Grid, Notice, PageHeader } from "@/components/ui";

const SHAREABLE = [
  "Walking goals", "Gym schedules", "Meal plans", "Grocery lists", "Shared calendar events", "Healthy habits", "Encouragement messages", "Achievements you choose",
];
const NEVER_AUTO = [
  "Weight", "Body measurements", "Calories", "Progress photos", "Medical records", "Medications", "Injuries", "Laboratory results", "Mood logs", "Journal entries",
];

export default function TogetherPage() {
  const { mode } = useApp();
  return (
    <div className="space-y-6">
      <PageHeader kicker="You" title="DANG Together" description="Optional, private support with a partner, friend or family member. Mutual support — never surveillance, never body comparisons, never leaderboards." />
      {mode === "local" ? (
        <Notice tone="info" title="Not available on this device-only version">
          Together needs secure accounts and server-enforced sharing permissions, which only exist in the cloud version (Supabase with Row Level Security). This copy of DANG IT. stores everything on this device, so there is no safe way to share yet. Nothing here pretends to send invitations.
        </Notice>
      ) : (
        <Notice tone="warning" title="Requires configuration">Cloud sharing tables and policies exist in the database schema, but the invitation flow hasn&apos;t been verified end-to-end yet. It stays switched off until it has been.</Notice>
      )}
      <Grid>
        <Card title="What you'll be able to share" icon={<Users className="h-4 w-4" />}>
          <ul className="space-y-1 text-sm">{SHAREABLE.map((s) => <li key={s}>• {s}</li>)}</ul>
          <p className="mt-2 text-xs text-subtle">Every item needs its own explicit permission. Shared workouts still go through each person&apos;s own exercise compatibility checks.</p>
        </Card>
        <Card title="Never shared automatically" icon={<Lock className="h-4 w-4" />}>
          <div className="flex flex-wrap gap-1">{NEVER_AUTO.map((s) => <Badge key={s}>{s}</Badge>)}</div>
        </Card>
        <Card title="How permissions will work" icon={<ShieldCheck className="h-4 w-4" />}>
          <ul className="space-y-1 text-sm text-muted">
            <li>• Expiring invitation links; accept or decline.</li>
            <li>• Granular permissions per capability, enforced by the database — not the app screen.</li>
            <li>• Revoke, disconnect or block at any time; revocation stops future access immediately.</li>
            <li>• Anything already viewed or downloaded can&apos;t necessarily be recalled — we&apos;ll always say so.</li>
          </ul>
        </Card>
      </Grid>
    </div>
  );
}
