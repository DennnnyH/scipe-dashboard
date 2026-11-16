import type { AnomalyRow, Metrics, Summary } from "../types";

import summaryJson from "@data/summary.json";
import anomaliesJson from "@data/anomalies.json";
import metricsJson from "@data/metrics.json";

export function loadDashboardData(): {
  summary: Summary;
  anomalies: AnomalyRow[];
  metrics: Metrics;
} {
  const anomalies = (anomaliesJson as { rows: AnomalyRow[] }).rows.filter(
    (row) => row.anomaly_tier !== "unlabeled" && row.true_userclass !== "unlabeled",
  );
  const summary = summaryJson as Summary;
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
    metrics: metricsJson as Metrics,
  };
}
