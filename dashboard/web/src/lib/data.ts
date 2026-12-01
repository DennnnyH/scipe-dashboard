import type { AnomalyRow, Metrics, Summary } from "../types";

import summaryJson from "@data/summary.json";
import anomaliesJson from "@data/anomalies.json";
import metricsJson from "@data/metrics.json";

export type DashboardData = {
  summary: Summary;
  anomalies: AnomalyRow[];
  metrics: Metrics;
};

export function normalizeDashboard(
  summary: Summary,
  anomalyRows: AnomalyRow[],
  metrics: Metrics,
): DashboardData {
  const anomalies = anomalyRows.filter(
    (row) => row.anomaly_tier !== "unlabeled" && row.true_userclass !== "unlabeled",
  );
  const unlabeled = summary.counts.unlabeled ?? 0;
  return {
    summary: {
      ...summary,
      counts: {
        ...summary.counts,
        unlabeled: 0,
        rows_total: Math.max(0, summary.counts.rows_total - unlabeled),
      },
    },
    anomalies,
    metrics,
  };
}

export function loadDashboardData(): DashboardData {
  return normalizeDashboard(
    summaryJson as unknown as Summary,
    (anomaliesJson as { rows: AnomalyRow[] }).rows,
    metricsJson as Metrics,
  );
}

export async function fetchDashboardData(): Promise<DashboardData> {
  const response = await fetch("/api/dashboard");
  const body = (await response.json()) as {
    summary: Summary;
    anomalies: { rows: AnomalyRow[] };
    metrics: Metrics;
    error?: string;
  };
  if (!response.ok) throw new Error(body.error || "Could not load scored dashboard data.");
  return normalizeDashboard(body.summary, body.anomalies.rows, body.metrics);
}
