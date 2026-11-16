import type { Thresholds } from "../lib/thresholds";

const THUMB_PX = 16;

export function ThresholdControls({
  thresholds,
  defaults,
  onChange,
}: {
  thresholds: Thresholds;
  defaults: Thresholds;
  onChange: (next: Thresholds) => void;
}) {
  const percent = Math.round(thresholds.highMin * 100);
  const changed = thresholds.highMin !== defaults.highMin;
  const thumbCenter = `calc(${percent}% + ${THUMB_PX / 2 - (percent / 100) * THUMB_PX}px)`;

  return (
    <section className="rounded-xl border border-uh-green/10 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-uh-green">Anomaly threshold</h2>
        <button
          type="button"
          onClick={() => onChange(defaults)}
          disabled={!changed}
          className="rounded-full border border-uh-green/20 px-3 py-1 text-xs font-medium text-uh-green disabled:cursor-default disabled:opacity-40"
        >
          Reset
        </button>
      </div>

      <div className="relative mt-8">
        <div
          className="pointer-events-none absolute bottom-full mb-1 -translate-x-1/2 text-xs font-semibold tabular-nums text-uh-green"
          style={{ left: thumbCenter }}
          aria-hidden
        >
          {percent}%
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={percent}
          onChange={(event) =>
            onChange({
              maybeMin: 0,
              highMin: Number(event.target.value) / 100,
            })
          }
          className="block w-full accent-uh-green"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={`${percent} percent`}
          aria-label="High-confidence cutoff"
        />
        <div className="mt-1 flex justify-between text-[11px] tabular-nums text-uh-slate/50">
          <span>0%</span>
          <span>100%</span>
        </div>
      </div>

      <p className="mt-3 text-xs text-uh-slate/70">
        Maybe anomalies are under this confidence. High-confidence anomalies are at or
        above it.
      </p>
    </section>
  );
}
