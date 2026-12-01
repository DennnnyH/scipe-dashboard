import { useEffect, useState } from "react";

type ModelConfig = {
  directory: string;
  model: string;
};

interface ModelSettingsProps {
  open: boolean;
  onClose: () => void;
  onSaved: (config: ModelConfig) => void;
}

export function ModelSettings({ open, onClose, onSaved }: ModelSettingsProps) {
  const [directory, setDirectory] = useState("");
  const [model, setModel] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError("");
    setStatus("");
    fetch("/api/model-config")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the saved model settings.");
        return (await response.json()) as ModelConfig;
      })
      .then(async (config) => {
        if (cancelled) return;
        setDirectory(config.directory);
        setModel(config.model);
        if (config.directory) await loadModels(config.directory, config.model);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load settings.");
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  async function loadModels(nextDirectory: string, preferred?: string) {
    const trimmed = nextDirectory.trim();
    if (!trimmed) {
      setModels([]);
      setModel("");
      setError("Enter a directory path.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/models?directory=${encodeURIComponent(trimmed)}`);
      const body = (await response.json()) as { models?: string[]; directory?: string; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not list models.");
      const found = body.models ?? [];
      setModels(found);
      if (body.directory) setDirectory(body.directory);
      const keep = preferred && found.includes(preferred) ? preferred : found[0] ?? "";
      setModel(keep);
      setStatus(found.length ? `${found.length} model${found.length === 1 ? "" : "s"} in this folder.` : "No model files in this folder.");
    } catch (err) {
      setModels([]);
      setModel("");
      setStatus("");
      setError(err instanceof Error ? err.message : "Could not list models.");
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/model-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ directory, model }),
      });
      const body = (await response.json()) as ModelConfig & { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not save settings.");
      onSaved({ directory: body.directory, model: body.model });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-uh-green-dark/40 p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-settings-title"
        className="w-full max-w-lg rounded-xl border border-uh-green/15 bg-white p-6 shadow-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="model-settings-title" className="text-lg font-bold text-uh-green">
          Model settings
        </h2>
        <p className="mt-1 text-sm text-uh-slate/70">
          Point at a folder of saved models. The path and the model you pick are written to{" "}
          <span className="font-medium">dashboard/model-config.json</span>. The scoring script uses that file the next time it runs.
        </p>

        <form
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <label className="block text-sm">
            <span className="font-medium text-uh-green">Model directory</span>
            <input
              value={directory}
              onChange={(event) => setDirectory(event.target.value)}
              onBlur={() => void loadModels(directory, model)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void loadModels(directory, model);
                }
              }}
              className="mt-1 w-full rounded-lg border border-uh-green/20 px-3 py-2 text-sm text-uh-slate outline-none focus:border-uh-green"
              placeholder="C:\path\to\models"
              autoFocus
            />
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadModels(directory, model)}
              className="rounded-lg border border-uh-green/20 px-3 py-1.5 text-xs font-medium text-uh-green hover:bg-uh-green/5"
            >
              {loading ? "Looking…" : "Load models"}
            </button>
            {status && <p className="text-xs text-uh-slate/60">{status}</p>}
          </div>

          <label className="block text-sm">
            <span className="font-medium text-uh-green">Model</span>
            <select
              value={model}
              onChange={(event) => setModel(event.target.value)}
              disabled={models.length === 0}
              className="mt-1 w-full rounded-lg border border-uh-green/20 bg-white px-3 py-2 text-sm text-uh-slate outline-none focus:border-uh-green disabled:bg-uh-slate/5"
            >
              {models.length === 0 ? (
                <option value="">No models found</option>
              ) : (
                models.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))
              )}
            </select>
          </label>

          {error && <p className="text-sm text-red-700">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-uh-slate hover:bg-uh-green/5">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !model}
              className="rounded-lg bg-uh-green px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
