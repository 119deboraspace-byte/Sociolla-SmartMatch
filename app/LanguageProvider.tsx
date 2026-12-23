"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  LANGUAGE_EVENT,
  LANGUAGE_STORAGE_KEY,
  translateIndonesian,
  type Language,
} from "@/lib/i18n";

function subscribeLanguage(callback: () => void): () => void {
  window.addEventListener(LANGUAGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(LANGUAGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getLanguageSnapshot(): Language {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY) === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

function getServerLanguageSnapshot(): Language {
  return "id";
}

/** Bahasa aktif ("id" default, "en" bila dipilih). Aman untuk SSR/hydration. */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribeLanguage, getLanguageSnapshot, getServerLanguageSnapshot);
}

/** Simpan pilihan bahasa & beri tahu seluruh halaman. */
export function setLanguage(next: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
  } catch {
    // abaikan
  }
  document.documentElement.lang = next;
  window.dispatchEvent(new Event(LANGUAGE_EVENT));
}

// ---------------------------------------------------------------------------
// Penerjemah DOM: teks asli (Indonesia) disimpan, diganti saat "en", dipulihkan saat "id".
// ---------------------------------------------------------------------------

const ATTRS = ["placeholder", "aria-label", "title", "alt"] as const;
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "TEXTAREA"]);

const textOriginals = new WeakMap<Text, string>();
const textApplied = new WeakMap<Text, string>();
const attrOriginals = new WeakMap<Element, Map<string, { original: string; applied: string }>>();

function isSkipped(element: Element | null): boolean {
  if (!element) return false;
  if (SKIP_TAGS.has(element.tagName)) return true;
  return element.closest("[data-no-translate]") !== null;
}

function processTextNode(node: Text, lang: Language): void {
  if (isSkipped(node.parentElement)) return;
  const current = node.nodeValue ?? "";
  if (lang === "en") {
    let original: string;
    if (textOriginals.has(node) && textApplied.get(node) === current) {
      original = textOriginals.get(node)!;
    } else {
      original = current;
      textOriginals.set(node, original);
    }
    const translated = translateIndonesian(original);
    textApplied.set(node, translated);
    if (translated !== current) node.nodeValue = translated;
  } else {
    const original = textOriginals.get(node);
    if (original !== undefined && textApplied.get(node) === current && current !== original) {
      node.nodeValue = original;
    }
  }
}

function processAttributes(element: Element, lang: Language): void {
  if (isSkipped(element)) return;
  let map = attrOriginals.get(element);
  for (const attr of ATTRS) {
    const current = element.getAttribute(attr);
    if (current === null) continue;
    if (lang === "en") {
      if (!map) {
        map = new Map();
        attrOriginals.set(element, map);
      }
      let entry = map.get(attr);
      if (!entry || entry.applied !== current) {
        entry = { original: current, applied: current };
        map.set(attr, entry);
      }
      const translated = translateIndonesian(entry.original);
      entry.applied = translated;
      if (translated !== current) element.setAttribute(attr, translated);
    } else if (map) {
      const entry = map.get(attr);
      if (entry && entry.applied === current && current !== entry.original) {
        element.setAttribute(attr, entry.original);
      }
    }
  }
}

function applyLanguageToDom(lang: Language): void {
  if (typeof document === "undefined" || !document.body) return;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    processTextNode(node as Text, lang);
    node = walker.nextNode();
  }
  const elements = document.body.querySelectorAll("*");
  for (const element of elements) processAttributes(element, lang);
  document.documentElement.lang = lang;
}

/**
 * Dipasang sekali di root layout. Saat bahasa "en" aktif, MutationObserver
 * menerjemahkan konten baru (navigasi client / render dinamis) secara otomatis.
 */
export function LanguageProvider() {
  const lang = useLanguage();

  useEffect(() => {
    applyLanguageToDom(lang);
    if (lang !== "en") return;

    let scheduled = false;
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        applyLanguageToDom("en");
      });
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });
    return () => observer.disconnect();
  }, [lang]);

  return null;
}
