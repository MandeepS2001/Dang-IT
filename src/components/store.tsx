"use client";
/**
 * Application store. Holds ONLY the active profile's data in memory and
 * clears it completely when switching profiles or signing out, so nothing
 * from one person is left behind for the next on a shared device.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { COLLECTION_NAMES, type CollectionMap, type CollectionName } from "@/data/collections";
import { newProfile, newSettings } from "@/data/defaults";
import {
  LocalRepository,
  deleteDeviceProfile,
  getActiveProfileId,
  listDeviceProfiles,
  openProfileDb,
  saveDeviceProfile,
  setActiveProfileId,
  type DeviceProfile,
} from "@/data/local-db";
import type { Repository } from "@/data/repository";
import { localDateKey, localTimeHM, localWeekday } from "@/domain/time";
import type { Profile, Settings } from "@/domain/types";
import { makeBundle, type Bundle } from "@/data/bundle";
import { loadDemoData } from "@/data/demo";

export type Data = { [K in CollectionName]: CollectionMap[K][] };

const emptyData = (): Data => Object.fromEntries(COLLECTION_NAMES.map((n) => [n, []])) as unknown as Data;

type Status = "loading" | "unsupported" | "no_profile" | "ready";

export type NewRecord<K extends CollectionName> = Omit<CollectionMap[K], "id" | "createdAt" | "updatedAt"> & { id?: string };

interface StoreValue {
  status: Status;
  mode: "local" | "cloud";
  deviceProfiles: DeviceProfile[];
  profileId?: string;
  profile?: Profile;
  settings?: Settings;
  data: Data;
  today: string;
  nowHM: string;
  weekday: number;
  create<K extends CollectionName>(name: K, rec: NewRecord<K>): Promise<CollectionMap[K]>;
  update<K extends CollectionName>(name: K, rec: CollectionMap[K]): Promise<CollectionMap[K]>;
  remove(name: CollectionName, id: string): Promise<void>;
  saveProfile(p: Profile): Promise<void>;
  saveSettings(s: Settings): Promise<void>;
  createDeviceProfile(label: string, opts?: { demo?: boolean }): Promise<string>;
  switchProfile(id: string | null): Promise<void>;
  deleteProfile(id: string): Promise<void>;
  audit(action: string, detail?: string): Promise<void>;
  importBundle(bundle: Bundle, collections: CollectionName[], mode: "skip_existing" | "overwrite"): Promise<number>;
  exportBundle(kind: Bundle["kind"], collections?: CollectionName[], includePhotos?: boolean): Promise<Bundle>;
  repo?: Repository;
}

const StoreCtx = createContext<StoreValue | null>(null);

export function uid(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 24);
}

function blobToBase64(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] ?? "");
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [deviceProfiles, setDeviceProfiles] = useState<DeviceProfile[]>([]);
  const [profileId, setProfileId] = useState<string>();
  const [data, setData] = useState<Data>(emptyData);
  const repoRef = useRef<Repository | undefined>(undefined);
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const profile = data.profile[0];
  const settings = data.settings[0];
  const tz = profile?.timeZone || "UTC";
  const today = localDateKey(clock, tz);
  const nowHM = localTimeHM(clock, tz);
  const weekday = localWeekday(clock, tz);

  const open = useCallback(async (id: string) => {
    setStatus("loading");
    repoRef.current?.close();
    repoRef.current = undefined;
    setData(emptyData());
    const db = await openProfileDb(id);
    const repo: Repository = new LocalRepository(db, id);
    repoRef.current = repo;
    const next = emptyData() as Record<string, unknown[]>;
    for (const n of COLLECTION_NAMES) next[n] = await repo.all(n);
    setData(next as unknown as Data);
    setProfileId(id);
    await setActiveProfileId(id);
    const list = await listDeviceProfiles();
    const me = list.find((p) => p.id === id);
    if (me) await saveDeviceProfile({ ...me, lastOpenedAt: new Date().toISOString() });
    setDeviceProfiles(await listDeviceProfiles());
    setStatus("ready");
  }, []);

  useEffect(() => {
    (async () => {
      if (typeof indexedDB === "undefined") {
        setStatus("unsupported");
        return;
      }
      try {
        const list = await listDeviceProfiles();
        setDeviceProfiles(list);
        const active = await getActiveProfileId();
        if (active && list.some((p) => p.id === active)) await open(active);
        else setStatus("no_profile");
      } catch {
        setStatus("unsupported");
      }
    })();
  }, [open]);

  const write = useCallback(async <K extends CollectionName>(name: K, rec: CollectionMap[K]) => {
    const repo = repoRef.current;
    if (!repo) throw new Error("No profile open");
    await repo.put(name, rec);
    setData((d) => {
      const list = d[name] as CollectionMap[K][];
      const idx = list.findIndex((r) => r.id === rec.id);
      const nextList = idx >= 0 ? list.map((r, i) => (i === idx ? rec : r)) : [...list, rec];
      return { ...d, [name]: nextList };
    });
    return rec;
  }, []);

  const create = useCallback(
    async <K extends CollectionName>(name: K, rec: NewRecord<K>) => {
      const now = new Date().toISOString();
      const full = { ...rec, id: rec.id ?? uid(), createdAt: now, updatedAt: now } as unknown as CollectionMap[K];
      return write(name, full);
    },
    [write],
  );

  const update = useCallback(
    async <K extends CollectionName>(name: K, rec: CollectionMap[K]) => write(name, { ...rec, updatedAt: new Date().toISOString() }),
    [write],
  );

  const remove = useCallback(async (name: CollectionName, id: string) => {
    const repo = repoRef.current;
    if (!repo) return;
    await repo.remove(name, id);
    if (name === "photos") await repo.removeBlob(id);
    setData((d) => ({ ...d, [name]: (d[name] as { id: string }[]).filter((r) => r.id !== id) }));
  }, []);

  const audit = useCallback(async (action: string, detail?: string) => {
    if (!repoRef.current) return;
    const now = new Date().toISOString();
    await write("audit", { id: uid(), createdAt: now, updatedAt: now, at: now, action, detail });
  }, [write]);

  const createDeviceProfile = useCallback(
    async (label: string, opts?: { demo?: boolean }) => {
      const id = uid();
      const now = new Date().toISOString();
      await saveDeviceProfile({ id, label: label.slice(0, 40) || "Me", createdAt: now, demo: opts?.demo });
      const db = await openProfileDb(id);
      const repo = new LocalRepository(db, id);
      const profile = newProfile("profile", now, opts?.demo ? "" : label);
      const settings = newSettings("settings", now);
      await repo.put("profile", profile);
      await repo.put("settings", settings);
      if (opts?.demo) {
        const tmpCreate = async <K extends CollectionName>(name: K, rec: NewRecord<K>) => {
          const t = new Date().toISOString();
          return repo.put(name, { ...rec, id: uid(), createdAt: t, updatedAt: t } as unknown as CollectionMap[K]);
        };
        await loadDemoData({
          create: tmpCreate,
          saveProfile: async (p) => void (await repo.put("profile", p)),
          saveSettings: async (s) => void (await repo.put("settings", s)),
          profile,
          settings,
          today: localDateKey(new Date(), profile.timeZone),
        });
      }
      repo.close();
      await open(id);
      return id;
    },
    [open],
  );

  const switchProfile = useCallback(
    async (id: string | null) => {
      setStatus("loading");
      repoRef.current?.close();
      repoRef.current = undefined;
      setData(emptyData());
      setProfileId(undefined);
      if (id) await open(id);
      else {
        await setActiveProfileId(null);
        setDeviceProfiles(await listDeviceProfiles());
        setStatus("no_profile");
      }
    },
    [open],
  );

  const deleteProfile = useCallback(async (id: string) => {
    if (id === profileId) {
      setStatus("loading");
      repoRef.current?.close();
      repoRef.current = undefined;
      setData(emptyData());
      setProfileId(undefined);
      setStatus("no_profile");
    }
    await deleteDeviceProfile(id);
    setDeviceProfiles(await listDeviceProfiles());
  }, [profileId]);

  const importBundle = useCallback(async (bundle: Bundle, collections: CollectionName[], mode: "skip_existing" | "overwrite") => {
    const repo = repoRef.current;
    if (!repo) return 0;
    let count = 0;
    for (const name of collections) {
      const incoming = (bundle.records[name] ?? []) as unknown as CollectionMap[typeof name][];
      const existing = new Set(((await repo.all(name)) as { id: string }[]).map((r) => r.id));
      const toWrite = incoming.filter((r) => mode === "overwrite" || !existing.has(r.id));
      if (toWrite.length) await repo.putMany(name, toWrite);
      count += toWrite.length;
    }
    if (bundle.blobs && collections.includes("photos")) {
      for (const [k, v] of Object.entries(bundle.blobs)) {
        const bin = Uint8Array.from(atob(v.base64), (c) => c.charCodeAt(0));
        await repo.putBlob(k, new Blob([bin], { type: v.mime }));
      }
    }
    const next = emptyData() as Record<string, unknown[]>;
    for (const n of COLLECTION_NAMES) next[n] = await repo.all(n);
    setData(next as unknown as Data);
    const now = new Date().toISOString();
    await repo.put("audit", { id: uid(), createdAt: now, updatedAt: now, at: now, action: "import", detail: `${count} records (${collections.join(", ")})` });
    return count;
  }, []);

  const exportBundle = useCallback(async (kind: Bundle["kind"], collections?: CollectionName[], includePhotos = false) => {
    const repo = repoRef.current;
    if (!repo) throw new Error("No profile open");
    const names = collections ?? COLLECTION_NAMES;
    const records: Bundle["records"] = {};
    for (const n of names) records[n] = (await repo.all(n)) as unknown as Record<string, unknown>[];
    let blobs: Bundle["blobs"];
    if (includePhotos && names.includes("photos")) {
      blobs = {};
      for (const p of (records.photos ?? []) as { id: string }[]) {
        const b = await repo.getBlob(p.id);
        if (b) blobs[p.id] = { mime: b.type, base64: await blobToBase64(b) };
      }
    }
    return makeBundle(kind, records, blobs);
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      status,
      mode: "local",
      deviceProfiles,
      profileId,
      profile,
      settings,
      data,
      today,
      nowHM,
      weekday,
      create,
      update,
      remove,
      saveProfile: async (p) => void (await write("profile", { ...p, updatedAt: new Date().toISOString() })),
      saveSettings: async (s) => void (await write("settings", { ...s, updatedAt: new Date().toISOString() })),
      createDeviceProfile,
      switchProfile,
      deleteProfile,
      audit,
      importBundle,
      exportBundle,
      repo: repoRef.current,
    }),
    [status, deviceProfiles, profileId, profile, settings, data, today, nowHM, weekday, create, update, remove, write, createDeviceProfile, switchProfile, deleteProfile, audit, importBundle, exportBundle],
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreCtx);
  if (!v) throw new Error("useStore outside provider");
  return v;
}

/** Narrowed hook for screens that render only when a profile is open. */
export function useApp() {
  const s = useStore();
  if (!s.profile || !s.settings) throw new Error("No profile open");
  return s as StoreValue & { profile: Profile; settings: Settings };
}
