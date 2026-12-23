"use client";

// Hook React untuk membaca penyimpanan lokal secara aman saat SSR/hydration
// (useSyncExternalStore) tanpa setState di dalam effect.

import { useMemo, useSyncExternalStore } from "react";
import {
  getConsentSnapshot,
  getScanRawSnapshot,
  parseStoredScan,
  subscribeStorage,
  type StoredScan,
} from "./scan-storage";

/** undefined = belum terhidrasi di klien; null = tidak ada hasil scan. */
export function useStoredScan(): StoredScan | null | undefined {
  const raw = useSyncExternalStore<string | null | undefined>(
    subscribeStorage,
    getScanRawSnapshot,
    () => undefined,
  );
  return useMemo(() => {
    if (raw === undefined) return undefined;
    if (raw === null) return null;
    return parseStoredScan(raw);
  }, [raw]);
}

/** undefined = belum terhidrasi di klien; true/false = status persetujuan lokal. */
export function useLocalConsent(): boolean | undefined {
  const snapshot = useSyncExternalStore<"granted" | "denied" | undefined>(
    subscribeStorage,
    getConsentSnapshot,
    () => undefined,
  );
  if (snapshot === undefined) return undefined;
  return snapshot === "granted";
}
