/**
 * Local-first storage (IndexedDB).
 *
 * Each device profile gets its OWN IndexedDB database (`dangit-p-<id>`), so
 * records from different local profiles never share an object store.
 * This is device-level separation for a shared browser, NOT authenticated
 * multi-user security: anyone with access to the unlocked browser profile can
 * read IndexedDB. Use cloud mode (Supabase + RLS) for real accounts.
 */
import { openDB, type IDBPDatabase } from "idb";
import { COLLECTIONS, COLLECTION_NAMES, type CollectionMap, type CollectionName } from "./collections";

const REGISTRY_DB = "dangit-registry";
const SCHEMA_VERSION = 3;

export interface DeviceProfile {
  id: string;
  label: string;
  createdAt: string;
  lastOpenedAt?: string;
  demo?: boolean;
}

let registryP: Promise<IDBPDatabase> | null = null;
function registry() {
  registryP ??= openDB(REGISTRY_DB, 1, {
    upgrade(db) {
      db.createObjectStore("profiles", { keyPath: "id" });
      db.createObjectStore("meta");
    },
  });
  return registryP;
}

export async function listDeviceProfiles(): Promise<DeviceProfile[]> {
  const db = await registry();
  return (await db.getAll("profiles")) as DeviceProfile[];
}

export async function saveDeviceProfile(p: DeviceProfile): Promise<void> {
  const db = await registry();
  await db.put("profiles", p);
}

export async function getActiveProfileId(): Promise<string | undefined> {
  const db = await registry();
  return (await db.get("meta", "active")) as string | undefined;
}

export async function setActiveProfileId(id: string | null): Promise<void> {
  const db = await registry();
  if (id) await db.put("meta", id, "active");
  else await db.delete("meta", "active");
}

export function dbNameFor(profileId: string) {
  if (!/^[a-z0-9_-]{6,64}$/i.test(profileId)) throw new Error("Invalid profile id");
  return `dangit-p-${profileId}`;
}

export async function openProfileDb(profileId: string): Promise<IDBPDatabase> {
  return openDB(dbNameFor(profileId), SCHEMA_VERSION, {
    upgrade(db) {
      for (const c of COLLECTIONS) {
        if (!db.objectStoreNames.contains(c.name)) {
          const store = db.createObjectStore(c.name, { keyPath: "id" });
          if (c.indexBy) store.createIndex("byDate", c.indexBy);
        }
      }
      if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
      if (!db.objectStoreNames.contains("drafts")) db.createObjectStore("drafts");
    },
  });
}

/** Permanently delete a device profile and all its data. */
export async function deleteDeviceProfile(profileId: string): Promise<void> {
  const reg = await registry();
  await reg.delete("profiles", profileId);
  const active = await getActiveProfileId();
  if (active === profileId) await setActiveProfileId(null);
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(dbNameFor(profileId));
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

export class LocalRepository {
  readonly mode = "local" as const;
  constructor(private db: IDBPDatabase, public readonly profileId: string) {}

  async all<K extends CollectionName>(name: K): Promise<CollectionMap[K][]> {
    return (await this.db.getAll(name)) as CollectionMap[K][];
  }

  async get<K extends CollectionName>(name: K, id: string): Promise<CollectionMap[K] | undefined> {
    return (await this.db.get(name, id)) as CollectionMap[K] | undefined;
  }

  async put<K extends CollectionName>(name: K, rec: CollectionMap[K]): Promise<CollectionMap[K]> {
    await this.db.put(name, rec);
    return rec;
  }

  async putMany<K extends CollectionName>(name: K, recs: CollectionMap[K][]): Promise<void> {
    const tx = this.db.transaction(name, "readwrite");
    await Promise.all([...recs.map((r) => tx.store.put(r)), tx.done]);
  }

  async remove(name: CollectionName, id: string): Promise<void> {
    await this.db.delete(name, id);
  }

  async clear(name: CollectionName): Promise<void> {
    await this.db.clear(name);
  }

  async putBlob(key: string, blob: Blob): Promise<void> {
    await this.db.put("blobs", blob, key);
  }
  async getBlob(key: string): Promise<Blob | undefined> {
    return (await this.db.get("blobs", key)) as Blob | undefined;
  }
  async removeBlob(key: string): Promise<void> {
    await this.db.delete("blobs", key);
  }
  async blobKeys(): Promise<string[]> {
    return (await this.db.getAllKeys("blobs")) as string[];
  }

  async putDraft(key: string, value: unknown): Promise<void> {
    await this.db.put("drafts", value, key);
  }
  async getDraft<T>(key: string): Promise<T | undefined> {
    return (await this.db.get("drafts", key)) as T | undefined;
  }
  async removeDraft(key: string): Promise<void> {
    await this.db.delete("drafts", key);
  }

  async dumpAll(): Promise<Partial<Record<CollectionName, unknown[]>>> {
    const out: Partial<Record<CollectionName, unknown[]>> = {};
    for (const n of COLLECTION_NAMES) out[n] = await this.db.getAll(n);
    return out;
  }

  close() {
    this.db.close();
  }
}
