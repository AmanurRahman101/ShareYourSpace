import path from "node:path";
import assert from "node:assert/strict";
import { PROJECT_ROOT } from "./lib/fixtures.mjs";
import {
  parseCliArgs,
  createTempWorkspace,
  seedDatabase,
  startServer,
  getFileSnapshot,
  resolveServerMode,
} from "./lib/env.mjs";
import { probePlaywright } from "./lib/browser.mjs";
import { discoverSuites, groupSuitesByTier, runSuiteFiles } from "./lib/runner.mjs";

function printHelp() {
  console.log(`ShareYourSpace E2E Runner
Usage: node tests/run-e2e.mjs [options]

Options:
  --tier=1|2|3|4|all   Select tier to execute (default: all)
  --api-only           Run API/contract .test.mjs suites only
  --ui-only            Run Playwright .ui.mjs suites only
  --dry-run            Probe isolated DB seed + Playwright launch + list inventory
  --base-url=<url>     Target an already-running server (skips local server spawn)
  --use-env-base-url   Opt into targeting ambient E2E_BASE_URL (skips local server spawn)
  --mode=auto|start|dev Server mode (default: auto; checks .next/BUILD_ID freshness)
  --port=<port>        Local server port (default: 3100; integer 1..65535)
  --keep-tmp           Preserve temporary DB directory on exit
  --seed-external      Seed DB even when --base-url is supplied (requires DATABASE_URL)
`);
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  const prodDbPath = path.join(PROJECT_ROOT, "data", "shareyourspace.db");
  const prodDbBefore = getFileSnapshot(prodDbPath);

  const suites = discoverSuites({
    tier: opts.tier,
    apiOnly: opts.apiOnly,
    uiOnly: opts.uiOnly,
  });

  if (suites.length === 0) {
    console.error("No test suites matched the selected filters.");
    process.exit(1);
  }

  const byTier = groupSuitesByTier(suites);
  console.log("=== ShareYourSpace E2E Inventory ===");
  let totalDeclared = 0;
  for (const [tier, tierSuites] of byTier.entries()) {
    const count = tierSuites.reduce((acc, s) => acc + s.declaredTests, 0);
    totalDeclared += count;
    console.log(`  ${tier}: ${tierSuites.length} suite files, ${count} declared test cases`);
    for (const s of tierSuites) {
      console.log(`    - [${s.kind.toUpperCase()}] ${s.relPath} (${s.declaredTests} cases)`);
    }
  }
  console.log(`  TOTAL: ${suites.length} files, ${totalDeclared} declared test cases`);

  if (opts.dryRun) {
    console.log("\n=== Dry-Run Verification Probes ===");
    const ws = createTempWorkspace("sys-e2e-dry-");
    try {
      const seedRes = seedDatabase(ws.dbUrl, { reset: true });
      console.log(`[PASS] Isolated DB seed succeeded at ${ws.dbUrl}`);
      if (seedRes.stdout.trim()) console.log(`       ${seedRes.stdout.trim()}`);

      const pwProbe = await probePlaywright();
      console.log(`[PASS] Playwright Chromium launch succeeded (${pwProbe.executablePath})`);

      const prodDbAfter = getFileSnapshot(prodDbPath);
      assert.deepEqual(
        prodDbAfter,
        prodDbBefore,
        "data/shareyourspace.db was modified during dry-run!"
      );
      console.log("[PASS] data/shareyourspace.db untouched invariant verified");
      console.log(`[INFO] Resolved server mode for --mode=${opts.mode}: ${resolveServerMode(opts.mode)}`);
    } finally {
      if (!opts.keepTmp) ws.cleanup();
      else console.log(`[INFO] Retained temp dir: ${ws.tmpDir}`);
    }
    process.exit(0);
  }

  let workspace = null;
  let server = null;
  let baseUrl = opts.baseUrl;
  let dbUrl = process.env.DATABASE_URL || "";

  const handleSignal = async (sig) => {
    console.error(`\nReceived ${sig}, tearing down E2E harness...`);
    try {
      if (server) await server.stop();
    } finally {
      if (workspace && !opts.keepTmp) workspace.cleanup();
    }
    process.exit(1);
  };

  process.on("SIGINT", () => void handleSignal("SIGINT"));
  process.on("SIGTERM", () => void handleSignal("SIGTERM"));

  let allPassed = true;
  try {
    if (!baseUrl) {
      workspace = createTempWorkspace("sys-e2e-");
      dbUrl = workspace.dbUrl;
      console.log(`\n[SETUP] Isolated DB: ${dbUrl}`);
      const seedOut = seedDatabase(dbUrl, { reset: true });
      if (seedOut.stdout.trim()) console.log(`[SETUP] ${seedOut.stdout.trim()}`);

      console.log(`[SETUP] Starting Next.js (${opts.mode} -> ${resolveServerMode(opts.mode)}) on port ${opts.port}...`);
      server = await startServer({
        port: opts.port,
        mode: opts.mode,
        dbUrl,
      });
      baseUrl = server.baseUrl;
      console.log(`[SETUP] Server ready at ${baseUrl} (mode=${server.mode})`);
    } else {
      console.log(`\n[SETUP] Using external target ${baseUrl}`);
      if (opts.seedExternal && dbUrl) {
        seedDatabase(dbUrl, { reset: true });
      }
    }

    const tierList = Array.from(byTier.entries());
    for (let i = 0; i < tierList.length; i++) {
      const [tierName, tierSuites] = tierList[i];
      // Reset isolated DB cleanly before each tier after the first so no cross-tier mutations leak
      if (i > 0 && workspace) {
        console.log(`\n[SETUP] Re-seeding isolated DB before ${tierName}...`);
        seedDatabase(dbUrl, { reset: true });
      }

      console.log(`\n=== Running ${tierName.toUpperCase()} (${tierSuites.length} suites) ===`);
      const res = runSuiteFiles(
        tierSuites.map((s) => s.path),
        {
          baseUrl,
          dbUrl,
          tmpDir: workspace?.tmpDir || "",
        }
      );
      if (!res.passed) {
        allPassed = false;
        console.error(`[FAIL] ${tierName.toUpperCase()} exited with status ${res.status}`);
      } else {
        console.log(`[PASS] ${tierName.toUpperCase()} passed`);
      }
    }

    const prodDbAfter = getFileSnapshot(prodDbPath);
    if (
      prodDbAfter.exists !== prodDbBefore.exists ||
      prodDbAfter.size !== prodDbBefore.size ||
      prodDbAfter.mtimeMs !== prodDbBefore.mtimeMs
    ) {
      console.error("[FAIL] data/shareyourspace.db was modified during E2E execution!");
      allPassed = false;
    } else {
      console.log("\n[PASS] data/shareyourspace.db untouched invariant verified");
    }
  } finally {
    if (server) {
      await server.stop();
    }
    if (workspace) {
      if (!opts.keepTmp) {
        workspace.cleanup();
      } else {
        console.log(`[INFO] Retained temp workspace: ${workspace.tmpDir}`);
      }
    }
  }

  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error("E2E runner fatal error:", err);
  process.exit(1);
});
