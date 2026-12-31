import { isRangeKey, type RangeKey } from "@/lib/time-range";
import { LIVE_JOB_STATUSES, PARKED_JOB_STATUSES } from "@/lib/status";

export type RunRange = RangeKey | "all";
export const RUN_RANGES: readonly RunRange[] = ["24h", "7d", "30d", "90d", "all"];

/**
 * The time range of the run list. Without an explicit choice it is the last 7 days, except
 * where age is beside the point: one workflow, one request, or work that is still open.
 * Limiting those would hide exactly the runs being asked for.
 */
export function runRange(v: { range: string; status: string; workflow: string; request: string }): RunRange {
  if (v.range === "all" || isRangeKey(v.range)) return v.range;
  if (v.workflow || v.request) return "all";
  const statuses = v.status.split(",").filter(Boolean);
  const open = statuses.length > 0 && statuses.every((s) => LIVE_JOB_STATUSES.has(s) || PARKED_JOB_STATUSES.has(s));
  return open ? "all" : "7d";
}

/**
 * The run a search names: a full job ID, or the shortened one the list shows ("…e3a157c1")
 * when exactly one loaded run ends with it. Null: treat it as a request ID.
 */
export function jobIdFromSearch(text: string, loadedIds: readonly string[]): string | null {
  if (/^[a-f0-9]{24}$/i.test(text)) return text.toLowerCase();
  const tail = /^(?:…|\.{3})?([a-f0-9]{6,23})$/i.exec(text)?.[1]?.toLowerCase();
  if (!tail) return null;
  const hits = loadedIds.filter((id) => id.endsWith(tail));
  return hits.length === 1 ? hits[0] : null;
}
