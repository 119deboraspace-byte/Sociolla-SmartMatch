"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { EVAL_CONFIG } from "@/lib/config";
import {
  SKINTONE_LABELS,
  UNDERTONES,
  UNDERTONE_LABELS,
  type Undertone,
} from "@/lib/constants";
import {
  evaluateByLight,
  evaluatePredictions,
  parseEvalCsv,
  type EvalResult,
  type LightBreakdownRow,
} from "@/lib/eval";
import { analyzeCanvas, fileToCanvas, loadUndertoneTraining } from "@/lib/face-client";
import { formatPercent } from "@/lib/format";

export type DefaultEvalData = {
  trainCount: number;
  testCount: number;
  allDummy: boolean;
  evaluation: EvalResult;
  byLight: LightBreakdownRow[];
};

type LocalRow = {
  id: string;
  actual: string;
  predicted: string;
  lightCondition: string;
  confidence: number;
};

type Prediction = {
  undertone: Undertone;
  undertoneConfidence: number;
  overallConfidence: number;
  lightFlag: boolean;
  lightNote: string | null;
  elapsedMs: number;
};

function labelText(label: string): string {
  return UNDERTONE_LABELS[label as Undertone] ?? SKINTONE_LABELS[label as keyof typeof SKINTONE_LABELS] ?? label;
}

function EvalTables({ result, byLight }: { result: EvalResult; byLight: LightBreakdownRow[] }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-background p-3">
          <p className="text-xs uppercase tracking-wide text-muted">Akurasi</p>
          <p className="mt-1 text-2xl font-semibold">{formatPercent(result.accuracy, 1)}</p>
          <p className="text-xs text-muted">
            {result.correct} benar dari {result.total} baris
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background p-3">
          <p className="text-xs uppercase tracking-wide text-muted">Macro F1</p>
          <p className="mt-1 text-2xl font-semibold">{formatPercent(result.macroF1, 1)}</p>
          <p className="text-xs text-muted">{result.labels.length} kelas</p>
        </div>
        <div className="rounded-xl border border-border bg-background p-3">
          <p className="text-xs uppercase tracking-wide text-muted">Kelas</p>
          <p className="mt-1 text-sm font-medium">{result.labels.map(labelText).join(", ") || "—"}</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h4 className="text-sm font-semibold">Precision, recall, F1 per kelas</h4>
          <div className="mt-2 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="bg-surface text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">Kelas</th>
                  <th className="px-3 py-2 text-right">Precision</th>
                  <th className="px-3 py-2 text-right">Recall</th>
                  <th className="px-3 py-2 text-right">F1</th>
                  <th className="px-3 py-2 text-right">Support</th>
                </tr>
              </thead>
              <tbody>
                {result.perClass.map((metric) => (
                  <tr key={metric.label} className="border-t border-border">
                    <td className="px-3 py-2 font-medium">{labelText(metric.label)}</td>
                    <td className="px-3 py-2 text-right">{formatPercent(metric.precision, 1)}</td>
                    <td className="px-3 py-2 text-right">{formatPercent(metric.recall, 1)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatPercent(metric.f1, 1)}</td>
                    <td className="px-3 py-2 text-right">{metric.support}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold">Confusion matrix (baris = aktual, kolom = prediksi)</h4>
          <div className="mt-2 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[320px] text-sm">
              <thead className="bg-surface text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2 text-left">Aktual \ Prediksi</th>
                  {result.labels.map((label) => (
                    <th key={label} className="px-3 py-2 text-right">
                      {labelText(label)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.labels.map((actual, rowIndex) => (
                  <tr key={actual} className="border-t border-border">
                    <th scope="row" className="px-3 py-2 text-left font-medium">
                      {labelText(actual)}
                    </th>
                    {result.labels.map((predicted, colIndex) => {
                      const value = result.matrix[rowIndex][colIndex];
                      const isDiag = rowIndex === colIndex;
                      return (
                        <td
                          key={predicted}
                          className={`px-3 py-2 text-right ${isDiag ? "bg-accent-soft/50 font-semibold" : value > 0 ? "font-medium" : "text-muted"}`}
                        >
                          {value}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div>
        <h4 className="text-sm font-semibold">Rincian per kondisi cahaya</h4>
        {byLight.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Tidak ada data kondisi cahaya.</p>
        ) : (
          <div className="mt-2 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-surface text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">Kondisi cahaya</th>
                  <th className="px-3 py-2 text-right">Jumlah</th>
                  <th className="px-3 py-2 text-right">Akurasi</th>
                  <th className="px-3 py-2 text-right">Macro F1</th>
                  <th className="px-3 py-2">F1 per kelas</th>
                </tr>
              </thead>
              <tbody>
                {byLight.map((row) => (
                  <tr key={row.condition} className="border-t border-border align-top">
                    <td className="px-3 py-2 font-medium">{row.condition}</td>
                    <td className="px-3 py-2 text-right">{row.total}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatPercent(row.accuracy, 1)}</td>
                    <td className="px-3 py-2 text-right">{formatPercent(row.macroF1, 1)}</td>
                    <td className="px-3 py-2 text-xs text-muted">
                      {row.perClass.map((metric) => `${labelText(metric.label)} ${formatPercent(metric.f1, 0)}`).join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function EvalClient({ initial }: { initial: DefaultEvalData }) {
  // ---- Upload CSV evaluasi (diproses di browser, tidak dikirim ke server) ----
  const [uploaded, setUploaded] = useState<{ filename: string; result: EvalResult; byLight: LightBreakdownRow[] } | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

  async function handleCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setCsvError(null);
    if (file.size > EVAL_CONFIG.maxCsvBytes) {
      setCsvError(`Ukuran CSV maksimal ${Math.round(EVAL_CONFIG.maxCsvBytes / 1024)} KB.`);
      setUploaded(null);
      return;
    }
    try {
      const text = await file.text();
      const pairs = parseEvalCsv(text);
      const result = evaluatePredictions(pairs);
      const byLight = evaluateByLight(pairs);
      setUploaded({ filename: file.name, result, byLight });
    } catch (err) {
      setUploaded(null);
      setCsvError(err instanceof Error ? err.message : "CSV tidak dapat dibaca.");
    }
  }

  // ---- Mode uji lokal dari foto (foto tidak disimpan/diunggah) ----
  const [localRows, setLocalRows] = useState<LocalRow[]>([]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [actualLabel, setActualLabel] = useState<Undertone>("warm");
  const [condition, setCondition] = useState("normal");

  function replacePreview(next: string | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next;
    setPreviewUrl(next);
  }

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("File harus berupa gambar (JPG/PNG/WebP).");
      return;
    }
    setPhotoError(null);
    setPrediction(null);
    setPhotoFile(file);
    replacePreview(URL.createObjectURL(file));
  }

  async function analyzePhoto() {
    if (!photoFile || analyzing) return;
    setAnalyzing(true);
    setPhotoError(null);
    try {
      const training = await loadUndertoneTraining();
      const canvas = await fileToCanvas(photoFile);
      const outcome = await analyzeCanvas(canvas, training);
      if (!outcome.analysis) {
        const messages = outcome.quality.errors.map((issue) => issue.message);
        setPhotoError(messages.length > 0 ? messages.join(" ") : "Wajah tidak dapat dianalisis.");
        setPrediction(null);
        return;
      }
      const analysis = outcome.analysis;
      setPrediction({
        undertone: analysis.undertone,
        undertoneConfidence: analysis.undertoneConfidence,
        overallConfidence: analysis.confidence,
        lightFlag: analysis.lightFlag,
        lightNote: analysis.lightNote,
        elapsedMs: outcome.elapsedMs,
      });
      setCondition(outcome.quality.lightFlag ? "cahaya_buruk" : "normal");
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Gagal menganalisis foto di browser.");
      setPrediction(null);
    } finally {
      setAnalyzing(false);
    }
  }

  function addLocalRow() {
    if (!prediction) return;
    setLocalRows((previous) => [
      ...previous,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        actual: actualLabel,
        predicted: prediction.undertone,
        lightCondition: condition,
        confidence: prediction.undertoneConfidence,
      },
    ]);
    // Foto langsung dibuang dari memori setelah prediksi ditambahkan.
    setPrediction(null);
    setPhotoFile(null);
    replacePreview(null);
  }

  const localPairs = localRows.map((row) => ({
    actual: row.actual,
    predicted: row.predicted,
    lightCondition: row.lightCondition,
  }));
  const localResult = localRows.length > 0 ? evaluatePredictions(localPairs) : null;
  const localByLight = localRows.length > 0 ? evaluateByLight(localPairs) : [];

  return (
    <div className="space-y-6">
      <section aria-labelledby="default-eval-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <h2 id="default-eval-heading" className="text-lg font-semibold">
          Evaluasi classifier undertone k-NN (data dummy)
        </h2>
        <p className="mt-1 text-xs text-muted">
          Data latih {initial.trainCount} baris &amp; data uji {initial.testCount} baris terpisah; semua baris{" "}
          {initial.allDummy ? "ditandai dummy (sintetis)" : "berasal dari CSV"} · 4 kondisi cahaya (normal, dim,
          warm_light, cool_light). Classifier dilatih ulang dari CSV latih di server lalu diuji pada CSV uji.
        </p>
        <div className="mt-4">
          <EvalTables result={initial.evaluation} byLight={initial.byLight} />
        </div>
      </section>

      <section aria-labelledby="csv-eval-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <h2 id="csv-eval-heading" className="text-lg font-semibold">
          Unggah CSV label benar &amp; prediksi
        </h2>
        <p className="mt-1 text-xs text-muted">
          Format CSV: kolom <code>actual,predicted,light_condition</code> (pemisah koma;{" "}
          <code>light_condition</code> opsional; alias <code>label_benar</code>, <code>prediksi</code>,{" "}
          <code>kondisi_cahaya</code> didukung). File dibaca di browser dan tidak dikirim ke server.
        </p>
        <label className="mt-3 inline-flex h-10 cursor-pointer items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover focus-within:outline focus-within:outline-2 focus-within:outline-accent">
          <span>Pilih CSV Evaluasi</span>
          <input type="file" accept=".csv,text/csv" onChange={(event) => void handleCsv(event)} className="sr-only" />
        </label>
        {csvError ? (
          <p role="alert" className="mt-3 rounded-xl border border-warning/40 bg-surface p-3 text-sm text-warning">
            {csvError}
          </p>
        ) : null}
        {uploaded ? (
          <div className="mt-4 rounded-xl border border-border bg-surface p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Hasil untuk {uploaded.filename}</p>
              <button
                type="button"
                onClick={() => setUploaded(null)}
                className="rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold hover:border-foreground/40"
              >
                Hapus Hasil
              </button>
            </div>
            <div className="mt-3">
              <EvalTables result={uploaded.result} byLight={uploaded.byLight} />
            </div>
          </div>
        ) : null}
      </section>

      <section aria-labelledby="local-test-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <h2 id="local-test-heading" className="text-lg font-semibold">
          Mode uji lokal dari foto (tanpa menyimpan foto)
        </h2>
        <p className="mt-1 text-xs text-muted">
          Foto diproses sepenuhnya di browser memakai model MediaPipe &amp; classifier k-NN yang sama dengan halaman
          scan. Foto tidak diunggah ke server dan tidak disimpan; setelah prediksi ditambahkan ke daftar uji, foto
          langsung dibuang dari memori. Isi label benar &amp; kondisi cahaya untuk menilai prediksi secara lokal.
        </p>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-3">
            <label className="inline-flex h-9 cursor-pointer items-center rounded-full border border-foreground px-4 text-sm font-semibold hover:bg-foreground hover:text-background focus-within:outline focus-within:outline-2 focus-within:outline-accent">
              <span>Pilih Foto Lokal</span>
              <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
            </label>
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Pratinjau lokal foto uji (hanya di memori browser)"
                className="mx-auto mt-3 max-h-60 w-auto rounded-xl border border-border object-contain"
              />
            ) : (
              <p className="mt-3 text-xs text-muted">Belum ada foto dipilih.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void analyzePhoto()}
                disabled={!photoFile || analyzing}
                className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
              >
                {analyzing ? "Menganalisis di browser…" : "Analisis Lokal"}
              </button>
              {photoFile ? (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoFile(null);
                    setPrediction(null);
                    setPhotoError(null);
                    replacePreview(null);
                  }}
                  className="inline-flex h-9 items-center rounded-full border border-border bg-background px-4 text-sm font-semibold hover:border-foreground/40"
                >
                  Buang Foto
                </button>
              ) : null}
            </div>
            {photoError ? (
              <p role="alert" className="mt-3 rounded-xl border border-warning/40 bg-background p-3 text-xs text-warning">
                {photoError}
              </p>
            ) : null}
            {prediction ? (
              <div className="mt-3 rounded-xl border border-border bg-background p-3 text-sm">
                <p>
                  Prediksi undertone:{" "}
                  <span className="font-semibold">{UNDERTONE_LABELS[prediction.undertone]}</span> · confidence k-NN{" "}
                  {formatPercent(prediction.undertoneConfidence, 1)} · confidence keseluruhan{" "}
                  {formatPercent(prediction.overallConfidence, 1)} · {prediction.elapsedMs} ms
                </p>
                {prediction.lightFlag ? (
                  <p className="mt-1 text-xs text-warning">Peringatan cahaya: {prediction.lightNote}</p>
                ) : null}
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="font-medium text-muted">Label benar (actual)</span>
                    <select
                      value={actualLabel}
                      onChange={(event) => setActualLabel(event.target.value as Undertone)}
                      className="h-9 rounded-xl border border-border bg-background px-2.5 text-sm"
                    >
                      {UNDERTONES.map((value) => (
                        <option key={value} value={value}>
                          {UNDERTONE_LABELS[value]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="font-medium text-muted">Kondisi cahaya</span>
                    <select
                      value={condition}
                      onChange={(event) => setCondition(event.target.value)}
                      className="h-9 rounded-xl border border-border bg-background px-2.5 text-sm"
                    >
                      <option value="normal">normal</option>
                      <option value="dim">dim</option>
                      <option value="warm_light">warm_light</option>
                      <option value="cool_light">cool_light</option>
                      <option value="cahaya_buruk">cahaya_buruk</option>
                    </select>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={addLocalRow}
                  className="mt-3 inline-flex h-9 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background hover:opacity-90"
                >
                  Tambahkan ke Uji Lokal (buang foto)
                </button>
              </div>
            ) : null}
          </div>

          <div className="rounded-xl border border-border bg-surface p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Daftar uji lokal ({localRows.length} foto)</h3>
              {localRows.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setLocalRows([])}
                  className="rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold hover:border-foreground/40"
                >
                  Kosongkan
                </button>
              ) : null}
            </div>
            {localRows.length === 0 ? (
              <p className="mt-3 text-xs text-muted">
                Belum ada prediksi lokal. Pilih foto, klik Analisis Lokal, lalu tambahkan ke daftar.
              </p>
            ) : (
              <>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[360px] text-left text-sm">
                    <thead className="text-xs uppercase tracking-wide text-muted">
                      <tr>
                        <th className="py-1.5 pr-2">Aktual</th>
                        <th className="py-1.5 pr-2">Prediksi</th>
                        <th className="py-1.5 pr-2">Cahaya</th>
                        <th className="py-1.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {localRows.map((row) => (
                        <tr key={row.id} className="border-t border-border">
                          <td className="py-1.5 pr-2">{UNDERTONE_LABELS[row.actual as Undertone] ?? row.actual}</td>
                          <td className="py-1.5 pr-2">
                            {UNDERTONE_LABELS[row.predicted as Undertone] ?? row.predicted}
                            <span className="block text-[11px] text-muted">
                              conf {formatPercent(row.confidence, 0)}
                            </span>
                          </td>
                          <td className="py-1.5 pr-2 text-xs">{row.lightCondition}</td>
                          <td className="py-1.5 text-right">
                            <button
                              type="button"
                              onClick={() => setLocalRows((previous) => previous.filter((item) => item.id !== row.id))}
                              className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-semibold hover:border-accent hover:text-accent"
                            >
                              Hapus
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {localResult ? (
                  <div className="mt-4">
                    <h4 className="text-sm font-semibold">Evaluasi uji lokal</h4>
                    <div className="mt-2">
                      <EvalTables result={localResult} byLight={localByLight} />
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
