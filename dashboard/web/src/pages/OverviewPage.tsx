import { useMemo, useState } from "react";
import type { AnomalyRow, Metrics, Summary } from "../types";
import { StatCards } from "../components/StatCards";
import { StatusBanner } from "../components/StatusBanner";
import { ConfusionChart } from "../components/ConfusionChart";
import { ThresholdControls } from "../components/ThresholdControls";
import { TierDonut } from "../components/TierDonut";
import {
  applyThresholds,
  clampThresholds,
  loadStoredThresholds,
  storeThresholds,
  type Thresholds,
} from "../lib/thresholds";

export function OverviewPage({
  summary,
  metrics,
  anomalies,
}: {
  summary: Summary;
  metrics: Metrics;
  anomalies: AnomalyRow[];
}) {
  const defaults = useMemo<Thresholds>(
    () => ({
      maybeMin: summary.thresholds.low_confidence_min_prob,
      highMin: summary.thresholds.high_confidence_min_prob,
    }),
    [summary],
  );
  const [thresholds, setThresholds] = useState<Thresholds>(() =>
    loadStoredThresholds({
      maybeMin: summary.thresholds.low_confidence_min_prob,
      highMin: summary.thresholds.high_confidence_min_prob,
    }),
  );
  const view = useMemo(
    () => applyThresholds(summary, anomalies, thresholds),
    [summary, anomalies, thresholds],
  );

  function updateThresholds(next: Thresholds) {
    const clamped = clampThresholds(next);
    setThresholds(clamped);
    storeThresholds(clamped);
  }

  return (
    <div className="space-y-6">
      <ThresholdControls
        thresholds={thresholds}
        defaults={defaults}
        onChange={updateThresholds}
      />
      <StatusBanner summary={view.summary} />
      <StatCards summary={view.summary} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-uh-green/10 bg-white p-5 shadow-card lg:col-span-1">
          <h3 className="text-sm font-semibold text-uh-green">Model</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-uh-slate/60">Algorithm</dt>
              <dd className="font-medium">{summary.model}</dd>
            </div>
            <div>
              <dt className="text-uh-slate/60">Accuracy on labeled flows</dt>
              <dd className="text-2xl font-bold text-uh-green">
                {(metrics.accuracy * 100).toFixed(2)}%
              </dd>
            </div>
            <div>
              <dt className="text-uh-slate/60">Classes</dt>
              <dd>{metrics.classes.length} user types</dd>
            </div>
          </dl>
        </div>
        <div className="lg:col-span-2">
          <TierDonut summary={view.summary} />
        </div>
      </div>

      <ConfusionChart pairs={metrics.misclassification_pairs} anomalies={view.anomalies} />
    </div>
  );
}
