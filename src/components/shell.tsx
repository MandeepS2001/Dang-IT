"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Lock, Menu, Plus, Search, X } from "lucide-react";
import { useStore } from "./store";
import { GROUPS, NAV } from "./nav";
import { Symbol, Wordmark } from "./brand";
import { QuickLog } from "./quick-log";
import { Toaster, cx, Button, Input } from "./ui";
import { Welcome } from "./welcome";

function useApplyAppearance() {
  const { settings } = useStore();
  useEffect(() => {
    const root = document.documentElement;
    const theme = settings?.theme ?? "dark";
    const resolved = theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
    root.dataset.theme = resolved;
    root.dataset.contrast = settings?.contrast ?? "standard";
    root.dataset.motion = settings?.reducedMotion ?? "system";
    root.dataset.accent = settings?.accent ?? "lime";
    root.dataset.privacy = settings?.privacyMode ? "on" : "off";
    root.style.setProperty("--text-scale", String(settings?.textScale ?? 1));
  }, [settings]);
}

function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
}

export function Shell({ children }: { children: ReactNode }) {
  const store = useStore();
  const pathname = usePathname();
  const router = useRouter();
  const [quick, setQuick] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState("");
  useApplyAppearance();
  useServiceWorker();

  useEffect(() => setMenu(false), [pathname]);

  const needsOnboarding = store.status === "ready" && !!store.profile && !store.profile.onboardingCompletedAt && pathname !== "/onboarding";
  useEffect(() => {
    if (needsOnboarding) router.replace("/onboarding");
  }, [needsOnboarding, router]);

  const items = useMemo(() => NAV.filter((n) => !n.feature || store.settings?.features[n.feature] !== false), [store.settings]);
  const results = q.trim() ? items.filter((n) => `${n.label} ${n.keywords ?? ""}`.toLowerCase().includes(q.toLowerCase())) : [];

  if (store.status === "loading") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4" aria-busy="true">
        <Symbol size={56} />
        <p className="text-sm text-muted">Opening DANG IT.</p>
      </div>
    );
  }
  if (store.status === "unsupported") {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <Symbol size={56} className="mx-auto" />
        <h1 className="mt-4 text-xl font-bold">This browser can't store data locally</h1>
        <p className="mt-2 text-sm text-muted">DANG IT. needs IndexedDB. Private browsing modes sometimes disable it. Try a regular window.</p>
      </div>
    );
  }
  if (store.status === "no_profile") return <Welcome />;
  if (needsOnboarding) return null;
  if (pathname === "/onboarding") return <main className="min-h-dvh">{children}<Toaster /></main>;

  const minimum = store.settings?.minimumDay.active;
  const shortcutHrefs = store.settings?.shortcuts?.length ? store.settings.shortcuts : ["/", "/fuel", "/strong"];
  const primaryMobile = shortcutHrefs.map((h) => items.find((n) => n.href === h)).filter((n): n is NonNullable<typeof n> => Boolean(n)).slice(0, 3);

  const showAll = !!store.settings?.showAllNav;
  const toggleAll = () => store.settings && void store.saveSettings({ ...store.settings, showAllNav: !showAll });
  const navLink = (n: (typeof items)[number]) => {
    const active = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
    return (
      <li key={n.href}>
        <Link href={n.href} aria-current={active ? "page" : undefined} className={cx("flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm", active ? "bg-surface-2 font-semibold text-fg" : "text-muted hover:bg-surface-2 hover:text-fg")}>
          <n.icon className={cx("h-4 w-4 shrink-0", active && "text-brand")} aria-hidden />
          {n.label}
        </Link>
      </li>
    );
  };
  const coreItems = items.filter((n) => n.core && n.href !== "/settings");
  const onOtherPage = !showAll && !items.some((n) => n.core && (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href))) && pathname !== "/";
  const current = onOtherPage ? items.find((n) => n.href !== "/" && pathname.startsWith(n.href)) : undefined;

  const navList = (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {!showAll ? (
        <ul className="flex flex-col">
          {coreItems.map(navLink)}
          {current && navLink(current)}
        </ul>
      ) : (
        GROUPS.map((g) => {
          const groupItems = items.filter((n) => n.group === g);
          if (!groupItems.length) return null;
          return (
            <div key={g}>
              <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">{g}</p>
              <ul className="flex flex-col">{groupItems.map(navLink)}</ul>
            </div>
          );
        })
      )}
      <div className="flex flex-col">
        {!showAll && <ul className="flex flex-col">{items.filter((n) => n.href === "/settings").map(navLink)}</ul>}
        <button type="button" onClick={toggleAll} aria-expanded={showAll} className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-left text-sm text-muted hover:bg-surface-2 hover:text-fg">
          <Menu className="h-4 w-4 shrink-0" aria-hidden />
          {showAll ? "Show fewer" : "More"}
        </button>
      </div>
    </nav>
  );

  const searchBox = (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
      <Input aria-label="Search DANG IT." placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
      {results.length > 0 && (
        <ul className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
          {results.slice(0, 8).map((r) => (
            <li key={r.href}>
              <Link href={r.href} onClick={() => setQ("")} className="flex min-h-10 items-center gap-2 px-3 text-sm hover:bg-surface-2">
                <r.icon className="h-4 w-4 text-muted" aria-hidden /> {r.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:text-brand-fg">
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto border-r border-line bg-bg px-3 py-5 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-3">
          <Symbol size={30} />
          <Wordmark className="text-xl" />
        </Link>
        {searchBox}
        <Button variant="primary" onClick={() => setQuick(true)} className="mx-1">
          <Plus className="h-4 w-4" aria-hidden /> Quick log
        </Button>
        {navList}
        <ProfileSwitcher />
      </aside>

      <div className="min-w-0">
        {/* Mobile header */}
        <header className="pt-safe sticky top-0 z-20 flex items-center justify-between border-b border-line bg-bg/90 px-4 py-2 backdrop-blur lg:hidden">
          <Link href="/" className="flex items-center gap-2" aria-label="DANG IT. home">
            <Symbol size={28} />
            <Wordmark className="text-lg" />
          </Link>
          <button type="button" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)} className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-2">
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {(minimum || store.mode === "local") && (
          <div className="no-print space-y-0">
            {minimum && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-sleep/10 px-4 py-2 text-sm lg:px-8">
                <span>
                  <strong>Minimum Day is on.</strong> Only the essentials today — and that's enough.
                </span>
                <Link href="/conquer#minimum" className="font-semibold underline">
                  Manage
                </Link>
              </div>
            )}
          </div>
        )}

        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          {children}
        </main>
        <footer className="no-print mx-auto max-w-6xl px-4 pb-28 text-xs text-subtle sm:px-6 lg:px-8 lg:pb-8">
          <p>
            <Lock className="mr-1 inline h-3 w-3" aria-hidden />
            Local device mode: your data is stored in this browser on this device only. It is not encrypted by DANG IT. and is not a secure multi-user deployment. DANG IT. supports wellbeing and organisation; it doesn't diagnose or replace healthcare professionals.{" "}
            <Link href="/privacy" className="underline">Privacy centre</Link> · <Link href="/status" className="underline">Capabilities</Link>
          </p>
        </footer>
      </div>

      {/* Mobile bottom navigation */}
      <nav aria-label="Primary" className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-1.5">
          {primaryMobile.slice(0, 2).map((n) => (
            <MobileTab key={n.href} href={n.href} label={n.short ?? n.label} Icon={n.icon} active={n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)} />
          ))}
          <li className="flex justify-center">
            <button type="button" onClick={() => setQuick(true)} aria-label="Quick log" className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-brand-fg shadow-lg">
              <Plus className="h-6 w-6" />
            </button>
          </li>
          {primaryMobile.slice(2).map((n) => (
            <MobileTab key={n.href} href={n.href} label={n.short ?? n.label} Icon={n.icon} active={pathname.startsWith(n.href)} />
          ))}
          <li>
            <button type="button" onClick={() => setMenu(true)} className="flex min-h-12 w-full flex-col items-center justify-center gap-0.5 text-[11px] text-muted">
              <Menu className="h-5 w-5" aria-hidden />
              More
            </button>
          </li>
        </ul>
      </nav>

      {/* Mobile full menu */}
      {menu && (
        <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-40 overflow-y-auto bg-bg px-4 pb-24 pt-4 lg:hidden">
          <div className="mb-4 flex items-center justify-between">
            <Wordmark className="text-xl" />
            <button type="button" aria-label="Close menu" onClick={() => setMenu(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-2">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mb-4">{searchBox}</div>
          {navList}
          <div className="mt-6">
            <ProfileSwitcher />
          </div>
        </div>
      )}

      {store.profile && <QuickLog open={quick} onClose={() => setQuick(false)} />}
      <Toaster />
    </div>
  );
}

function MobileTab({ href, label, Icon, active }: { href: string; label: string; Icon: typeof Menu; active: boolean }) {
  return (
    <li>
      <Link href={href} aria-current={active ? "page" : undefined} className={cx("flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px]", active ? "font-semibold text-fg" : "text-muted")}>
        <Icon className={cx("h-5 w-5", active && "text-brand")} aria-hidden />
        {label}
      </Link>
    </li>
  );
}

function ProfileSwitcher() {
  const { deviceProfiles, profileId, switchProfile, profile } = useStore();
  const me = deviceProfiles.find((p) => p.id === profileId);
  return (
    <div className="mt-auto rounded-2xl border border-line p-3 text-sm">
      <p className="truncate font-semibold">{profile?.preferredName || me?.label || "Me"}</p>
      <p className="text-xs text-muted">{me?.demo ? "Demonstration profile (synthetic data)" : "Local profile on this device"}</p>
      <Button size="sm" variant="ghost" className="mt-2 -ml-2" onClick={() => switchProfile(null)}>
        <Lock className="h-3.5 w-3.5" aria-hidden /> Lock & switch profile
      </Button>
    </div>
  );
}
