import { describe, test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PROJECT_ROOT } from "../lib/fixtures.mjs";
import {
  buildChildEnv,
  createTempWorkspace,
  getFileSnapshot,
  seedDatabase,
} from "../lib/env.mjs";

function runTsxEval(code, dbUrl) {
  const tsxCli = path.join(PROJECT_ROOT, "node_modules", "tsx", "dist", "cli.mjs");
  const env = buildChildEnv({ dbUrl, mode: "development" });
  return spawnSync(process.execPath, [tsxCli, "-e", code], {
    cwd: PROJECT_ROOT,
    env,
    encoding: "utf8",
    stdio: "pipe",
  });
}

function queryJson(dbUrl, asyncBody) {
  const code = `
    import { createClient } from "@libsql/client";
    (async () => {
      const client = createClient({ url: process.env.DATABASE_URL! });
      try {
        ${asyncBody}
      } finally {
        client.close();
      }
    })().catch((e) => { console.error(e); process.exit(1); });
  `;
  const res = runTsxEval(code, dbUrl);
  assert.equal(res.status, 0, `SQLite probe failed: ${res.stderr}\n${res.stdout}`);
  const lines = res.stdout.trim().split(/\r?\n/).filter(Boolean);
  return lines.length > 0 ? JSON.parse(lines[lines.length - 1]) : null;
}

describe("Tier 1 — F1: Dual-DB & Idempotent Migration", () => {
  test("F1.1: Fresh isolated SQLite seed creates all required tables", () => {
    const ws = createTempWorkspace("sys-f01-fresh-");
    try {
      seedDatabase(ws.dbUrl, { reset: true });
      const tables = queryJson(
        ws.dbUrl,
        `const r = await client.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
         console.log(JSON.stringify(r.rows.map((x) => String(x.name))));`
      );
      for (const required of [
        "users",
        "spaces",
        "saved_spaces",
        "deals",
        "deal_messages",
        "payments",
        "platform_settings",
        "password_reset_tokens",
        "admin_audit_logs",
      ]) {
        assert.ok(tables.includes(required), `Missing required table "${required}" in ${JSON.stringify(tables)}`);
      }
    } finally {
      ws.cleanup();
    }
  });

  test("F1.2: Legacy SQLite schema missing M1 columns upgrades via ensureSchema() without losing existing rows", () => {
    const ws = createTempWorkspace("sys-f01-legacy-");
    try {
      queryJson(
        ws.dbUrl,
        `await client.execute(\`
           CREATE TABLE users (
             id TEXT PRIMARY KEY,
             name TEXT NOT NULL,
             email TEXT NOT NULL UNIQUE,
             phone TEXT NOT NULL,
             password_hash TEXT NOT NULL,
             role TEXT NOT NULL DEFAULT 'BUYER',
             company_name TEXT,
             trade_license_no TEXT,
             nid_verified INTEGER NOT NULL DEFAULT 0,
             subscription_tier TEXT NOT NULL DEFAULT 'FREE',
             avatar_color TEXT NOT NULL DEFAULT '#059669',
             bio TEXT,
             created_at TEXT NOT NULL
           )
         \`);
         await client.execute({
           sql: "INSERT INTO users (id, name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
           args: ["usr-legacy-1", "Legacy User", "legacy@example.com", "+8801711000000", "hashed", "BUYER", "2026-01-01T00:00:00.000Z"]
         });
         console.log("null");`
      );

      const migRes = runTsxEval(
        `import { createClient } from "@libsql/client";
         import { ensureSchema } from "./src/db/migrate";
         (async () => {
           const c = createClient({ url: process.env.DATABASE_URL! });
           try { await ensureSchema(c); } finally { c.close(); }
         })().catch((e) => { console.error(e); process.exit(1); });`,
        ws.dbUrl
      );
      assert.equal(migRes.status, 0, `ensureSchema() failed on legacy DB: ${migRes.stderr}`);

      const result = queryJson(
        ws.dbUrl,
        `const info = await client.execute("PRAGMA table_info('users')");
         const cols = info.rows.map((r) => String(r.name));
         const existing = await client.execute("SELECT id, email, status, token_version FROM users WHERE id='usr-legacy-1'");
         console.log(JSON.stringify({ cols, rows: existing.rows }));`
      );

      for (const col of [
        "status",
        "token_version",
        "kyc_status",
        "kyc_notes",
        "nid_number",
        "onboarding_completed",
      ]) {
        assert.ok(result.cols.includes(col), `Expected upgraded column "${col}" on users table`);
      }
      assert.equal(result.rows.length, 1, "Legacy user row must be preserved after migration");
      assert.equal(String(result.rows[0].email), "legacy@example.com");
    } finally {
      ws.cleanup();
    }
  });

  test("F1.3: ensureSchema() is idempotent across repeated executions", () => {
    const ws = createTempWorkspace("sys-f01-idempotent-");
    try {
      seedDatabase(ws.dbUrl, { reset: true });
      for (let i = 0; i < 2; i++) {
        const res = runTsxEval(
          `import { createClient } from "@libsql/client";
           import { ensureSchema } from "./src/db/migrate";
           (async () => {
             const c = createClient({ url: process.env.DATABASE_URL! });
             try { await ensureSchema(c); } finally { c.close(); }
           })().catch((e) => { console.error(e); process.exit(1); });`,
          ws.dbUrl
        );
        assert.equal(res.status, 0, `Repeated ensureSchema() run #${i + 1} failed: ${res.stderr}`);
      }
      const count = queryJson(
        ws.dbUrl,
        `const r = await client.execute("SELECT COUNT(*) AS cnt FROM users");
         console.log(JSON.stringify(Number(r.rows[0].cnt)));`
      );
      assert.equal(count, 4);
    } finally {
      ws.cleanup();
    }
  });

  test("F1.4: seed.ts --reset restores exact baseline counts cleanly", () => {
    const ws = createTempWorkspace("sys-f01-reset-");
    try {
      seedDatabase(ws.dbUrl, { reset: true });
      queryJson(
        ws.dbUrl,
        `await client.execute("INSERT INTO platform_settings (key, value, updated_at) VALUES ('extra_temp_key', '999', '2026-01-01T00:00:00Z')");
         console.log("null");`
      );

      seedDatabase(ws.dbUrl, { reset: true });
      const counts = queryJson(
        ws.dbUrl,
        `const users = Number((await client.execute("SELECT COUNT(*) AS c FROM users")).rows[0].c);
         const spaces = Number((await client.execute("SELECT COUNT(*) AS c FROM spaces")).rows[0].c);
         const deals = Number((await client.execute("SELECT COUNT(*) AS c FROM deals")).rows[0].c);
         const payments = Number((await client.execute("SELECT COUNT(*) AS c FROM payments")).rows[0].c);
         const settings = Number((await client.execute("SELECT COUNT(*) AS c FROM platform_settings")).rows[0].c);
         console.log(JSON.stringify({ users, spaces, deals, payments, settings }));`
      );
      assert.deepEqual(counts, { users: 4, spaces: 16, deals: 2, payments: 4, settings: 6 });
    } finally {
      ws.cleanup();
    }
  });

  test("F1.5: Production data/shareyourspace.db remains untouched during isolated DATABASE_URL operations", () => {
    const prodDb = path.join(PROJECT_ROOT, "data", "shareyourspace.db");
    const before = getFileSnapshot(prodDb);
    const ws = createTempWorkspace("sys-f01-untouched-");
    try {
      seedDatabase(ws.dbUrl, { reset: true });
      const after = getFileSnapshot(prodDb);
      assert.deepEqual(after, before, "data/shareyourspace.db must not be touched by isolated DATABASE_URL runs");
    } finally {
      ws.cleanup();
    }
  });
});
