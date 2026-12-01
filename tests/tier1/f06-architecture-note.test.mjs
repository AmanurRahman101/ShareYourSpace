import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PROJECT_ROOT } from "../lib/fixtures.mjs";

const ARCH_DOC = path.join(PROJECT_ROOT, "docs", "ARCHITECTURE.md");

describe("Tier 1 — F6: Architecture Audit Note", () => {
  test("F6.1: docs/ARCHITECTURE.md exists and has substantial content", () => {
    assert.equal(fs.existsSync(ARCH_DOC), true, "Expected docs/ARCHITECTURE.md to exist");
    const content = fs.readFileSync(ARCH_DOC, "utf8");
    assert.ok(content.trim().length > 500, "docs/ARCHITECTURE.md must be a substantive architectural note (>500 chars)");
  });

  test("F6.2: Documents authentication & session hardening (AUTH_SECRET, tokenVersion, httpOnly JWT)", () => {
    const content = fs.readFileSync(ARCH_DOC, "utf8");
    assert.match(content, /AUTH_SECRET/i);
    assert.match(content, /tokenVersion|token_version/i);
    assert.match(content, /httpOnly|JWT|session/i);
  });

  test("F6.3: Documents route protection & server-side RBAC (middleware, 401/403, ownership)", () => {
    const content = fs.readFileSync(ARCH_DOC, "utf8");
    assert.match(content, /middleware/i);
    assert.match(content, /401/);
    assert.match(content, /403/);
    assert.match(content, /RBAC|role|ownership/i);
  });

  test("F6.4: Documents database strategy (DATABASE_URL, SQLite, ensureSchema)", () => {
    const content = fs.readFileSync(ARCH_DOC, "utf8");
    assert.match(content, /DATABASE_URL/);
    assert.match(content, /SQLite|libsql/i);
    assert.match(content, /ensureSchema|migration|migrate/i);
  });

  test("F6.5: Documents input validation, deal state machine & server-authoritative payments", () => {
    const content = fs.readFileSync(ARCH_DOC, "utf8");
    assert.match(content, /Zod|validation/i);
    assert.match(content, /deal|state machine/i);
    assert.match(content, /payment|escrow|platform_settings/i);
  });
});
