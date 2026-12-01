import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { SignJWT } from "jose";
import {
  DEFAULT_SETTINGS,
  PROJECT_ROOT,
  SEEDED_DEALS,
  SEEDED_SPACES,
  SEEDED_USERS,
  makeValidSpacePayload,
} from "../lib/fixtures.mjs";
import {
  DEFAULT_AUTH_SECRET,
  buildChildEnv,
  createTempWorkspace,
  getFileSnapshot,
  seedDatabase,
  toSqliteFileUrl,
} from "../lib/env.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

function runTsxEval(code, dbUrl) {
  const tsxCli = path.join(PROJECT_ROOT, "node_modules", "tsx", "dist", "cli.mjs");
  return spawnSync(process.execPath, [tsxCli, "-e", code], {
    cwd: PROJECT_ROOT,
    env: buildChildEnv({ dbUrl, mode: "development" }),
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

describe("Tier 2 — F1–F6: Security, Migration, RBAC & Validation Boundaries", () => {
  // --- F1 Boundaries (5 cases) ---
  test("T2-F1.1: Invalid DATABASE_URL fails cleanly without modifying data/shareyourspace.db", () => {
    const prodDb = path.join(PROJECT_ROOT, "data", "shareyourspace.db");
    const before = getFileSnapshot(prodDb);
    const badUrl = toSqliteFileUrl(path.join(PROJECT_ROOT, "nonexistent_dir_xyz_999", "bad.db"));
    const res = runTsxEval(
      `import { createClient } from "@libsql/client";
       import { ensureSchema } from "./src/db/migrate";
       (async () => {
         const c = createClient({ url: process.env.DATABASE_URL! });
         try { await ensureSchema(c); } finally { c.close(); }
       })().then(() => process.exit(0)).catch(() => process.exit(2));`,
      badUrl
    );
    assert.notEqual(res.status, 0, "Invalid explicit DATABASE_URL must fail rather than silently falling back");
    const after = getFileSnapshot(prodDb);
    assert.deepEqual(after, before);
  });

  test("T2-F1.2: Seed idempotency without --reset does not duplicate users, spaces, or settings", () => {
    const ws = createTempWorkspace("sys-t2-f1-idem-");
    try {
      seedDatabase(ws.dbUrl, { reset: true });
      seedDatabase(ws.dbUrl, { reset: false });
      const counts = queryJson(
        ws.dbUrl,
        `const users = Number((await client.execute("SELECT COUNT(*) AS c FROM users")).rows[0].c);
         const spaces = Number((await client.execute("SELECT COUNT(*) AS c FROM spaces")).rows[0].c);
         const settings = Number((await client.execute("SELECT COUNT(*) AS c FROM platform_settings")).rows[0].c);
         console.log(JSON.stringify({ users, spaces, settings }));`
      );
      assert.deepEqual(counts, { users: 4, spaces: 16, settings: 6 });
    } finally {
      ws.cleanup();
    }
  });

  test("T2-F1.3: ensureSchema() preserves existing custom platform_settings & non-seed rows", () => {
    const ws = createTempWorkspace("sys-t2-f1-preserve-");
    try {
      seedDatabase(ws.dbUrl, { reset: true });
      queryJson(
        ws.dbUrl,
        `await client.execute("UPDATE platform_settings SET value = '9876' WHERE key = 'featured_boost_price_bdt'");
         console.log("null");`
      );

      const res = runTsxEval(
        `import { createClient } from "@libsql/client";
         import { ensureSchema } from "./src/db/migrate";
         (async () => {
           const c = createClient({ url: process.env.DATABASE_URL! });
           try { await ensureSchema(c); } finally { c.close(); }
         })().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });`,
        ws.dbUrl
      );
      assert.equal(res.status, 0);

      const val = queryJson(
        ws.dbUrl,
        `const row = await client.execute("SELECT value FROM platform_settings WHERE key = 'featured_boost_price_bdt'");
         console.log(JSON.stringify(String(row.rows[0].value)));`
      );
      assert.equal(val, "9876");
    } finally {
      ws.cleanup();
    }
  });

  test("T2-F1.4: Empty platform_settings table recovers baseline defaults via settings service", () => {
    const ws = createTempWorkspace("sys-t2-f1-defaults-");
    try {
      seedDatabase(ws.dbUrl, { reset: true });
      queryJson(ws.dbUrl, `await client.execute("DELETE FROM platform_settings"); console.log("null");`);

      const res = runTsxEval(
        `import { getPlatformSettings } from "./src/modules/settings/service";
         getPlatformSettings().then((s) => { console.log(JSON.stringify(s)); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });`,
        ws.dbUrl
      );
      assert.equal(res.status, 0, `getPlatformSettings failed: ${res.stderr}`);
      const parsed = JSON.parse(res.stdout.trim().split(/\r?\n/).pop());
      assert.equal(parsed.featured_boost_price_bdt, DEFAULT_SETTINGS.featured_boost_price_bdt);
      assert.equal(parsed.escrow_fee_pct, DEFAULT_SETTINGS.escrow_fee_pct);
    } finally {
      ws.cleanup();
    }
  });

  test("T2-F1.5: Windows temp DB path containing spaces resolves cleanly via file: URI", () => {
    const ws = createTempWorkspace("sys e2e spaces ");
    try {
      seedDatabase(ws.dbUrl, { reset: true });
      assert.equal(fs.existsSync(ws.dbPath), true);
    } finally {
      ws.cleanup();
    }
  });

  // --- F2 Boundaries (5 cases) ---
  test("T2-F2.1: Tampered JWT signature in sys_session is rejected (401 / user: null)", async () => {
    const client = createHttpClient();
    await loginAs(client, "BUYER");
    const token = client.getCookie("sys_session");
    assert.ok(token);
    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.invalidsignatureXYZ`;
    client.setCookie("sys_session", tampered);

    const me = await client.get("/api/auth/me");
    assert.equal(me.data?.user, null);
    const prof = await client.get("/api/account/profile");
    assert.equal(prof.status, 401);
  });

  test("T2-F2.2: Malformed non-JWT string in sys_session is rejected cleanly", async () => {
    const client = createHttpClient();
    client.setCookie("sys_session", "not-a-valid-jwt-at-all");

    const me = await client.get("/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.data?.user, null);
    const adminRes = await client.get("/api/admin/overview");
    assert.equal(adminRes.status, 401);
  });

  test("T2-F2.3: Expired JWT in sys_session is rejected cleanly", async () => {
    const secret = new TextEncoder().encode(process.env.AUTH_SECRET || DEFAULT_AUTH_SECRET);
    const expiredJwt = await new SignJWT({
      userId: SEEDED_USERS.BUYER.id,
      email: SEEDED_USERS.BUYER.email,
      role: "BUYER",
      tokenVersion: 1,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(secret);

    const client = createHttpClient();
    client.setCookie("sys_session", expiredJwt);
    const me = await client.get("/api/auth/me");
    assert.equal(me.data?.user, null);
    const prof = await client.get("/api/account/profile");
    assert.equal(prof.status, 401);
  });

  test("T2-F2.4: Validly signed JWT referencing nonexistent userId is rejected", async () => {
    const secret = new TextEncoder().encode(process.env.AUTH_SECRET || DEFAULT_AUTH_SECRET);
    const ghostJwt = await new SignJWT({
      userId: "usr-deleted-ghost-999",
      email: "ghost@example.com",
      role: "ADMIN",
      tokenVersion: 1,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("2h")
      .sign(secret);

    const client = createHttpClient();
    client.setCookie("sys_session", ghostJwt);
    const me = await client.get("/api/auth/me");
    assert.equal(me.data?.user, null);
    const adminRes = await client.get("/api/admin/overview");
    assert.equal(adminRes.status, 401);
  });

  test("T2-F2.5: Suspended user attempting POST /api/auth/login receives 403 and no cookie", async () => {
    const target = createHttpClient();
    const { user, email, password } = await registerUser(target, { role: "BUYER" });
    await target.post("/api/auth/logout", {});

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    await admin.patch(`/api/admin/users/${user.id}`, { status: "SUSPENDED" });

    const loginRes = await target.post("/api/auth/login", { email, password });
    assert.equal(loginRes.status, 403);
    assert.equal(target.getCookie("sys_session"), null);
  });

  // --- F3 Boundaries (6 cases) ---
  test("T2-F3.1: Unauthenticated PATCH /api/spaces/[id] returns 401", async () => {
    const anon = createHttpClient();
    const res = await anon.patch(`/api/spaces/${SEEDED_SPACES.GULSHAN_CREST.id}`, { title: "Blocked" });
    assert.equal(res.status, 401);
  });

  test("T2-F3.2: Unauthenticated POST /api/deals/[id] returns 401", async () => {
    const anon = createHttpClient();
    const res = await anon.post(`/api/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`, {
      action: "SEND_MESSAGE",
      message: "Unauth",
    });
    assert.equal(res.status, 401);
  });

  test("T2-F3.3: Unauthenticated PATCH /api/admin/settings returns 401", async () => {
    const anon = createHttpClient();
    const res = await anon.patch("/api/admin/settings", { settings: { escrow_fee_pct: 0.1 } });
    assert.equal(res.status, 401);
  });

  test("T2-F3.4: SELLER and BROKER receive 403 on GET /api/admin/overview", async () => {
    for (const role of ["SELLER", "BROKER"]) {
      const client = createHttpClient();
      await loginAs(client, role);
      const res = await client.get("/api/admin/overview");
      assert.equal(res.status, 403, `Expected 403 for ${role} on /api/admin/overview`);
    }
  });

  test("T2-F3.5: Cross-owner PATCH /api/spaces/[id] by SELLER on BROKER space returns 403", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const res = await seller.patch(`/api/spaces/${SEEDED_SPACES.GAZIPUR_WAREHOUSE.id}`, {
      title: "Cross-owner hijack",
    });
    assert.equal(res.status, 403);
  });

  test("T2-F3.6: Uninvolved freshly registered BUYER cannot read or mutate another buyer's deal", async () => {
    const outsider = createHttpClient();
    await registerUser(outsider, { role: "BUYER" });

    const getRes = await outsider.get(`/api/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`);
    assert.equal(getRes.status, 403);
    const postRes = await outsider.post(`/api/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`, {
      action: "ACCEPT_OFFER",
    });
    assert.equal(postRes.status, 403);
  });

  // --- F4 Boundaries (5 cases) ---
  test("T2-F4.1: POST /api/spaces rejects short title, negative area, or zero price with 400", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");

    const r1 = await seller.post("/api/spaces", makeValidSpacePayload({ title: "Abc" }));
    assert.equal(r1.status, 400);
    const r2 = await seller.post("/api/spaces", makeValidSpacePayload({ totalAreaSqft: -500 }));
    assert.equal(r2.status, 400);
    const r3 = await seller.post("/api/spaces", makeValidSpacePayload({ priceAmountBdt: 0 }));
    assert.equal(r3.status, 400);
  });

  test("T2-F4.2: Owner cannot open a buyer deal room on their own listing (400)", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");

    const res = await seller.post("/api/deals", {
      spaceId: SEEDED_SPACES.GULSHAN_CREST.id,
      requestedSqft: 2000,
      offeredPriceBdt: 200,
    });
    assert.equal(res.status, 400);
  });

  test("T2-F4.3: Invalid deal state transitions (buyer self-accept LOI, close before escrow, mutate cancelled)", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const dRes = await buyer.post("/api/deals", {
      spaceId: SEEDED_SPACES.BANANI_PENTHOUSE.id,
      requestedSqft: 2000,
      offeredPriceBdt: 180,
    });
    assert.equal(dRes.status, 201);
    const dealId = dRes.data.deal.id;

    await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 180 });

    // Buyer cannot accept own LOI
    const buyerAccept = await buyer.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" });
    assert.ok(buyerAccept.status === 400 || buyerAccept.status === 403);

    // Seller cannot CLOSE_DEAL before ESCROW_FUNDED
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const earlyClose = await seller.post(`/api/deals/${dealId}`, { action: "CLOSE_DEAL" });
    assert.equal(earlyClose.status, 400, "CLOSE_DEAL must be rejected before ESCROW_FUNDED");

    // Cancel then attempt mutation -> rejected 400
    await buyer.post(`/api/deals/${dealId}`, { action: "CANCEL_DEAL", message: "Withdrawn" });
    const afterCancel = await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" });
    assert.equal(afterCancel.status, 400, "Cancelled deal must reject further state transitions");
  });

  test("T2-F4.4: Client-tampered boost amount (1 BDT) is rejected or overridden with authoritative setting", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = await seller.post("/api/spaces", makeValidSpacePayload());
    assert.equal(sp.status, 201);

    const res = await seller.post("/api/payments", {
      spaceId: sp.data.space.id,
      paymentType: "LISTING_BOOST",
      method: "BKASH",
      amountBdt: 1,
      payerPhoneOrAccount: "01711000111",
      description: "Tampered 1 BDT boost",
      metadata: { boostTier: "FEATURED" },
    });

    if (res.status === 201) {
      assert.equal(
        res.data?.receipt?.amountBdt,
        DEFAULT_SETTINGS.featured_boost_price_bdt,
        "Server must override tampered amount with authoritative platform setting"
      );
    } else {
      assert.equal(res.status, 400);
    }
  });

  test("T2-F4.5: Invalid payment inputs (<=0 amount, short account, cross-party escrow) rejected", async () => {
    const buyer = createHttpClient();
    await loginAs(buyer, "BUYER");

    const badAmt = await buyer.post("/api/payments", {
      paymentType: "ESCROW_TOKEN",
      dealId: SEEDED_DEALS.ACCEPTED_FLEX.id,
      method: "BKASH",
      amountBdt: -500,
      payerPhoneOrAccount: "01711000111",
      description: "Negative escrow",
    });
    assert.equal(badAmt.status, 400);

    const badAcct = await buyer.post("/api/payments", {
      paymentType: "SUBSCRIPTION",
      method: "NAGAD",
      amountBdt: 4999,
      payerPhoneOrAccount: "123",
      description: "Short phone",
    });
    assert.equal(badAcct.status, 400);

    const outsider = createHttpClient();
    await registerUser(outsider, { role: "BUYER" });
    const hijackEscrow = await outsider.post("/api/payments", {
      paymentType: "ESCROW_TOKEN",
      dealId: SEEDED_DEALS.ACCEPTED_FLEX.id,
      method: "BKASH",
      amountBdt: 50000,
      payerPhoneOrAccount: "01711000111",
      description: "Hijack another buyer deal escrow",
    });
    assert.ok(hijackEscrow.status === 403 || hijackEscrow.status === 400);
  });

  // --- F5 Boundaries (5 cases) ---
  test("T2-F5.1: Lowercase/variant demoRole admin/SUPERADMIN rejected with no session cookie", async () => {
    for (const demoRole of ["admin", "SUPERADMIN"]) {
      const client = createHttpClient();
      const res = await client.post("/api/auth/login", { demoRole });
      assert.ok(res.status === 400 || res.status === 403);
      assert.equal(client.getCookie("sys_session"), null);
    }
  });

  test("T2-F5.2: Admin login with wrong password returns 401", async () => {
    const client = createHttpClient();
    const res = await client.post("/api/auth/login", {
      email: SEEDED_USERS.ADMIN.email,
      password: "WrongPassword!999",
    });
    assert.equal(res.status, 401);
    assert.equal(client.getCookie("sys_session"), null);
  });

  test("T2-F5.3: Registering with ADMIN role variant is rejected", async () => {
    const client = createHttpClient();
    const res = await client.post("/api/auth/register", {
      name: "Admin Backdoor",
      email: `backdoor-${Date.now()}@example.com`,
      phone: "+8801711000333",
      password: "StrongPass!2026",
      role: "ADMIN",
    });
    assert.ok(res.status === 400 || res.status === 403);
  });

  test("T2-F5.4: Onboarding with ADMIN role is rejected", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });
    const res = await client.post("/api/account/onboarding", { role: "ADMIN" });
    assert.ok(res.status === 400 || res.status === 403);
  });

  test("T2-F5.5: Legacy PATCH /api/admin/overview enforces 401 unauth, 403 BUYER, 400 invalid payload", async () => {
    const anon = createHttpClient();
    const rUnauth = await anon.patch("/api/admin/overview", { key: "escrow_fee_pct", value: "2.0" });
    assert.equal(rUnauth.status, 401);

    const buyer = createHttpClient();
    await loginAs(buyer, "BUYER");
    const rBuyer = await buyer.patch("/api/admin/overview", { key: "escrow_fee_pct", value: "2.0" });
    assert.equal(rBuyer.status, 403);

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const rBad = await admin.patch("/api/admin/overview", { invalidField: true });
    assert.equal(rBad.status, 400);
  });

  // --- F6 Boundaries (5 cases) ---
  test("T2-F6.1: docs/ARCHITECTURE.md contains zero hardcoded signing keys or private secrets", () => {
    const content = fs.readFileSync(path.join(PROJECT_ROOT, "docs", "ARCHITECTURE.md"), "utf8");
    assert.equal(/-----BEGIN (RSA|EC|PRIVATE) KEY-----/.test(content), false);
    assert.equal(/sk_live_[a-zA-Z0-9]+/.test(content), false);
  });

  test("T2-F6.2: docs/ARCHITECTURE.md covers error handling and production readiness", () => {
    const content = fs.readFileSync(path.join(PROJECT_ROOT, "docs", "ARCHITECTURE.md"), "utf8");
    assert.match(content, /error/i);
    assert.match(content, /production/i);
  });

  test("T2-F6.3: docs/ARCHITECTURE.md does not endorse 1-click admin login or demo admin bypass", () => {
    const content = fs.readFileSync(path.join(PROJECT_ROOT, "docs", "ARCHITECTURE.md"), "utf8");
    assert.equal(/enable 1-click admin/i.test(content), false);
    assert.match(content, /admin|RBAC/i);
  });

  test("T2-F6.4: docs/ARCHITECTURE.md documents both local SQLite and remote DATABASE_URL", () => {
    const content = fs.readFileSync(path.join(PROJECT_ROOT, "docs", "ARCHITECTURE.md"), "utf8");
    assert.match(content, /shareyourspace\.db|local SQLite/i);
    assert.match(content, /DATABASE_URL/);
  });

  test("T2-F6.5: docs/ARCHITECTURE.md uses clean markdown headings", () => {
    const content = fs.readFileSync(path.join(PROJECT_ROOT, "docs", "ARCHITECTURE.md"), "utf8");
    assert.match(content, /^#\s+/m);
    assert.match(content, /^##\s+/m);
  });
});
