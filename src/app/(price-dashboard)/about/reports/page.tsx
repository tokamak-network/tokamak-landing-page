import type { Metadata } from "next";
import { getReportSummaries } from "@/app/lib/reports/data";
import ReportsArchive from "@/app/components/ui/sections/reports-archive";

export const metadata: Metadata = {
  title: "Engineering Reports — Tokamak Network",
  description:
    "Biweekly engineering progress reports covering development activity across every Tokamak Network repository.",
  alternates: { canonical: "/about/reports" },
};

// Reports are parsed at build time (scripts/generate-reports-data.ts) — a
// re-deploy adds new ones, per the biweekly workflow. Refresh hourly just in case.
export const revalidate = 3600;

export default function ReportsPage() {
  const reports = getReportSummaries();

  return <ReportsArchive reports={reports} />;
}
