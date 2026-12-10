"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useStore } from "./store";
import { Symbol, Wordmark } from "./brand";
import { Button, Input, Notice } from "./ui";

export function Welcome() {
  const { deviceProfiles, switchProfile, createDeviceProfile, deleteProfile } = useStore();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string>();

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5 py-10">
      <div className="mb-8 flex flex-col items-start gap-4">
        <Symbol size={64} />
        <h1>
          <Wordmark className="text-5xl" />
        </h1>
        <p className="text-xl font-semibold">Feel good. Live better.</p>
        <p className="text-muted">Everyone has their own version of better. DANG IT. helps you find yours — at your pace, on your terms.</p>
      </div>

      {deviceProfiles.length > 0 && (
        <section aria-labelledby="who" className="mb-8">
          <h2 id="who" className="mb-3 text-sm font-semibold text-muted">
            Who's using DANG IT.?
          </h2>
          <ul className="space-y-2">
            {deviceProfiles.map((p) => (
              <li key={p.id} className="flex items-center gap-2">
                <button type="button" onClick={() => switchProfile(p.id)} className="flex min-h-14 flex-1 items-center justify-between rounded-2xl border border-line bg-surface px-4 text-left hover:bg-surface-2">
                  <span className="font-semibold">{p.label}</span>
                  {p.demo && <span className="text-xs text-muted">Demo · synthetic data</span>}
                </button>
                {confirmDelete === p.id ? (
                  <Button variant="danger" size="sm" onClick={async () => { await deleteProfile(p.id); setConfirmDelete(undefined); }}>
                    Delete forever
                  </Button>
                ) : (
                  <button type="button" aria-label={`Delete profile ${p.label}`} onClick={() => setConfirmDelete(p.id)} className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface-2">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="new" className="rounded-3xl border border-line bg-surface p-5">
        <h2 id="new" className="mb-3 font-semibold">
          {deviceProfiles.length ? "Add someone new" : "Let's begin"}
        </h2>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            await createDeviceProfile(name.trim() || "Me");
            setBusy(false);
          }}
        >
          <Input label="What should we call you?" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your preferred name" autoComplete="nickname" />
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
            Start
          </Button>
        </form>
        <div className="mt-4">
          <Notice tone="warning" title="Local device mode">
            Your information stays in this browser on this device. Each person gets a separate local profile, but this is not password-protected and is not a secure multi-user account. Don't use a shared or public computer for sensitive health information. Browser storage can be cleared — make backups from the Privacy centre.
          </Notice>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await createDeviceProfile("Demo (synthetic)", { demo: true });
            setBusy(false);
          }}
        >
          Explore with a synthetic demo profile
        </Button>
      </section>
    </div>
  );
}

