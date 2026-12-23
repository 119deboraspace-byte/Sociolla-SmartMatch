"use client";

import { useSyncExternalStore } from "react";

function subscribeNoop(): () => void {
  return () => undefined;
}

function getLocationSearch(): string {
  return window.location.search;
}

/** Query string saat ini secara aman untuk SSR/hydration (string kosong di server). */
export function useLocationSearch(): string {
  return useSyncExternalStore(subscribeNoop, getLocationSearch, () => "");
}
