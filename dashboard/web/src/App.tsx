import { useEffect, useState } from "react";
import { ModelSettings } from "./components/ModelSettings";
import { Sidebar } from "./components/Sidebar";
import { fetchDashboardData, loadDashboardData, type DashboardData } from "./lib/data";
import { AnomaliesPage } from "./pages/AnomaliesPage";
import { ConfusionPage } from "./pages/ConfusionPage";
import { OverviewPage } from "./pages/OverviewPage";
import type { PageId } from "./types";

const TITLES: Record<PageId, string> = {
  overview: "Overview",
  anomalies: "Anomalies",
  confusion: "Class patterns",
};

export default function App() {
  const [page, setPage] = useState<PageId>("overview");
  const [collapsed, setCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeModel, setActiveModel] = useState("");
  const [data, setData] = useState<DashboardData>(() => loadDashboardData());
  const [scoreError, setScoreError] = useState("");

  async function refreshDashboard(model: string) {
    setActiveModel(model);
    setScoreError("");
    try {
      setData(await fetchDashboardData());
    } catch (error) {
      setScoreError(error instanceof Error ? error.message : "Could not reload the scored data.");
    }
  }

  useEffect(() => {
    fetch("/api/model-config")
      .then((response) => (response.ok ? response.json() : null))
      .then((config: { model?: string } | null) => {
        if (config?.model) setActiveModel(config.model);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="flex min-h-screen">
      <Sidebar
        page={page}
        onNavigate={setPage}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-uh-green/10 bg-white px-6 py-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold text-uh-green">{TITLES[page]}</h1>
              <p className="text-xs text-uh-slate/60">
                SCIPE · Campus network flow classification
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {activeModel && (
                <span className="max-w-[16rem] truncate rounded-full bg-uh-green/10 px-3 py-1 font-medium text-uh-green" title={activeModel}>
                  {activeModel}
                </span>
              )}
              <span className="rounded-full bg-uh-gold/30 px-3 py-1 font-medium text-uh-green-dark">
                IT monitoring
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="rounded-lg border border-uh-green/20 px-3 py-1.5 font-medium text-uh-green hover:bg-uh-green/5"
              >
                Settings
              </button>
            </div>
          </div>
        </header>
        <main className="flex-1 p-6">
          {scoreError && (
            <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {scoreError}
            </p>
          )}
          {page === "overview" && (
            <OverviewPage summary={data.summary} metrics={data.metrics} anomalies={data.anomalies} />
          )}
          {page === "anomalies" && <AnomaliesPage anomalies={data.anomalies} />}
          {page === "confusion" && (
            <ConfusionPage metrics={data.metrics} anomalies={data.anomalies} />
          )}
        </main>
      </div>
      <ModelSettings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={(config) => {
          void refreshDashboard(config.model);
        }}
      />
    </div>
  );
}
