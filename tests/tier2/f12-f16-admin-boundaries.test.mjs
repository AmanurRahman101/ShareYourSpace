import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  SEEDED_DEALS,
  SEEDED_SPACES,
  SEEDED_USERS,
  makeValidSpacePayload,
} from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 2 — F12–F16: Admin Console, Deal Oversight, Ledger & Settings Boundaries", () => {
  after(async () => {
    const admin = createHttpClient();
    try {
      await loginAs(admin, "ADMIN");
      await admin.patch("/api/admin/settings", { settings: DEFAULT_SETTINGS });
    } catch {
      // ignore
    }
  });

  // --- F12 Boundaries (5 cases) ---
  test("T2-F12.1: PATCH /api/admin/spaces/[nonexistent] returns 404", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch("/api/admin/spaces/spc-nonexistent-999", {
      verificationStatus: "VERIFIED",
    });
    assert.equal(res.status, 404);
  });

  test("T2-F12.2: PATCH /api/admin/spaces/[id] rejects invalid verificationStatus with 400", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/spaces/${SEEDED_SPACES.NARAYANGANJ_INDUSTRIAL.id}`, {
      verificationStatus: "HACKED_STATUS",
    });
    assert.equal(res.status, 400);
  });

  test("T2-F12.3: Rejecting space audit without notes updates or rejects deterministically in admin overview", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const spaceId = SEEDED_SPACES.SYLHET_RETAIL.id;
    const res = await admin.patch(`/api/admin/spaces/${spaceId}`, {
      verificationStatus: "REJECTED",
      verificationNotes: "",
    });
    assert.ok(res.status === 400 || res.status === 200, `Expected 400 or 200, got ${res.status}`);

    const ov = await admin.get("/api/admin/overview");
    assert.equal(ov.status, 200);
    const updated = (ov.data?.spaces || []).find((s) => s.id === spaceId);
    assert.ok(updated, "Expected Sylhet space in /api/admin/overview");
    if (res.status === 200) {
      assert.equal(res.data?.space?.verificationStatus, "REJECTED");
      assert.equal(updated.verificationStatus, "REJECTED");
    } else {
      assert.equal(updated.verificationStatus, "PENDING_AUDIT");
    }
  });

  test("T2-F12.4: Non-admin BROKER cannot self-verify own space via PATCH /api/spaces/[id]", async () => {
    const broker = createHttpClient();
    await loginAs(broker, "BROKER");

    const spRes = await broker.post("/api/spaces", makeValidSpacePayload());
    assert.equal(spRes.status, 201);
    const spaceId = spRes.data.space.id;

    const patchRes = await broker.patch(`/api/spaces/${spaceId}`, {
      verificationStatus: "VERIFIED",
      boostTier: "SIGNATURE",
    });
    assert.ok([200, 400, 403].includes(patchRes.status));

    const check = await broker.get(`/api/spaces/${spaceId}`);
    assert.notEqual(
      check.data?.space?.verificationStatus,
      "VERIFIED",
      "Non-admin owner must never be able to self-verify a space"
    );
    assert.notEqual(
      check.data?.space?.boostTier,
      "SIGNATURE",
      "Non-admin owner must never be able to self-grant SIGNATURE boost without payment"
    );
  });

  test("T2-F12.5: PATCH /api/admin/spaces/[id] rejects invalid status or boostTier with 400", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/spaces/${SEEDED_SPACES.GULSHAN_CREST.id}`, {
      status: "DELETED_BY_HACK",
      boostTier: "ULTRA_MEGA",
    });
    assert.equal(res.status, 400);
  });

  // --- F13 Boundaries (5 cases) ---
  test("T2-F13.1: Self-demotion guard prevents admin from demoting their own role", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/users/${SEEDED_USERS.ADMIN.id}`, {
      role: "BUYER",
    });
    assert.ok(res.status === 400 || res.status === 403, `Self-demotion must be blocked, got ${res.status}`);

    const me = await admin.get("/api/auth/me");
    assert.equal(me.data?.user?.role, "ADMIN");
  });

  test("T2-F13.2: Self-suspension guard prevents admin from suspending themselves", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/users/${SEEDED_USERS.ADMIN.id}`, {
      status: "SUSPENDED",
    });
    assert.ok(res.status === 400 || res.status === 403, `Self-suspension must be blocked, got ${res.status}`);

    const me = await admin.get("/api/auth/me");
    assert.equal(me.data?.user?.status, "ACTIVE");
  });

  test("T2-F13.3: Last-admin guard prevents removing/suspending the sole remaining admin", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const ov = await admin.get("/api/admin/overview");
    const activeAdmins = (ov.data?.users || []).filter((u) => u.role === "ADMIN" && u.status === "ACTIVE");
    assert.equal(activeAdmins.length, 1, "Baseline should have 1 seeded ADMIN");

    const res = await admin.patch(`/api/admin/users/${activeAdmins[0].id}`, {
      role: "SELLER",
      status: "SUSPENDED",
    });
    assert.ok(res.status === 400 || res.status === 403);
  });

  test("T2-F13.4: PATCH /api/admin/users/[nonexistent] returns 404", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch("/api/admin/users/usr-does-not-exist-999", {
      kycStatus: "VERIFIED",
    });
    assert.equal(res.status, 404);
  });

  test("T2-F13.5: PATCH /api/admin/users/[id] rejects invalid kycStatus, role, or status with 400", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/users/${SEEDED_USERS.BUYER.id}`, {
      kycStatus: "SUPER_VERIFIED",
      role: "GODMODE",
      status: "BANNED_FOREVER",
    });
    assert.equal(res.status, 400);
  });

  // --- F14 Boundaries (5 cases) ---
  test("T2-F14.1: PATCH /api/admin/deals/[nonexistent] returns 404", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch("/api/admin/deals/deal-nonexistent-999", {
      action: "ADMIN_CANCEL",
    });
    assert.equal(res.status, 404);
  });

  test("T2-F14.2: RELEASE_ESCROW on non-ESCROW_FUNDED deal returns 400", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`, {
      action: "RELEASE_ESCROW",
      notes: "Premature release attempt",
    });
    assert.equal(res.status, 400);
  });

  test("T2-F14.3: REFUND_ESCROW on non-ESCROW_FUNDED deal returns 400", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`, {
      action: "REFUND_ESCROW",
      notes: "No escrow funded yet",
    });
    assert.equal(res.status, 400);
  });

  test("T2-F14.4: PATCH /api/admin/deals/[id] rejects invalid action with 400", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`, {
      action: "STEAL_FUNDS",
    });
    assert.equal(res.status, 400);
  });

  test("T2-F14.5: Double-release or action on already CLOSED_WON deal returns 400", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = await seller.post("/api/spaces", makeValidSpacePayload());
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const deal = await buyer.post("/api/deals", {
      spaceId: sp.data.space.id,
      requestedSqft: 2000,
      offeredPriceBdt: 175,
    });
    const dealId = deal.data.deal.id;
    assert.equal((await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 175 })).status, 200);
    assert.equal((await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" })).status, 200);
    await buyer.post("/api/payments", {
      dealId,
      paymentType: "ESCROW_TOKEN",
      method: "BKASH",
      amountBdt: 100000,
      payerPhoneOrAccount: "01711000111",
      description: "Escrow for double-release test",
    });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const first = await admin.patch(`/api/admin/deals/${dealId}`, {
      action: "RELEASE_ESCROW",
      notes: "First release",
    });
    assert.equal(first.status, 200);

    const second = await admin.patch(`/api/admin/deals/${dealId}`, {
      action: "RELEASE_ESCROW",
      notes: "Duplicate release",
    });
    assert.equal(second.status, 400);
  });

  // --- F15 Boundaries (5 cases) ---
  test("T2-F15.1: Admin overview metrics contain valid non-NaN numeric totals", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const ov = await admin.get("/api/admin/overview");
    assert.equal(ov.status, 200);
    for (const [k, v] of Object.entries(ov.data?.metrics || {})) {
      if (typeof v === "number") {
        assert.equal(Number.isFinite(v), true, `Metric ${k} must be finite number, got ${v}`);
      }
    }
  });

  test("T2-F15.2: Refunded escrow payment is excluded from active held escrow", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = await seller.post("/api/spaces", makeValidSpacePayload());
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const deal = await buyer.post("/api/deals", {
      spaceId: sp.data.space.id,
      requestedSqft: 2000,
      offeredPriceBdt: 175,
    });
    const dealId = deal.data.deal.id;
    assert.equal((await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 175 })).status, 200);
    assert.equal((await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" })).status, 200);
    await buyer.post("/api/payments", {
      dealId,
      paymentType: "ESCROW_TOKEN",
      method: "BKASH",
      amountBdt: 120000,
      payerPhoneOrAccount: "01711000111",
      description: "Escrow before refund",
    });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const before = await admin.get("/api/admin/overview");
    const beforeEscrow =
      before.data.metrics.escrowHeldBdt ?? before.data.metrics.totalEscrowHeldBdt;
    assert.equal(typeof beforeEscrow, "number", "Expected numeric escrow held metric");
    assert.ok(beforeEscrow >= 120000);

    await admin.patch(`/api/admin/deals/${dealId}`, {
      action: "REFUND_ESCROW",
      notes: "Refund escrow metric test",
    });

    const after = await admin.get("/api/admin/overview");
    const afterEscrow =
      after.data.metrics.escrowHeldBdt ?? after.data.metrics.totalEscrowHeldBdt;
    assert.equal(typeof afterEscrow, "number", "Expected numeric escrow held metric after refund");
    assert.ok(afterEscrow <= beforeEscrow - 120000);
  });

  test("T2-F15.3: Non-admin users cannot access admin revenue/auditLogs via /api/admin/overview", async () => {
    const buyer = createHttpClient();
    await loginAs(buyer, "BUYER");
    const res = await buyer.get("/api/admin/overview");
    assert.equal(res.status, 403);
    assert.equal(res.data?.payments, undefined);
    assert.equal(res.data?.auditLogs, undefined);
  });

  test("T2-F15.4: GET /api/payments for BUYER never exposes SELLER or BROKER seeded payments", async () => {
    const buyer = createHttpClient();
    await loginAs(buyer, "BUYER");
    const res = await buyer.get("/api/payments");
    assert.equal(res.status, 200);
    const ids = new Set((res.data?.payments || []).map((p) => p.id));
    assert.equal(ids.has("pay-1"), false);
    assert.equal(ids.has("pay-2"), false);
    assert.equal(ids.has("pay-3"), false);
    assert.equal(ids.has("pay-4"), false);
  });

  test("T2-F15.5: Newly created auditLogs appear in deterministic newest-first order", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const noteA = `OrderCheck-A-${Date.now()}`;
    const noteB = `OrderCheck-B-${Date.now() + 1}`;
    await admin.patch(`/api/admin/spaces/${SEEDED_SPACES.NARAYANGANJ_INDUSTRIAL.id}`, {
      verificationStatus: "VERIFIED",
      verificationNotes: noteA,
    });
    await new Promise((r) => setTimeout(r, 20));
    await admin.patch(`/api/admin/spaces/${SEEDED_SPACES.NARAYANGANJ_INDUSTRIAL.id}`, {
      verificationStatus: "VERIFIED",
      verificationNotes: noteB,
    });

    const ov = await admin.get("/api/admin/overview");
    const logs = ov.data?.auditLogs || [];
    const idxA = logs.findIndex((l) => String(l.notes ?? l.detailsJson ?? "").includes(noteA));
    const idxB = logs.findIndex((l) => String(l.notes ?? l.detailsJson ?? "").includes(noteB));
    assert.ok(idxA !== -1 && idxB !== -1);
    assert.ok(idxB < idxA, "Expected newest audit log (B) to appear before older log (A)");
  });

  // --- F16 Boundaries (5 cases) ---
  test("T2-F16.1: PATCH /api/admin/settings rejects negative, zero, NaN, and non-numeric values with 400", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    for (const badVal of [-10, 0, "not-a-number"]) {
      const res = await admin.patch("/api/admin/settings", {
        settings: { featured_boost_price_bdt: badVal },
      });
      assert.equal(res.status, 400, `Expected 400 for featured_boost_price_bdt=${badVal}`);
    }
  });

  test("T2-F16.2: PATCH /api/admin/settings rejects out-of-range percentage (>100) or non-positive usd_exchange_rate", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const badPct = await admin.patch("/api/admin/settings", {
      settings: { escrow_fee_pct: 150 },
    });
    assert.equal(badPct.status, 400);

    const badRate = await admin.patch("/api/admin/settings", {
      settings: { usd_exchange_rate: 0 },
    });
    assert.equal(badRate.status, 400);
  });

  test("T2-F16.3: PATCH /api/admin/settings rejects or ignores unknown keys without polluting /api/settings/public", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch("/api/admin/settings", {
      settings: { unknown_injected_key_xyz: "999" },
    });
    assert.ok(res.status === 400 || res.status === 200);

    const pub = await admin.get("/api/settings/public");
    assert.equal("unknown_injected_key_xyz" in (pub.data?.settings || {}), false);
  });

  test("T2-F16.4: PATCH /api/admin/settings rejects empty settings object with 400", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch("/api/admin/settings", { settings: {} });
    assert.equal(res.status, 400);
  });

  test("T2-F16.5: Non-admin PATCH /api/admin/settings returns 403 and leaves /api/settings/public unchanged", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");

    const before = await seller.get("/api/settings/public");
    const res = await seller.patch("/api/admin/settings", {
      settings: { featured_boost_price_bdt: 1 },
    });
    assert.equal(res.status, 403);

    const after = await seller.get("/api/settings/public");
    assert.deepEqual(after.data?.settings, before.data?.settings);
  });
});
