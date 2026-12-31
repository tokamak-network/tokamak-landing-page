import type { ReportDetail, ReportMeta, ReportSummary } from "./types";

/** Shape of generated/reports-data.json (see scripts/generate-reports-data.ts). */
export interface ReportsData {
  /** All reports, newest first. */
  metas: ReportMeta[];
  /** Summary of every report, newest first. */
  summaries: ReportSummary[];
  /** Full detail of the newest reports only, newest first. */
  details: ReportDetail[];
}
