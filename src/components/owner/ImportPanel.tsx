"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import type { ImportBatch } from "@/lib/owner-os/types";
import type { ParsedMetricRow } from "@/lib/owner-os/store";

const SAMPLE = `date,barber_id,source,eligible_completed_visits,rebooking_offers,confirmed_immediate_next_visits,new_clients,returning_clients,cancellations,no_shows,available_slots,content_posted,products_sold,approved_photos,first_time_eligible_cohort,first_time_returned_in_window,return_window_days
2026-12-22,alexis,booksy_agg,8,7,5,2,6,1,0,10,0,3,1,,,30
2026-12-22,sebas,booksy_agg,6,,3,1,5,,1,8,1,1,,,,30`;

export function ImportPanel() {
  const router = useRouter();
  const [csv, setCsv] = useState(SAMPLE);
  const [filename, setFilename] = useState("booksy-aggregates.csv");
  const [preview, setPreview] = useState<{
    batch: ImportBatch;
    rows: ParsedMetricRow[];
    duplicates: string[];
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function runPreview() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/owner/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", csv, filename }),
      });
      if (res.status === 401) {
        router.replace("/owner/login");
        return;
      }
      const data = (await res.json()) as {
        error?: string;
        batch: ImportBatch;
        rows: ParsedMetricRow[];
        duplicates: string[];
      };
      if (!res.ok) throw new Error(data.error ?? "Preview failed");
      setPreview(data);
      setMessage(
        `Preview: ${data.rows.length} rows · ${data.duplicates.length} duplicates · ${data.batch.errorCount} errors`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview failed");
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/owner/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          batchId: preview.batch.id,
        }),
      });
      const data = (await res.json()) as { error?: string; batch?: ImportBatch };
      if (!res.ok) throw new Error(data.error ?? "Confirm failed");
      setMessage(
        `Imported ${data.batch?.acceptedCount ?? 0} · skipped ${data.batch?.duplicateCount ?? 0} duplicates · batch ${data.batch?.id}`,
      );
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Confirm failed");
    } finally {
      setBusy(false);
    }
  }

  function onFile(file: File | null) {
    if (!file) return;
    setFilename(file.name);
    void file.text().then(setCsv);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Import</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Manual Booksy / Dot aggregates. Empty = null (unknown), not zero. Idempotent on date +
          barber_id + source.
        </p>
      </div>

      <div className="rounded-[28px] bg-white p-5 space-y-4">
        <label className="block text-[15px] text-[var(--owner-muted)]">
          File
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            className="mt-2 block w-full text-[17px]"
          />
        </label>
        <label className="block text-[15px] text-[var(--owner-muted)]">
          Filename
          <input
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            className="mt-1 h-12 w-full rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
          />
        </label>
        <label className="block text-[15px] text-[var(--owner-muted)]">
          CSV
          <textarea
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            rows={8}
            className="mt-1 w-full rounded-2xl bg-[var(--owner-input)] px-3 py-3 font-mono text-[13px]"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void runPreview()}
            className="flex h-14 items-center justify-center rounded-2xl bg-[var(--owner-input)] px-5 text-[17px] font-semibold"
          >
            Validate & preview
          </button>
          {preview ? (
            <button
              type="button"
              disabled={busy || preview.batch.errorCount > 0}
              onClick={() => void confirm()}
              className="flex h-14 items-center justify-center rounded-2xl bg-[var(--owner-accent)] px-5 text-[17px] font-semibold text-white disabled:opacity-40"
            >
              Confirm import
            </button>
          ) : null}
        </div>
      </div>

      {message ? <p className="text-[17px] text-[var(--owner-accent)]">{message}</p> : null}
      {error ? <p className="text-[17px] underline">{error}</p> : null}

      {preview ? (
        <div className="overflow-x-auto rounded-[28px] bg-white">
          {preview.duplicates.length ? (
            <p className="border-b border-[var(--owner-border)] px-4 py-3 text-[15px] text-[var(--owner-muted-2)]">
              Duplicates (will skip): {preview.duplicates.join(", ")}
            </p>
          ) : null}
          {preview.batch.errors.length ? (
            <p className="border-b border-[var(--owner-border)] px-4 py-3 text-[15px] text-red-700">
              {preview.batch.errors.join(" · ")}
            </p>
          ) : null}
          <table className="min-w-full text-left text-[15px]">
            <thead className="text-[var(--owner-muted)]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Barber</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Done</th>
                <th className="px-4 py-3">Offers</th>
                <th className="px-4 py-3">Rebooks</th>
              </tr>
            </thead>
            <tbody>
              {preview.rows.map((r, i) => (
                <tr key={`${r.date}-${r.barberId}-${i}`} className="border-t border-[var(--owner-border)]">
                  <td className="px-4 py-3">{r.date}</td>
                  <td className="px-4 py-3">{r.barberId}</td>
                  <td className="px-4 py-3">{r.source}</td>
                  <td className="px-4 py-3">{r.eligibleCompletedVisits ?? "—"}</td>
                  <td className="px-4 py-3">{r.rebookingOffers ?? "—"}</td>
                  <td className="px-4 py-3">{r.confirmedImmediateNextVisits ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <section className="rounded-[28px] bg-white p-5 space-y-2 text-[15px] text-[var(--owner-muted)]">
        <h2 className="text-xl font-bold text-[var(--owner-text)]">Data dictionary</h2>
        <p>
          <strong>eligible_completed_visits</strong> — attended visits; exclude cancel/no-show.
        </p>
        <p>
          <strong>confirmed_immediate_next_visits</strong> — clients rebooked (before leaving). Not
          retention.
        </p>
        <p>
          <strong>products_sold</strong> / <strong>content_posted</strong> (videos) — counts; empty =
          null (unknown), <code>0</code> = actual zero.
        </p>
        <p>
          <strong>first_time_* + return_window_days</strong> — mature cohort retention only. Missing
          cohort → retention n/a (do not label as poor retention).
        </p>
        <p>
          Template: <code>scripts/fixtures/owner-os-metrics-sample.csv</code> · full notes:{" "}
          <code>docs/team-memory/owner-os-import-dictionary.md</code>
        </p>
      </section>
    </div>
  );
}
