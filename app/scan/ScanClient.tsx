"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from "react";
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
import {
  analyzeCanvas,
  fileToCanvas,
  loadUndertoneTraining,
  videoFrameToCanvas,
  type ImageScanOutcome,
} from "@/lib/face-client";
import { PRESET_SAMPLES, analyzePresetSample, presetSwatchHex, type PresetSample } from "@/lib/preset-samples";
import { persistScan } from "@/lib/scan-api";
import { saveStoredScan, type ScanSource, type StoredScan } from "@/lib/scan-storage";
import { useLocalConsent } from "@/lib/use-scan-storage";

type Mode = "camera" | "upload" | "preset" | "manual";
const MODES: readonly Mode[] = ["camera", "upload", "preset", "manual"];
const MODE_LABELS: Record<Mode, string> = {
  camera: "Kamera",
  upload: "Unggah foto",
  preset: "Preset sample",
  manual: "Input manual",
};

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Himbauan pencahayaan sebelum unggah/ambil foto agar analisis AI akurat. */
function LightingAdvice() {
  return (
    <aside
      role="note"
      aria-label="Himbauan pencahayaan sebelum foto"
      className="mt-3 rounded-2xl border border-accent/40 bg-accent-soft/40 p-4 text-sm"
    >
      <p className="font-semibold text-accent">Himbauan pencahayaan sebelum foto</p>
      <p className="mt-1 text-xs leading-relaxed text-foreground/80">
        Supaya hasil analisis AI cam akurat (undertone, skintone, dan shade rekomendasi), pastikan pencahayaan baik
        sebelum mengambil atau mengunggah foto:
      </p>
      <ul className="mt-2 space-y-1 text-xs leading-relaxed text-foreground/80">
        <li>• Hadapkan wajah ke sumber cahaya putih/netral yang cukup (jendela siang hari atau lampu putih).</li>
        <li>• Hindari cahaya redup, lampu berwarna, atau cahaya dari belakang (backlight) yang membuat wajah gelap.</li>
        <li>• Tampilkan wajah polos tanpa filter/kacamata, satu wajah di frame, dan posisi kamera stabil.</li>
        <li>• Cahaya buruk akan memicu peringatan dan hasil warna kulit bisa kurang tepat.</li>
      </ul>
    </aside>
  );
}

function subscribeNoop(): () => void {
  return () => undefined;
}

function getLocationSearch(): string {
  return window.location.search;
}

function buildStoredScan(outcome: ImageScanOutcome, source: Exclude<ScanSource, "manual">): StoredScan | null {
  const analysis = outcome.analysis;
  if (!analysis) return null;
  return {
    scanId: null,
    source,
    manual: false,
    faceShape: analysis.faceShape,
    undertone: analysis.undertone,
    skintone: analysis.skintone,
    confidence: analysis.confidence,
    faceShapeConfidence: analysis.faceShapeConfidence,
    undertoneConfidence: analysis.undertoneConfidence,
    skintoneConfidence: analysis.skintoneConfidence,
    lightFlag: analysis.lightFlag,
    lightNote: analysis.lightNote,
    needsReview: analysis.needsReview,
    reviewStatus: analysis.needsReview ? "PENDING" : "NONE",
    skinLab: analysis.skinLab,
    regionLabs: outcome.regionLabs,
    quality: {
      brightness: outcome.metrics.brightness,
      colorCast: outcome.metrics.colorCast,
      blurVariance: outcome.metrics.blurVariance,
      faceAreaRatio: outcome.metrics.faceAreaRatio,
    },
    elapsedMs: outcome.elapsedMs,
    correctedFields: [],
    confirmed: false,
    createdAt: new Date().toISOString(),
  };
}

export function ScanClient() {
  const router = useRouter();
  const consent = useLocalConsent();
  const consentOk = consent === undefined ? null : consent;
  const search = useSyncExternalStore(subscribeNoop, getLocationSearch, () => "");
  const requestedMode = useMemo<Mode | null>(() => {
    const requested = new URLSearchParams(search).get("mode");
    return requested && (MODES as readonly string[]).includes(requested) ? (requested as Mode) : null;
  }, [search]);
  const [modeOverride, setModeOverride] = useState<Mode | null>(null);
  const mode = modeOverride ?? requestedMode ?? "upload";
  const [busy, setBusy] = useState(false);
  const [busyText, setBusyText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ImageScanOutcome | null>(null);
  const [outcomeSource, setOutcomeSource] = useState<Exclude<ScanSource, "manual">>("upload");
  const [presetUsed, setPresetUsed] = useState<PresetSample | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [manualShape, setManualShape] = useState<FaceShape>("oval");
  const [manualUndertone, setManualUndertone] = useState<Undertone>("neutral");
  const [manualSkintone, setManualSkintone] = useState<Skintone>("medium");

  const trainingRef = useRef<Awaited<ReturnType<typeof loadUndertoneTraining>> | null>(null);
  const previewRef = useRef<string | null>(null);

  const replacePreview = useCallback((next: string | null) => {
    if (previewRef.current?.startsWith("blob:")) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next;
    setPreviewSrc(next);
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (previewRef.current?.startsWith("blob:")) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const ensureTraining = useCallback(async () => {
    if (trainingRef.current) return trainingRef.current;
    setBusyText("Memuat data latih k-NN undertone (dummy)…");
    const data = await loadUndertoneTraining();
    trainingRef.current = data;
    return data;
  }, []);

  const saveAndNavigate = useCallback(
    async (result: ImageScanOutcome, source: Exclude<ScanSource, "manual">) => {
      setBusy(true);
      setBusyText("Menyimpan hasil deteksi (tanpa foto)…");
      setError(null);
      try {
        const scan = buildStoredScan(result, source);
        if (!scan) throw new Error("Hasil analisis belum tersedia.");
        const saved = await persistScan(scan);
        saveStoredScan({
          ...scan,
          scanId: saved.scanId,
          needsReview: saved.needsReview,
          reviewStatus: saved.reviewStatus,
        });
        router.push("/result");
      } catch (err) {
        setError(errorMessage(err, "Gagal menyimpan hasil scan. Coba lagi."));
        setBusy(false);
      }
    },
    [router],
  );

  const handleOutcome = useCallback(
    async (result: ImageScanOutcome, source: Exclude<ScanSource, "manual">) => {
      setOutcome(result);
      setOutcomeSource(source);
      if (!result.quality.pass || !result.analysis) {
        setBusy(false);
        return;
      }
      await saveAndNavigate(result, source);
    },
    [saveAndNavigate],
  );

  const runImageAnalysis = useCallback(
    async (canvas: HTMLCanvasElement, source: "camera" | "upload") => {
      setBusy(true);
      setBusyText("Memuat model Face Landmarker & menganalisis di browser…");
      setError(null);
      setOutcome(null);
      setPresetUsed(null);
      try {
        const training = await ensureTraining();
        setBusyText("Mendeteksi wajah, kualitas gambar, dan warna kulit…");
        const result = await analyzeCanvas(canvas, training);
        await handleOutcome(result, source);
      } catch (err) {
        setError(
          errorMessage(
            err,
            "Gagal menganalisis gambar. Pastikan model MediaPipe tersedia di folder public/mediapipe.",
          ),
        );
        setBusy(false);
      }
    },
    [ensureTraining, handleOutcome],
  );

  const runPreset = useCallback(
    async (sample: PresetSample) => {
      setBusy(true);
      setBusyText("Menjalankan preset sample (data sintetis/dummy)…");
      setError(null);
      setOutcome(null);
      replacePreview(null);
      setPresetUsed(sample);
      try {
        const training = await ensureTraining();
        const startedAt = performance.now();
        const analysis = analyzePresetSample(sample, training);
        const elapsedMs = Math.max(1, Math.round(performance.now() - startedAt));
        const result: ImageScanOutcome = {
          quality: analysis.quality,
          metrics: sample.metrics,
          regionLabs: analysis.regionLabs,
          analysis,
          elapsedMs,
        };
        await handleOutcome(result, "preset");
      } catch (err) {
        setError(errorMessage(err, "Gagal menjalankan preset sample."));
        setBusy(false);
      }
    },
    [ensureTraining, handleOutcome, replacePreview],
  );

  function changeMode(next: Mode) {
    if (busy) return;
    stopCamera();
    setModeOverride(next);
    setOutcome(null);
    setError(null);
    setCameraError(null);
    setBusy(false);
    setBusyText("");
    replacePreview(null);
    setPresetUsed(null);
  }

  function resetOutcome() {
    setOutcome(null);
    setError(null);
    setBusy(false);
    setPresetUsed(null);
  }

  async function startCamera() {
    setCameraError(null);
    if (typeof window !== "undefined" && !window.isSecureContext) {
      const httpsPage = `https://${window.location.hostname}:3443/scan?mode=camera`;
      setCameraError(
        `Kamera browser hanya dapat diakses lewat HTTPS atau http://localhost. Halaman ini dibuka lewat ${window.location.protocol}//${window.location.hostname}. Buka versi HTTPS (${httpsPage}) lalu terima peringatan sertifikat, atau gunakan http://localhost:3000. Sementara itu Anda tetap bisa memakai unggah foto atau preset sample.`,
      );
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      setCameraError(
        "Browser ini tidak menyediakan akses kamera (getUserMedia). Gunakan browser terbaru, atau unggah foto / preset sample.",
      );
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (firstError) {
        const firstName = firstError instanceof DOMException ? firstError.name : "";
        if (
          firstName === "OverconstrainedError" ||
          firstName === "ConstraintNotSatisfiedError" ||
          firstName === "TypeError"
        ) {
          // Coba ulang dengan constraint paling sederhana agar kamera tetap bisa dipakai.
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw firstError;
        }
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          // Atribut autoPlay akan mencoba lagi setelah elemen terlihat.
        }
      }
      setCameraOn(true);
    } catch (err) {
      const rawName =
        err instanceof DOMException ? err.name : err instanceof Error ? err.name : "";
      const name = rawName || "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setCameraError(
          "Izin kamera ditolak. Klik ikon kamera/kunci di bilah alamat browser, pilih Izinkan untuk kamera, lalu muat ulang halaman atau tekan Nyalakan Kamera lagi.",
        );
      } else if (name === "SecurityError") {
        setCameraError(
          "Akses kamera diblokir karena halaman tidak dianggap aman. Gunakan HTTPS atau http://localhost:3000.",
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setCameraError(
          "Kamera tidak ditemukan di perangkat ini. Pastikan kamera terpasang/aktif, lalu coba lagi — atau gunakan unggah foto / preset sample.",
        );
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        setCameraError(
          "Kamera sedang dipakai aplikasi lain atau tidak dapat dibaca. Tutup aplikasi lain yang memakai kamera, lalu coba lagi.",
        );
      } else if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
        setCameraError(
          "Kamera tidak mendukung pengaturan yang diminta. Coba lagi atau gunakan unggah foto / preset sample.",
        );
      } else if (name === "AbortError") {
        setCameraError("Akses kamera dibatalkan. Coba nyalakan kamera lagi.");
      } else {
        setCameraError(
          `Kamera tidak dapat diakses${name ? ` (${name})` : ""}. Coba lagi, atau gunakan unggah foto / preset sample.`,
        );
      }
    }
  }

  function captureFromCamera() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) {
      setCameraError("Kamera belum siap. Tunggu sebentar lalu coba lagi.");
      return;
    }
    const canvas = videoFrameToCanvas(video);
    replacePreview(canvas.toDataURL("image/jpeg", 0.85));
    stopCamera();
    void runImageAnalysis(canvas, "camera");
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("File harus berupa gambar (JPG, PNG, atau WebP).");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError("Ukuran gambar maksimal 15 MB.");
      return;
    }
    setError(null);
    setOutcome(null);
    setPresetUsed(null);
    replacePreview(URL.createObjectURL(file));
    setBusy(true);
    setBusyText("Membaca gambar di perangkat…");
    try {
      const canvas = await fileToCanvas(file);
      await runImageAnalysis(canvas, "upload");
    } catch (err) {
      setError(errorMessage(err, "Gambar tidak dapat dibaca. Coba foto lain."));
      setBusy(false);
    }
  }

  function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const scan: StoredScan = {
      scanId: null,
      source: "manual",
      manual: true,
      faceShape: manualShape,
      undertone: manualUndertone,
      skintone: manualSkintone,
      confidence: null,
      faceShapeConfidence: null,
      undertoneConfidence: null,
      skintoneConfidence: null,
      lightFlag: false,
      lightNote: null,
      needsReview: false,
      reviewStatus: "NONE",
      skinLab: null,
      regionLabs: null,
      quality: null,
      elapsedMs: null,
      correctedFields: [],
      confirmed: true,
      createdAt: new Date().toISOString(),
    };
    saveStoredScan(scan);
    router.push("/result");
  }

  if (consentOk === null) {
    return <p className="text-sm text-muted">Memuat…</p>;
  }

  if (!consentOk) {
    return (
      <div role="status" className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Persetujuan privasi diperlukan</h2>
        <p className="mt-1 text-sm text-muted">
          Sebelum scan wajah, berikan persetujuan privasi di halaman utama. Foto hanya diproses di browser Anda.
        </p>
        <Link
          href="/#persetujuan"
          className="mt-4 inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
        >
          Ke halaman persetujuan
        </Link>
      </div>
    );
  }

  const blockingErrors = outcome?.quality.errors ?? [];

  return (
    <div>
      <div role="tablist" aria-label="Metode scan" className="flex flex-wrap gap-2">
        {MODES.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={mode === item}
            disabled={busy}
            onClick={() => changeMode(item)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition disabled:opacity-60 ${
              mode === item
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-background hover:border-foreground/40"
            }`}
          >
            {MODE_LABELS[item]}
          </button>
        ))}
      </div>

      <section className="mt-5 rounded-2xl border border-border p-4 sm:p-5">
        {mode === "camera" ? (
          <div>
            <h2 className="text-lg font-semibold">Ambil foto dari kamera</h2>
            <p className="mt-1 text-sm text-muted">
              Posisikan wajah menghadap kamera dengan cahaya cukup. Gambar hanya diproses di browser ini.
            </p>
            <LightingAdvice />
            <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface">
              {previewSrc && !cameraOn ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewSrc}
                  alt="Pratinjau foto yang diambil (hanya di perangkat)"
                  className="mx-auto max-h-80 w-auto object-contain"
                />
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  aria-label="Pratinjau kamera langsung"
                  className={`mx-auto max-h-80 w-full object-contain ${cameraOn ? "scale-x-[-1]" : "hidden"}`}
                />
              )}
              {!cameraOn && !previewSrc ? (
                <p className="p-8 text-center text-sm text-muted">Kamera belum menyala.</p>
              ) : null}
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {!cameraOn ? (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  disabled={busy}
                  className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                >
                  Nyalakan Kamera
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={captureFromCamera}
                    disabled={busy}
                    className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                  >
                    Ambil Foto &amp; Analisis
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-semibold hover:border-foreground/40"
                  >
                    Matikan Kamera
                  </button>
                </>
              )}
            </div>
            {cameraError ? (
              <p role="alert" className="mt-3 rounded-xl border border-warning/40 bg-surface p-3 text-sm text-warning">
                {cameraError}
              </p>
            ) : null}
          </div>
        ) : null}

        {mode === "upload" ? (
          <div>
            <h2 className="text-lg font-semibold">Unggah foto wajah</h2>
            <p className="mt-1 text-sm text-muted">
              Gunakan foto dengan tepat satu wajah, cahaya cukup, dan tidak blur. Foto tidak diunggah ke server.
            </p>
            <LightingAdvice />
            <label className="mt-4 inline-flex h-10 cursor-pointer items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover focus-within:outline focus-within:outline-2 focus-within:outline-accent">
              <span>Pilih Foto</span>
              <input
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={(event) => void handleFileChange(event)}
                className="sr-only"
              />
            </label>
            {previewSrc ? (
              <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewSrc}
                  alt="Pratinjau foto lokal (tidak dikirim ke server)"
                  className="mx-auto max-h-80 w-auto rounded-xl object-contain"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {mode === "preset" ? (
          <div>
            <h2 className="text-lg font-semibold">Preset sample (data dummy)</h2>
            <p className="mt-1 text-sm text-muted">
              Untuk demo tanpa kamera. Preset berisi landmark &amp; warna kulit sintetis — bukan foto orang — dan
              pipeline analisis (quality gate, rasio wajah, skintone, k-NN) dijalankan penuh di browser.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {PRESET_SAMPLES.map((sample) => {
                const swatch = presetSwatchHex(sample);
                return (
                  <article
                    key={sample.id}
                    className={`rounded-2xl border p-4 ${
                      presetUsed?.id === sample.id ? "border-accent bg-accent-soft/40" : "border-border bg-background"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 h-10 w-10 shrink-0 rounded-full border border-border"
                        style={{ backgroundColor: swatch }}
                      />
                      <div className="min-w-0">
                        <h3 className="font-semibold leading-snug">{sample.title}</h3>
                        <p className="text-xs font-medium text-muted">{sample.subtitle}</p>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{sample.description}</p>
                    <button
                      type="button"
                      onClick={() => void runPreset(sample)}
                      disabled={busy}
                      className="mt-3 inline-flex h-9 items-center rounded-full border border-foreground px-4 text-sm font-semibold hover:bg-foreground hover:text-background disabled:opacity-60"
                    >
                      Pakai Preset Ini
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        ) : null}

        {mode === "manual" ? (
          <form onSubmit={submitManual}>
            <h2 className="text-lg font-semibold">Input manual profil</h2>
            <p className="mt-1 text-sm text-muted">
              Tanpa analisis gambar. Pilih profil Anda sendiri; hasil ditandai sebagai input manual.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Bentuk wajah</span>
                <select
                  value={manualShape}
                  onChange={(event) => setManualShape(event.target.value as FaceShape)}
                  className="h-10 rounded-xl border border-border bg-background px-3"
                >
                  {FACE_SHAPES.map((shape) => (
                    <option key={shape} value={shape}>
                      {FACE_SHAPE_LABELS[shape]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Undertone</span>
                <select
                  value={manualUndertone}
                  onChange={(event) => setManualUndertone(event.target.value as Undertone)}
                  className="h-10 rounded-xl border border-border bg-background px-3"
                >
                  {UNDERTONES.map((undertone) => (
                    <option key={undertone} value={undertone}>
                      {UNDERTONE_LABELS[undertone]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Skintone</span>
                <select
                  value={manualSkintone}
                  onChange={(event) => setManualSkintone(event.target.value as Skintone)}
                  className="h-10 rounded-xl border border-border bg-background px-3"
                >
                  {SKINTONES.map((skintone) => (
                    <option key={skintone} value={skintone}>
                      {SKINTONE_LABELS[skintone]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="submit"
              className="mt-4 inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Gunakan Profil Manual
            </button>
          </form>
        ) : null}
      </section>

      {busy ? (
        <p role="status" aria-live="polite" className="mt-4 rounded-2xl border border-border bg-surface p-4 text-sm">
          {busyText || "Memproses…"}
        </p>
      ) : null}

      {error ? (
        <div role="alert" className="mt-4 rounded-2xl border border-warning/40 bg-surface p-4 text-sm text-warning">
          <p>{error}</p>
          {outcome && outcome.analysis && !busy ? (
            <button
              type="button"
              onClick={() => void saveAndNavigate(outcome, outcomeSource)}
              className="mt-3 inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Coba Simpan Lagi
            </button>
          ) : null}
        </div>
      ) : null}

      {outcome && !busy && blockingErrors.length > 0 ? (
        <section role="alert" className="mt-4 rounded-2xl border border-warning/40 bg-surface p-4 sm:p-5">
          <h2 className="font-semibold">Quality gate belum lolos</h2>
          <p className="mt-1 text-sm text-muted">
            Analisis dihentikan agar hasil tidak menyesatkan. Silakan ulangi dengan gambar lain.
          </p>
          <ul className="mt-3 space-y-1 text-sm text-warning">
            {blockingErrors.map((issue) => (
              <li key={issue.code}>• {issue.message}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={resetOutcome}
            className="mt-4 inline-flex h-9 items-center rounded-full border border-border px-4 text-sm font-semibold hover:border-foreground/40"
          >
            Coba Lagi
          </button>
        </section>
      ) : null}

      <p className="mt-5 text-xs text-muted">
        Ambang quality gate: kecerahan {Math.round(FACE_CONFIG.quality.minBrightness * 100)}–
        {Math.round(FACE_CONFIG.quality.maxBrightness * 100)}%, color cast maks.{" "}
        {FACE_CONFIG.quality.maxColorCast.toFixed(2)}, blur variance min. {FACE_CONFIG.quality.minBlurVariance}, tepat{" "}
        {FACE_CONFIG.quality.expectedFaceCount} wajah. Semua ambang ada di <code>lib/config.ts</code>.
      </p>
    </div>
  );
}
