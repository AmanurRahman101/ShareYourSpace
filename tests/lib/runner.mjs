import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PROJECT_ROOT } from "./fixtures.mjs";

const TESTS_ROOT = path.join(PROJECT_ROOT, "tests");

export function discoverSuites({ tier = "all", apiOnly = false, uiOnly = false } = {}) {
  const tierNames = tier === "all" ? ["tier1", "tier2", "tier3", "tier4"] : [`tier${tier}`];
  const suites = [];

  for (const tierName of tierNames) {
    const dir = path.join(TESTS_ROOT, tierName);
    if (!fs.existsSync(dir)) continue;

    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".test.mjs") || f.endsWith(".ui.mjs"))
      .sort();

    for (const file of files) {
      const isUi = file.endsWith(".ui.mjs");
      if (apiOnly && isUi) continue;
      if (uiOnly && !isUi) continue;

      const fullPath = path.join(dir, file);
      const content = fs.readFileSync(fullPath, "utf8");
      const caseMatches = content.match(/^\s*(?:test|it)\s*\(/gm) || [];
      suites.push({
        tier: tierName,
        name: file,
        kind: isUi ? "ui" : "api",
        path: fullPath,
        relPath: path.relative(PROJECT_ROOT, fullPath).replace(/\\/g, "/"),
        declaredTests: caseMatches.length,
      });
    }
  }

  return suites;
}

export function groupSuitesByTier(suites) {
  const grouped = new Map();
  for (const s of suites) {
    if (!grouped.has(s.tier)) grouped.set(s.tier, []);
    grouped.get(s.tier).push(s);
  }
  return grouped;
}

export function runSuiteFiles(files, { baseUrl, dbUrl, tmpDir, extraEnv = {} }) {
  if (files.length === 0) return { status: 0, passed: true };

  const env = {
    ...process.env,
    E2E_BASE_URL: baseUrl,
    DATABASE_URL: dbUrl || process.env.DATABASE_URL || "",
    E2E_TMP_DIR: tmpDir || "",
    ...extraEnv,
  };

  const result = spawnSync(
    process.execPath,
    ["--test", "--test-concurrency=1", "--test-reporter=spec", ...files],
    {
      cwd: PROJECT_ROOT,
      env,
      stdio: "inherit",
    }
  );

  return {
    status: result.status ?? 1,
    passed: result.status === 0,
  };
}
