import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { connection } from "next/server";
import { requireAdminPage } from "@/lib/admin-guard";
import { evaluateUndertoneSamples } from "@/lib/eval";
import { parseUndertoneCsv } from "@/lib/undertone-knn";
import { EvalClient } from "./EvalClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Evaluasi AI — Admin Smart-Match",
};

export default async function AdminEvalPage() {
  await connection();
  await requireAdminPage("/admin/eval");

  const [trainCsv, testCsv] = await Promise.all([
    readFile(resolve(process.cwd(), "public/data/undertone_train.csv"), "utf8"),
    readFile(resolve(process.cwd(), "public/data/undertone_test.csv"), "utf8"),
  ]);
  const training = parseUndertoneCsv(trainCsv);
  const testSamples = parseUndertoneCsv(testCsv);
  const { evaluation, byLight } = evaluateUndertoneSamples(testSamples, training);
  const allDummy = training.every((sample) => sample.isDummy) && testSamples.every((sample) => sample.isDummy);

  return (
    <div>
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Evaluasi AI</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Evaluasi classifier undertone k-NN</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Akurasi, precision/recall/F1 per kelas, confusion matrix, dan rincian per kondisi cahaya — dari dataset
          dummy terpisah (latih &amp; uji), upload CSV sendiri, atau mode uji lokal dari foto tanpa menyimpan fotonya.
        </p>
      </header>
      <div className="mt-6">
        <EvalClient
          initial={{
            trainCount: training.length,
            testCount: testSamples.length,
            allDummy,
            evaluation,
            byLight,
          }}
        />
      </div>
    </div>
  );
}
