"use client";

import { setLanguage, useLanguage } from "./LanguageProvider";

/** Tombol ganti bahasa ID / EN di header (sebelah tombol Daftar/Masuk). */
export function LanguageToggle() {
  const lang = useLanguage();

  return (
    <span
      data-no-translate
      role="group"
      aria-label="Pilih bahasa / Choose language"
      title="Ganti bahasa / Switch language"
      className="inline-flex items-center rounded-full border border-border bg-background p-0.5 text-[11px] font-bold shadow-sm"
    >
      <button
        type="button"
        onClick={() => setLanguage("id")}
        aria-pressed={lang === "id"}
        className={`rounded-full px-2 py-1 transition ${
          lang === "id" ? "bg-accent text-accent-foreground" : "text-muted hover:text-accent"
        }`}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setLanguage("en")}
        aria-pressed={lang === "en"}
        className={`rounded-full px-2 py-1 transition ${
          lang === "en" ? "bg-accent text-accent-foreground" : "text-muted hover:text-accent"
        }`}
      >
        EN
      </button>
    </span>
  );
}
