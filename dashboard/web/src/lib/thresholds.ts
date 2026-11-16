import type { AnomalyRow, AnomalyTier, HealthStatus, Summary } from "../types";

export interface Thresholds {
  maybeMin: number;
  highMin: number;
}

const STORAGE_KEY = "scipe-anomaly-thresholds";

export function clampThresholds(next: Thresholds): Thresholds {
  const maybeMin = clamp01(next.maybeMin);
  const highMin = Math.max(maybeMin, clamp01(next.highMin));
  return { maybeMin, highMin };
}

export function loadStoredThresholds(defaults: Thresholds): Thresholds {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Thresholds>;
    if (typeof parsed.maybeMin !== "number" || typeof parsed.highMin !== "number") {
      return defaults;
    }
    return clampThresholds({ maybeMin: parsed.maybeMin, highMin: parsed.highMin });
  } catch {
    return defaults;
  }
}

export function storeThresholds(thresholds: Thresholds) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(thresholds));
}

export function tierForProbability(probability: number, thresholds: Thresholds): AnomalyTier {
  if (probability >= thresholds.highMin) return "high";
  return "maybe";
}

export function applyThresholds(
  summary: Summary,
  anomalies: AnomalyRow[],
  thresholds: Thresholds,
): { summary: Summary; anomalies: AnomalyRow[] } {
  const nextRows = anomalies.map((row) => ({
    ...row,
    anomaly_tier: tierForProbability(row.max_probability, thresholds),
  }));

  let maybe = 0;
  let high = 0;
  let below = 0;
  for (const row of nextRows) {
    if (row.anomaly_tier === "high") high += 1;
    else if (row.anomaly_tier === "maybe") maybe += 1;
    else below += 1;
  }

  const counts = {
    ...summary.counts,
    maybe_anomaly: maybe,
    high_confidence_anomaly: high,
    below_threshold: below,
  };

  const status: HealthStatus =
    high > 0 ? "red" : maybe > 0 ? "yellow" : "green";

  return {
    anomalies: nextRows,
    summary: {
      ...summary,
      status,
      counts,
      thresholds: {
        high_confidence_min_prob: thresholds.highMin,
        low_confidence_min_prob: thresholds.maybeMin,
      },
    },
  };
}

function clamp01(value: number) {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
