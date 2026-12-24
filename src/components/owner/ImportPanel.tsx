"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import type { ImportBatch } from "@/lib/owner-os/types";
import type { ParsedMetricRow } from "@/lib/owner-os/store";

const SAMPLE_HINT = `date,barber_id,source,eligible_completed_visits,rebooking_offers,confirmed_immediate_next_visits,new_clients,returning_clients,cancellations,no_shows,available_slots,content_posted,approved_photos,first_time_eligible_cohort,first_time_returned_in_window,return_window_days
2026-12-22,alexis,booksy_agg,8,7,5,2,6,1,0,10,0,1,,,30
2026-12-22,sebas,booksy_agg,6,,3,1,5,,1,8,1,,,,30`;

export function ImportPanel() {
  const router = useRouter();
  const [csv, setCsv] = useState(SAMPLE_HINT);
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
        `Preview ready: ${data.rows.length} rows, ${data.duplicates.length} duplicates, ${data.batch.errorCount} errors`,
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
          rows: preview.rows,
        }),
      });
      const data = (await res.json()) as { error?: string; batch?: ImportBatch };
      if (!res.ok) throw new Error(data.error ?? "Confirm failed");
      setMessage(
        `Imported ${data.batch?.acceptedCount ?? 0} rows · skipped ${data.batch?.duplicateCount ?? 0} duplicates. Audit batch ${data.batch?.id}`,
      );
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Confirm failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">Import aggregates</h1>
      <p className="mt-2 text-sm text-white/50">
        Manual Booksy / Dot summaries only. Empty cells = null (unknown), not zero. Idempotent on
        date + barber_id + source. No client names or phones.
      </p>

      <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-white/45">
        Template also at{" "}
        <code className="text-[#E8D5A3]">scripts/fixtures/owner-os-metrics-sample.csv</code>. Preview
        → review duplicates → explicit confirm. Never auto-overwrite financials.
      </div>

      <label className="mt-6 block text-xs text-white/50">
        Filename
        <input
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
        />
      </label>

      <label className="mt-4 block text-xs text-white/50">
        CSV
        <textarea
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          rows={10}
          className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 font-mono text-[11px] text-white"
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void runPreview()}
          className="rounded-lg border border-white/20 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white disabled:opacity-40"
        >
          Preview
        </button>
        {preview ? (
          <button
            type="button"
            disabled={busy || preview.batch.errorCount > 0}
            onClick={() => void confirm()}
            className="rounded-lg bg-[#C9A86C] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#1a140c] disabled:opacity-40"
          >
            Confirm import
          </button>
        ) : null}
      </div>

      {message ? <p className="mt-3 text-sm text-[#E8D5A3]">{message}</p> : null}
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

      {preview ? (
        <div className="mt-6 overflow-x-auto rounded-xl border border-white/10">
          {preview.duplicates.length ? (
            <p className="border-b border-white/10 px-3 py-2 text-xs text-amber-200">
              Duplicates (will skip): {preview.duplicates.join(", ")}
            </p>
          ) : null}
          {preview.batch.errors.length ? (
            <p className="border-b border-white/10 px-3 py-2 text-xs text-red-300">
              {preview.batch.errors.join(" · ")}
            </p>
          ) : null}
          <table className="min-w-full text-left text-[11px] text-white/70">
            <thead className="bg-white/5 text-white/40">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Barber</th>
                <th className="px-3 py-2">Source</th>
                <th className="px-3 py-2">Done</th>
                <th className="px-3 py-2">Offers</th>
                <th className="px-3 py-2">Rebooks</th>
              </tr>
            </thead>
            <tbody>
              {preview.rows.map((r, i) => (
                <tr key={`${r.date}-${r.barberId}-${i}`} className="border-t border-white/5">
                  <td className="px-3 py-2">{r.date}</td>
                  <td className="px-3 py-2">{r.barberId}</td>
                  <td className="px-3 py-2">{r.source}</td>
                  <td className="px-3 py-2">{r.eligibleCompletedVisits ?? "—"}</td>
                  <td className="px-3 py-2">{r.rebookingOffers ?? "—"}</td>
                  <td className="px-3 py-2">{r.confirmedImmediateNextVisits ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
