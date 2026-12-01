import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect, Plugin, ViteDevServer } from "vite";

const MODEL_EXTENSIONS = new Set([".joblib", ".pkl", ".pickle"]);
const WEB_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(WEB_DIR, "../..");
const MODELS_DIR = path.join(REPO_ROOT, "trained_models");
const CONFIG_PATH = path.resolve(WEB_DIR, "../model-config.json");
const DATA_DIR = path.resolve(WEB_DIR, "../data");
const EXPORT_SCRIPT = path.join(REPO_ROOT, "scripts", "export_dashboard_snapshot.py");
const DEFAULT_MODEL = "user_classification_model.joblib";

type ModelConfig = {
  directory: string;
  model: string;
};

function resolveDirectory(directory: string): string {
  const trimmed = directory.trim();
  return path.isAbsolute(trimmed) ? path.resolve(trimmed) : path.resolve(REPO_ROOT, trimmed);
}

function portableDirectory(resolved: string): string {
  const relative = path.relative(REPO_ROOT, resolved);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return resolved;
  return relative.split(path.sep).join("/");
}

function readConfig(): ModelConfig {
  const fallback: ModelConfig = {
    directory: portableDirectory(MODELS_DIR),
    model: fs.existsSync(path.join(MODELS_DIR, DEFAULT_MODEL)) ? DEFAULT_MODEL : "",
  };
  if (!fs.existsSync(CONFIG_PATH)) return fallback;
  try {
    const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8")) as Partial<ModelConfig>;
    const stored = typeof parsed.directory === "string" ? parsed.directory.trim() : "";
    return {
      directory: stored ? portableDirectory(resolveDirectory(stored)) : fallback.directory,
      model: typeof parsed.model === "string" ? parsed.model : fallback.model,
    };
  } catch {
    return fallback;
  }
}

function listModels(directory: string): { directory: string; models: string[] } {
  const resolved = resolveDirectory(directory);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    const error = new Error("Directory not found");
    (error as Error & { status: number }).status = 404;
    throw error;
  }
  const models = fs
    .readdirSync(resolved)
    .filter((name) => MODEL_EXTENSIONS.has(path.extname(name).toLowerCase()))
    .filter((name) => {
      try {
        return fs.statSync(path.join(resolved, name)).isFile();
      } catch {
        return false;
      }
    })
    .sort((a, b) => a.localeCompare(b));
  return { directory: portableDirectory(resolved), models };
}

function runExport(command: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, [EXPORT_SCRIPT], { cwd: REPO_ROOT });
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Scoring timed out."));
    }, 5 * 60 * 1000);
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `Scoring failed (${code})`));
    });
  });
}

function scoreFlows(): Promise<void> {
  return runExport("python").catch((error: NodeJS.ErrnoException) => {
    if (error?.code === "ENOENT") return runExport("python3");
    throw error;
  });
}

function readDashboard() {
  const summary = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "summary.json"), "utf8"));
  const anomalies = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "anomalies.json"), "utf8"));
  const metrics = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "metrics.json"), "utf8"));
  return { summary, anomalies, metrics };
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function attach(server: { middlewares: Connect.Server }) {
  server.middlewares.use(async (req, res, next) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/api/dashboard" && req.method === "GET") {
      try {
        sendJson(res, 200, readDashboard());
      } catch (error) {
        sendJson(res, 500, { error: error instanceof Error ? error.message : "Could not read dashboard data" });
      }
      return;
    }
    if (url.pathname === "/api/model-config" && req.method === "GET") {
      sendJson(res, 200, readConfig());
      return;
    }
    if (url.pathname === "/api/models" && req.method === "GET") {
      const directory = url.searchParams.get("directory") ?? "";
      if (!directory.trim()) {
        sendJson(res, 400, { error: "Enter a directory path." });
        return;
      }
      try {
        sendJson(res, 200, listModels(directory));
      } catch (error) {
        const status = (error as { status?: number }).status ?? 500;
        sendJson(res, status, { error: error instanceof Error ? error.message : "Could not list models" });
      }
      return;
    }
    if (url.pathname === "/api/model-config" && req.method === "POST") {
      try {
        const body = JSON.parse(await readBody(req)) as Partial<ModelConfig>;
        const directory = typeof body.directory === "string" ? body.directory.trim() : "";
        const model = typeof body.model === "string" ? body.model.trim() : "";
        if (!directory || !model) {
          sendJson(res, 400, { error: "Choose a directory and a model." });
          return;
        }
        const listed = listModels(directory);
        if (!listed.models.includes(model)) {
          sendJson(res, 400, { error: "That model is not in the selected directory." });
          return;
        }
        const saved: ModelConfig = { directory: listed.directory, model };
        fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(saved, null, 2) + "\n");
        await scoreFlows();
        sendJson(res, 200, saved);
      } catch (error) {
        const status = (error as { status?: number }).status ?? 400;
        sendJson(res, status, { error: error instanceof Error ? error.message : "Could not save config" });
      }
      return;
    }
    next();
  });
}

export function modelConfigPlugin(): Plugin {
  return {
    name: "model-config",
    configureServer(server: ViteDevServer) {
      attach(server);
    },
    configurePreviewServer(server) {
      attach(server);
    },
  };
}
