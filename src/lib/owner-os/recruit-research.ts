import type { OwnerId, RecruitLead, RecruitWorkSetting } from "@/lib/owner-os/types";

/**
 * Paste into ChatGPT or a Cursor one-shot agent.
 * Output is CSV only — Owner OS imports it. Never invent phone numbers.
 */
export const RECRUIT_RESEARCH_PROMPT = `You are a research assistant for The Barber Lounge (Antioch / East Bay, CA) — a real barbershop recruiting experienced licensed barbers with clientele.

GOAL
Build a prospect list Cesar can text himself. Prefer garage / home-chair / mobile Booksy (or similar) barbers charging about $40–$50 for a haircut — those are easier targets than people already locked into a shop. Still include solid shop barbers. Volume matters: if we reach 20 and close 1, we need ~100 outreaches to close ~5.

HARD RULES
- Public professional info only (Booksy/Google/IG business profiles).
- Do NOT invent phone numbers, DMs, or “I texted them.”
- Do NOT scrape private client data.
- Do NOT guarantee income, booth rent, or openings.
- Mark uncertain fields as unknown.
- No ranking by race, age, national origin, or other protected attributes — only public work setting, price band, area, and craft signals.

OUTPUT
Return ONLY a CSV with this exact header (no markdown fences):

name,price_band,work_setting,public_handle,area,notes,source_url

Field guide:
- name: public display name
- price_band: $40 | $45 | $50 | $55+ | unknown
- work_setting: garage | mobile | shop | unknown
- public_handle: IG/Booksy handle if public, else blank
- area: city/neighborhood (East Bay preferred)
- notes: one short line (e.g. "garage fades · Booksy ~$45")
- source_url: public profile URL if known, else blank

Produce 15–25 rows per run. Prefer Antioch, Pittsburg, Concord, Oakley, Brentwood, Bay Point, then wider East Bay. After the CSV, add one line: RESEARCH_NOTE: <how fresh / what you could not verify>.`;

export const RECRUIT_CSV_HEADER =
  "name,price_band,work_setting,public_handle,area,notes,source_url";

export type ParsedRecruitRow = {
  name: string;
  priceBand: string | null;
  workSetting: RecruitWorkSetting;
  publicHandle: string | null;
  area: string | null;
  notes: string | null;
  sourceUrl: string | null;
};

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

function normalizeSetting(raw: string | undefined): RecruitWorkSetting {
  const t = (raw ?? "").trim().toLowerCase();
  if (t === "garage" || t === "mobile" || t === "shop") return t;
  return "unknown";
}

/** Parse ChatGPT/Cursor research CSV into recruit rows. */
export function parseRecruitResearchCsv(csvText: string): {
  rows: ParsedRecruitRow[];
  errors: string[];
} {
  const cleaned = csvText
    .replace(/^\uFEFF/, "")
    .replace(/```csv\s*/gi, "")
    .replace(/```/g, "")
    .trim();
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("RESEARCH_NOTE"));
  if (lines.length < 2) {
    return { rows: [], errors: ["CSV needs a header and at least one data row"] };
  }

  const header = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  if (!header.includes("name")) {
    return { rows: [], errors: ["Missing required column: name"] };
  }

  const rows: ParsedRecruitRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const get = (name: string) => {
      const idx = header.indexOf(name);
      return idx >= 0 ? cols[idx]?.trim() : undefined;
    };
    const name = (get("name") ?? "").trim();
    if (!name) {
      errors.push(`Row ${i + 1}: name required`);
      continue;
    }
    const area = get("area") || null;
    const notesParts = [get("notes"), area ? `Area: ${area}` : null, get("source_url") ? `Source: ${get("source_url")}` : null]
      .filter(Boolean)
      .join(" · ");
    rows.push({
      name,
      priceBand: get("price_band") || null,
      workSetting: normalizeSetting(get("work_setting")),
      publicHandle: get("public_handle") || null,
      area,
      notes: notesParts || null,
      sourceUrl: get("source_url") || null,
    });
  }

  return { rows, errors };
}

/** Respectful first-touch draft — never claims income or openings. */
export function buildRecruitOutreachDraft(lead: Pick<
  RecruitLead,
  "name" | "priceBand" | "workSetting" | "publicHandle"
>): string {
  const first = lead.name.replace(/^\[DEMO\]\s*/i, "").split(/\s+/)[0] || "there";
  const setting =
    lead.workSetting === "garage"
      ? "garage setup"
      : lead.workSetting === "mobile"
        ? "mobile setup"
        : lead.workSetting === "shop"
          ? "shop work"
          : "barber work";
  return [
    `Hey ${first} — Cesar from The Barber Lounge in Antioch.`,
    `Saw your ${setting}${lead.priceBand ? ` around ${lead.priceBand}` : ""}. We're looking for experienced licensed barbers who already have clientele.`,
    `No spam pitch — if you're open to a quick convo about chair space / how we run the floor, reply when you can. If not, all good.`,
  ].join(" ");
}

export function dedupeKey(row: { name: string; publicHandle?: string | null }): string {
  return `${row.name.trim().toLowerCase()}|${(row.publicHandle ?? "").trim().toLowerCase()}`;
}

export function defaultRecruitOwner(): OwnerId {
  return "cesar";
}
