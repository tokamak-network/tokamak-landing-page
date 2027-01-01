/**
 * Report data for rendering — read from the build-time snapshot, never from
 * the filesystem, so it works on any runtime (Vercel Node.js or a Cloudflare
 * Worker). Regenerate with `npx tsx scripts/generate-reports-data.ts`; the
 * `prebuild` / `predev` / `postinstall` npm hooks do it automatically.
 */
import type { ReportDetail, ReportMeta, ReportSummary } from "./types";
import type { ReportsData } from "./data-types";
import reportsData from "./generated/reports-data.json";

const data = reportsData as unknown as ReportsData;

/** All reports, newest first. */
export function listReports(): ReportMeta[] {
  return data.metas;
}

/** Summary of every report, newest first. */
export function getReportSummaries(): ReportSummary[] {
  return data.summaries;
}

/** Full detail of the newest reports (up to the count kept at build time). */
export function getLatestReportDetails(count: number): ReportDetail[] {
  return data.details.slice(0, count);
}
