/**
 * Repository interface implemented by the local (IndexedDB) and cloud
 * (Supabase + RLS) adapters. UI code only ever talks to this interface.
 */
import type { CollectionMap, CollectionName } from "./collections";

export interface Repository {
  readonly mode: "local" | "cloud";
  readonly profileId: string;
  all<K extends CollectionName>(name: K): Promise<CollectionMap[K][]>;
  put<K extends CollectionName>(name: K, rec: CollectionMap[K]): Promise<CollectionMap[K]>;
  putMany<K extends CollectionName>(name: K, recs: CollectionMap[K][]): Promise<void>;
  remove(name: CollectionName, id: string): Promise<void>;
  putBlob(key: string, blob: Blob): Promise<void>;
  getBlob(key: string): Promise<Blob | undefined>;
  removeBlob(key: string): Promise<void>;
  putDraft(key: string, value: unknown): Promise<void>;
  getDraft<T>(key: string): Promise<T | undefined>;
  removeDraft(key: string): Promise<void>;
  close(): void;
}
