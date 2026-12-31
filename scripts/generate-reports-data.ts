/**
 * Build-time snapshot of the biweekly reports in public/reports.
 *
 * Why: the app used to read public/reports/*.html with `fs` while rendering.
 * That works on Vercel (Node.js with the repo files on disk), but a
 * Cloudflare Worker has no project filesystem — public/ is served as static
 * assets and cannot be read with `fs`. When an ISR page re-rendered inside the
 * Worker, the reports would silently fall back to placeholder data.
 *
 * This script parses the reports once, at build time, into a small JSON file
 * that the app imports. Both Vercel and Cloudflare builds run it via the
 * `prebuild` npm hook (and `predev` / `postinstall` keep local dev and
 * type-checking working). Output is git-ignored.
 *
 * Usage: npx tsx scripts/generate-reports-data.ts
 */
import fs from "fs";
import path from "path";
import { listReports, getReportPath } from "../src/app/lib/reports/listReports";
import {
  parseReportSummary,
  parseReportDetail,
} from "../src/app/lib/reports/parseReport";
import type { ReportsData } from "../src/app/lib/reports/data-types";

/** getEcosystemData() merges the latest 2 reports — keep their full detail. */
const DETAIL_COUNT = 2;

const OUT_FILE = path.join(
  process.cwd(),
  "src",
  "app",
  "lib",
  "reports",
  "generated",
  "reports-data.json"
);

function main() {
  const metas = listReports();

  const summaries = metas.flatMap((meta) => {
    const filePath = getReportPath(meta.slug);
    return filePath ? [parseReportSummary(filePath, meta)] : [];
  });

  const details = metas.slice(0, DETAIL_COUNT).flatMap((meta) => {
    const filePath = getReportPath(meta.slug);
    return filePath ? [parseReportDetail(filePath, meta)] : [];
  });

  const data: ReportsData = { metas, summaries, details };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(data) + "\n");

  console.log(
    `[reports] wrote ${path.relative(process.cwd(), OUT_FILE)}: ` +
      `${metas.length} reports, ${details.length} detailed`
  );
}

main();
