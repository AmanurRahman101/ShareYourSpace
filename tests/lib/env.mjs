import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { PROJECT_ROOT } from "./fixtures.mjs";

export const DEFAULT_AUTH_SECRET = "e2e-shareyourspace-auth-secret-2026-32chars-minimum";

export function parseCliArgs(argv = process.argv.slice(2)) {
  const opts = {
    tier: "all",
    apiOnly: false,
    uiOnly: false,
    dryRun: false,
    baseUrl: "",
    useEnvBaseUrl: false,
    mode: process.env.E2E_MODE || "auto",
    port: Number(process.env.E2E_PORT || 3100),
    keepTmp: false,
    seedExternal: false,
    help: false,
  };

  for (const arg of argv) {
    if (arg.startsWith("--tier=")) {
      opts.tier = arg.slice("--tier=".length).toLowerCase();
    } else if (arg === "--api-only") {
      opts.apiOnly = true;
    } else if (arg === "--ui-only") {
      opts.uiOnly = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg.startsWith("--base-url=")) {
      const val = arg.slice("--base-url=".length).trim().replace(/\/+$/, "");
      if (!val) {
        throw new Error("--base-url requires a non-empty URL value.");
      }
      opts.baseUrl = val;
    } else if (arg === "--use-env-base-url") {
      opts.useEnvBaseUrl = true;
    } else if (arg.startsWith("--mode=")) {
      opts.mode = arg.slice("--mode=".length).toLowerCase();
    } else if (arg.startsWith("--port=")) {
      const rawPort = arg.slice("--port=".length).trim();
      if (!/^\d+$/.test(rawPort)) {
        throw new Error(`Invalid --port=${rawPort}. Expected an integer in 1..65535.`);
      }
      opts.port = Number(rawPort);
    } else if (arg === "--keep-tmp") {
      opts.keepTmp = true;
    } else if (arg === "--seed-external") {
      opts.seedExternal = true;
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else {
      throw new Error(`Unknown CLI flag: ${arg}`);
    }
  }

  if (opts.help) {
    return opts;
  }

  if (opts.useEnvBaseUrl && !opts.baseUrl) {
    const envUrl = (process.env.E2E_BASE_URL || "").trim().replace(/\/+$/, "");
    if (!envUrl) {
      throw new Error("--use-env-base-url was specified, but E2E_BASE_URL is not set.");
    }
    opts.baseUrl = envUrl;
  }

  if (!["1", "2", "3", "4", "all"].includes(opts.tier)) {
    throw new Error(`Invalid --tier=${opts.tier}. Expected 1, 2, 3, 4, or all.`);
  }
  if (!["auto", "start", "dev"].includes(opts.mode)) {
    throw new Error(`Invalid --mode=${opts.mode}. Expected auto, start, or dev.`);
  }
  if (opts.apiOnly && opts.uiOnly) {
    throw new Error("Cannot combine --api-only and --ui-only.");
  }
  if (!Number.isInteger(opts.port) || opts.port < 1 || opts.port > 65535) {
    throw new Error(`Invalid --port=${opts.port}. Expected an integer in 1..65535.`);
  }
  if (opts.seedExternal && !(process.env.DATABASE_URL || "").trim()) {
    throw new Error("--seed-external requires DATABASE_URL to be set.");
  }

  return opts;
}

export function getFileSnapshot(filePath) {
  if (!fs.existsSync(filePath)) {
    return { exists: false, size: 0, mtimeMs: 0 };
  }
  const st = fs.statSync(filePath);
  return { exists: true, size: st.size, mtimeMs: st.mtimeMs };
}

export function toSqliteFileUrl(filePath) {
  return `file:${path.resolve(filePath).replace(/\\/g, "/")}`;
}

export function createTempWorkspace(prefix = "sys-e2e-") {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dbPath = path.join(tmpDir, "e2e.db");
  const dbUrl = toSqliteFileUrl(dbPath);
  return {
    tmpDir,
    dbPath,
    dbUrl,
    cleanup() {
      if (fs.existsSync(tmpDir)) {
        fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
      }
    },
  };
}

function getNewestMtimeInDir(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let newest = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".next") continue;
        stack.push(full);
      } else {
        const mtime = fs.statSync(full).mtimeMs;
        if (mtime > newest) newest = mtime;
      }
    }
  }
  return newest;
}

export function resolveServerMode(requestedMode = "auto") {
  if (requestedMode === "start" || requestedMode === "dev") {
    return requestedMode;
  }
  const buildIdPath = path.join(PROJECT_ROOT, ".next", "BUILD_ID");
  if (!fs.existsSync(buildIdPath)) {
    return "dev";
  }
  const buildMtime = fs.statSync(buildIdPath).mtimeMs;
  const srcMtime = getNewestMtimeInDir(path.join(PROJECT_ROOT, "src"));
  const pkgMtime = getFileSnapshot(path.join(PROJECT_ROOT, "package.json")).mtimeMs;
  const cfgMtime = getFileSnapshot(path.join(PROJECT_ROOT, "next.config.ts")).mtimeMs;
  const newestInput = Math.max(srcMtime, pkgMtime, cfgMtime);
  return buildMtime >= newestInput ? "start" : "dev";
}

export function buildChildEnv({ dbUrl, mode = "dev", extraEnv = {} }) {
  const env = { ...process.env };
  env.DATABASE_URL = dbUrl;
  env.AUTH_SECRET = process.env.AUTH_SECRET || DEFAULT_AUTH_SECRET;
  env.NODE_ENV = mode === "start" ? "production" : "development";
  // Disable Next telemetry & interactive prompts
  env.NEXT_TELEMETRY_DISABLED = "1";
  for (const [k, v] of Object.entries(extraEnv)) {
    if (v === undefined) delete env[k];
    else env[k] = v;
  }
  return env;
}

export function seedDatabase(dbUrl, { reset = false, extraEnv = {} } = {}) {
  const tsxCli = path.join(PROJECT_ROOT, "node_modules", "tsx", "dist", "cli.mjs");
  if (!fs.existsSync(tsxCli)) {
    throw new Error(`Missing tsx CLI at ${tsxCli}`);
  }
  const args = [tsxCli, path.join(PROJECT_ROOT, "src", "db", "seed.ts")];
  if (reset) args.push("--reset");

  const env = buildChildEnv({ dbUrl, mode: "development", extraEnv });
  const result = spawnSync(process.execPath, args, {
    cwd: PROJECT_ROOT,
    env,
    encoding: "utf8",
    stdio: "pipe",
  });

  if (result.status !== 0) {
    throw new Error(
      `seedDatabase failed (exit ${result.status}):\nSTDOUT:\n${result.stdout || ""}\nSTDERR:\n${result.stderr || ""}`
    );
  }
  return {
    stdout: result.stdout || "",
    stderr: result.stderr || "",
  };
}

export function killProcessTree(pid) {
  if (!pid) return;
  try {
    if (process.platform === "win32") {
      execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      try {
        process.kill(-pid, "SIGTERM");
      } catch {
        process.kill(pid, "SIGKILL");
      }
    }
  } catch {
    // Process already exited
  }
}

export async function startServer({ port = 3100, mode = "auto", dbUrl, timeoutMs = 90000 }) {
  const resolvedMode = resolveServerMode(mode);
  const nextBin = path.join(PROJECT_ROOT, "node_modules", "next", "dist", "bin", "next");
  if (!fs.existsSync(nextBin)) {
    throw new Error(`Missing Next.js binary at ${nextBin}`);
  }

  const args = [nextBin, resolvedMode === "start" ? "start" : "dev"];
  if (resolvedMode === "dev") {
    args.push("--turbopack");
  }
  args.push("-p", String(port), "-H", "localhost");

  const env = buildChildEnv({ dbUrl, mode: resolvedMode });
  const outputTail = [];
  const pushTail = (chunk) => {
    const lines = String(chunk).split(/\r?\n/).filter(Boolean);
    outputTail.push(...lines);
    if (outputTail.length > 80) {
      outputTail.splice(0, outputTail.length - 80);
    }
  };

  const child = spawn(process.execPath, args, {
    cwd: PROJECT_ROOT,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    detached: process.platform !== "win32",
  });

  child.stdout?.on("data", pushTail);
  child.stderr?.on("data", pushTail);

  const baseUrl = `http://localhost:${port}`;
  const startTime = Date.now();
  let ready = false;
  let lastError = "";

  while (Date.now() - startTime < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(
        `Next.js server exited prematurely with code ${child.exitCode}.\nLogs:\n${outputTail.join("\n")}`
      );
    }
    for (const probePath of ["/api/settings/public", "/api/spaces"]) {
      try {
        const res = await fetch(`${baseUrl}${probePath}`, {
          signal: AbortSignal.timeout(3000),
        });
        if (res.status === 200) {
          ready = true;
          break;
        }
        lastError = `${probePath} returned ${res.status}`;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }
    if (ready) break;
    await new Promise((r) => setTimeout(r, 500));
  }

  if (!ready) {
    killProcessTree(child.pid);
    throw new Error(
      `Next.js server did not become ready at ${baseUrl} within ${timeoutMs}ms (${lastError}).\nLogs:\n${outputTail.join("\n")}`
    );
  }

  return {
    baseUrl,
    mode: resolvedMode,
    child,
    async stop() {
      if (child.exitCode === null) {
        killProcessTree(child.pid);
        await new Promise((r) => setTimeout(r, 350));
      }
    },
  };
}
