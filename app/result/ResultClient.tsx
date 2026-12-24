"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { labToHex } from "@/lib/color";
import { FACE_CONFIG } from "@/lib/config";
import {
  FACE_SHAPE_LABELS,
  FACE_SHAPES,
  SKINTONE_LABELS,
  SKINTONES,
  UNDERTONE_LABELS,
  UNDERTONES,
  type FaceShape,
  type Skintone,
  type Undertone,
} from "@/lib/constants";
import { formatPercent } from "@/lib/format";
import { submitCorrection } from "@/lib/scan-api";
import { grantLocalScanConsent, SOURCE_LABELS, updateStoredScan, type StoredScan } from "@/lib/scan-storage";
import { useStoredScan } from "@/lib/use-scan-storage";

type CorrectionField = "face_shape" | "undertone" | "skintone";

const FIELD_OPTIONS: Record<CorrectionField, readonly { value: string; label: string }[]> = {
  face_shape: FACE_SHAPES.map((value) => ({ value, label: FACE_SHAPE_LABELS[value] })),
  undertone: UNDERTONES.map((value) => ({ value, label: UNDERTONE_LABELS[value] })),
  skintone: SKINTONES.map((value) => ({ value, label: SKINTONE_LABELS[value] })),
};

const FIELD_LABELS: Record<CorrectionField, string> = {
  face_shape: "Bentuk wajah",
  undertone: "Undertone",
  skintone: "Skintone",
};

const FIELD_COLUMNS: Record<CorrectionField, "faceShape" | "undertone" | "skintone"> = {
  face_shape: "faceShape",
  undertone: "undertone",
  skintone: "skintone",
};

/** Ukuran & bentuk tombol aksi "Langkah berikutnya" dibuat identik untuk keduanya (lebar penuh kolom yang sama). */
const NEXT_STEP_ACTION_CLASS =
  "inline-flex h-11 w-full items-center justify-center whitespace-nowrap rounded-full px-5 text-sm font-semibold leading-none transition";

function currentValue(scan: StoredScan, field: CorrectionField): string {
  return scan[FIELD_COLUMNS[field]];
}

function valueLabel(field: CorrectionField, value: string): string {
  if (field === "face_shape") return FACE_SHAPE_LABELS[value as FaceShape] ?? value;
  if (field === "undertone") return UNDERTONE_LABELS[value as Undertone] ?? value;
  return SKINTONE_LABELS[value as Skintone] ?? value;
}

function ProfileCard({
  title,
  value,
  confidence,
  note,
  corrected,
  accent,
}: {
  title: string;
  value: string;
  confidence: number | null;
  note: string;
  corrected: boolean;
  accent?: boolean;
}) {
  return (
    <article
      className={`rounded-2xl border p-4 sm:p-5 ${accent ? "border-accent bg-accent-soft/30" : "border-border bg-background"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</p>
        {corrected ? (
          <span className="rounded-full bg-foreground px-2 py-0.5 text-[11px] font-semibold text-background">
            Dikoreksi
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-sm text-muted">
        {confidence !== null ? `Confidence komponen ${formatPercent(confidence, 1)}` : "Tanpa confidence (manual)"}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-muted">{note}</p>
    </article>
  );
}

export function ResultClient() {
  const router = useRouter();
  const scan = useStoredScan();
  const [showForm, setShowForm] = useState(false);
  const [field, setField] = useState<CorrectionField>("undertone");
  const [newValue, setNewValue] = useState<string>("warm");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (scan === undefined) {
    return <p className="text-sm text-muted">Memuat hasil scan…</p>;
  }

  if (scan === null) {
    return (
      <div role="status" className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Belum ada hasil scan di perangkat ini</h2>
        <p className="mt-1 text-sm text-muted">
          Mulai dengan scan wajah (atau input manual). Hasil scan hanya disimpan di sesi tab browser ini, tanpa foto.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/#persetujuan"
            className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Mulai Scan
          </Link>
          <Link
            href="/bundle"
            className="inline-flex items-center rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-foreground/40"
          >
            Ke Bundle
          </Link>
        </div>
      </div>
    );
  }

  const threshold = FACE_CONFIG.confidence.threshold;
  const lowConfidence = scan.confidence !== null && scan.confidence < threshold;
  const corrected = new Set(scan.correctedFields);
  const nextFieldValue = (() => {
    const current = currentValue(scan, field);
    const options = FIELD_OPTIONS[field].filter((option) => option.value !== current);
    return options.some((option) => option.value === newValue) ? newValue : (options[0]?.value ?? "");
  })();

  function confirmAndContinue() {
    grantLocalScanConsent();
    updateStoredScan({ confirmed: true });
  }

  const activeScan = scan;

  function openCorrectionForm() {
    setFormError(null);
    setFormSuccess(null);
    setShowForm(true);
    const options = FIELD_OPTIONS[field].filter((option) => option.value !== currentValue(activeScan, field));
    setNewValue(options[0]?.value ?? "");
  }

  function changeField(next: CorrectionField) {
    setField(next);
    const options = FIELD_OPTIONS[next].filter((option) => option.value !== currentValue(activeScan, next));
    setNewValue(options[0]?.value ?? "");
    setFormError(null);
    setFormSuccess(null);
  }

  async function handleCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scan || saving) return;
    setFormError(null);
    setFormSuccess(null);
    const trimmedReason = reason.trim();
    if (trimmedReason.length < FACE_CONFIG.correction.minReasonLength) {
      setFormError(`Alasan koreksi minimal ${FACE_CONFIG.correction.minReasonLength} karakter.`);
      return;
    }
    if (nextFieldValue === "" || nextFieldValue === currentValue(scan, field)) {
      setFormError("Pilih nilai baru yang berbeda dari nilai sekarang.");
      return;
    }
    setSaving(true);
    try {
      let next: StoredScan;
      if (scan.scanId) {
        const response = await submitCorrection(scan.scanId, {
          field,
          newValue: nextFieldValue,
          reason: trimmedReason,
        });
        const column = FIELD_COLUMNS[field];
        next = {
          ...scan,
          [column]: nextFieldValue,
          needsReview: response.needsReview,
          reviewStatus: response.reviewStatus,
          correctedFields: scan.correctedFields.includes(field)
            ? scan.correctedFields
            : [...scan.correctedFields, field],
          confirmed: true,
        };
        setFormSuccess("Koreksi tersimpan. Kasus masuk antrean tinjauan admin (tanpa foto).");
      } else {
        const column = FIELD_COLUMNS[field];
        next = {
          ...scan,
          [column]: nextFieldValue,
          correctedFields: scan.correctedFields.includes(field)
            ? scan.correctedFields
            : [...scan.correctedFields, field],
        };
        setFormSuccess("Profil manual diperbarui (disimpan lokal di perangkat ini).");
      }
      updateStoredScan(next);
      setReason("");
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan koreksi. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  const skinHex = scan.skinLab ? labToHex(scan.skinLab) : null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-border bg-surface px-2.5 py-1 font-medium text-muted">
          Sumber: {SOURCE_LABELS[scan.source]}
        </span>
        {scan.manual ? (
          <span className="rounded-full border border-border bg-surface px-2.5 py-1 font-medium text-muted">
            Tanpa analisis gambar
          </span>
        ) : null}
        {scan.needsReview ? (
          <span className="rounded-full bg-accent-soft px-2.5 py-1 font-semibold text-accent">
            {scan.reviewStatus === "LABELED" ? "Sudah ditinjau admin" : "Masuk antrean tinjauan admin"}
          </span>
        ) : null}
        {scan.elapsedMs !== null ? (
          <span className="rounded-full border border-border bg-surface px-2.5 py-1 font-medium text-muted">
            Waktu analisis: {scan.elapsedMs} ms
          </span>
        ) : null}
      </div>

      <section className="mt-4 rounded-2xl border border-border p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Hasil analisis</p>
            <h2 className="mt-1 text-xl font-semibold sm:text-2xl">Profil wajah Anda</h2>
            <p className="mt-1 text-sm text-muted">
              Undertone adalah estimasi classifier k-NN pada CIELAB, bukan diagnosis pasti.
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs uppercase tracking-wide text-muted">Confidence keseluruhan</p>
            <p
              className={`text-3xl font-semibold ${lowConfidence ? "text-accent" : ""}`}
              aria-label="Confidence keseluruhan"
            >
              {scan.confidence !== null ? formatPercent(scan.confidence, 1) : "—"}
            </p>
            <p className="text-xs text-muted">Ambang peringatan: confidence &lt; {formatPercent(threshold, 0)}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <ProfileCard
            title="Bentuk wajah"
            value={FACE_SHAPE_LABELS[scan.faceShape]}
            confidence={scan.faceShapeConfidence}
            note="Aturan rasio geometris landmark: tinggi/lebar, rahang/pipi, dahi/pipi."
            corrected={corrected.has("face_shape")}
          />
          <ProfileCard
            title="Undertone (estimasi k-NN)"
            value={UNDERTONE_LABELS[scan.undertone]}
            confidence={scan.undertoneConfidence}
            note="Classifier k-NN (k = 7) atas median warna CIELAB area pipi dan dahi; data latih dummy."
            corrected={corrected.has("undertone")}
            accent
          />
          <ProfileCard
            title="Skintone"
            value={SKINTONE_LABELS[scan.skintone]}
            confidence={scan.skintoneConfidence}
            note="Klasifikasi dari median L* (CIELAB) area pipi dan dahi."
            corrected={corrected.has("skintone")}
          />
        </div>

        {skinHex || scan.quality ? (
          <dl className="mt-4 grid gap-2 rounded-xl border border-border bg-surface p-3 text-xs text-muted sm:grid-cols-4">
            {skinHex ? (
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 rounded-full border border-border"
                  style={{ backgroundColor: skinHex }}
                />
                <span>
                  Median warna kulit: <span className="font-medium text-foreground">{skinHex}</span>
                </span>
              </div>
            ) : null}
            {scan.quality ? (
              <>
                <div>Kecerahan: {formatPercent(scan.quality.brightness, 0)}</div>
                <div>Color cast: {scan.quality.colorCast.toFixed(3)}</div>
                <div>Varians blur: {Math.round(scan.quality.blurVariance)}</div>
              </>
            ) : null}
          </dl>
        ) : null}
      </section>

      <section className="mt-5 rounded-2xl border border-border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Koreksi manual</h2>
            <p className="mt-1 text-sm text-muted">
              Merasa hasil kurang tepat? Koreksi wajib menyertakan alasan. Koreksi pada scan masuk antrean review
              admin (tanpa foto).
            </p>
          </div>
          {!showForm ? (
            <button
              type="button"
              onClick={openCorrectionForm}
              className="inline-flex h-9 items-center rounded-full border border-border px-4 text-sm font-semibold hover:border-foreground/40"
            >
              Koreksi Hasil
            </button>
          ) : null}
        </div>

        {formSuccess ? (
          <p role="status" className="mt-3 rounded-xl border border-border bg-surface p-3 text-sm">
            {formSuccess}
          </p>
        ) : null}

        {showForm ? (
          <form onSubmit={(event) => void handleCorrection(event)} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Bagian yang dikoreksi</span>
              <select
                value={field}
                onChange={(event) => changeField(event.target.value as CorrectionField)}
                className="h-10 rounded-xl border border-border bg-background px-3"
              >
                {(Object.keys(FIELD_LABELS) as CorrectionField[]).map((key) => (
                  <option key={key} value={key}>
                    {FIELD_LABELS[key]} (sekarang: {valueLabel(key, currentValue(scan, key))})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Nilai yang benar</span>
              <select
                value={nextFieldValue}
                onChange={(event) => setNewValue(event.target.value)}
                className="h-10 rounded-xl border border-border bg-background px-3"
              >
                {FIELD_OPTIONS[field]
                  .filter((option) => option.value !== currentValue(scan, field))
                  .map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="font-medium">
                Alasan koreksi (wajib, minimal {FACE_CONFIG.correction.minReasonLength} karakter)
              </span>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                maxLength={FACE_CONFIG.correction.maxReasonLength}
                placeholder="Contoh: di depan cermin undertone saya terlihat lebih hangat."
                className="rounded-xl border border-border bg-background p-3"
              />
            </label>
            {formError ? (
              <p role="alert" className="text-sm text-accent sm:col-span-2">
                {formError}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
              >
                {saving ? "Menyimpan…" : "Simpan Koreksi"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setFormError(null);
                }}
                className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-semibold hover:border-foreground/40"
              >
                Batal
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {scan.confirmed || !scan.needsReview ? (
        <section className="mt-5 flex flex-col gap-3 rounded-2xl border border-border p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Langkah berikutnya</h2>
            <p className="mt-1 text-sm text-muted">
              Tulis gaya makeup yang kamu inginkan (open type), tentukan budget atau kosongkan untuk unlimited, lalu
              lihat rekomendasi produk makeup yang cocok dengan hasil analisis wajah.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-56 sm:shrink-0">
            <button
              type="button"
              onClick={() => router.push("/style")}
              className={`${NEXT_STEP_ACTION_CLASS} bg-accent text-accent-foreground hover:bg-accent-hover`}
            >
              Atur Gaya &amp; Budget
            </button>
            <Link
              href="/scan?mode=preset"
              className={`${NEXT_STEP_ACTION_CLASS} border border-border bg-background hover:border-foreground/40`}
            >
              Scan Ulang
            </Link>
          </div>
        </section>
      ) : (
        <section role="alert" className="mt-5 rounded-2xl border border-accent/40 bg-accent-soft/40 p-5">
          <h2 className="font-semibold text-accent">Perlu konfirmasi Anda</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {scan.lightFlag && scan.lightNote ? <li>• Cahaya buruk: {scan.lightNote}</li> : null}
            {lowConfidence && scan.confidence !== null ? (
              <li>
                • Confidence {formatPercent(scan.confidence, 1)} di bawah ambang {formatPercent(threshold, 0)}. Hasil
                adalah estimasi dan mungkin kurang akurat.
              </li>
            ) : null}
            <li>
              • Kasus ini sudah dimasukkan ke antrean tinjauan admin (hanya hasil deteksi &amp; sampel warna, tanpa
              foto). Anda juga dapat mengoreksi hasil di bawah dengan alasan wajib.
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={confirmAndContinue}
              className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Saya Mengerti, Lanjutkan
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(true);
                setFormError(null);
                setFormSuccess(null);
              }}
              className="inline-flex h-10 items-center rounded-full border border-border bg-background px-5 text-sm font-semibold hover:border-foreground/40"
            >
              Koreksi Hasil Dulu
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
