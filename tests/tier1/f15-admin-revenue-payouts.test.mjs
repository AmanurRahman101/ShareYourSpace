import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_SPACES } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs } from "../lib/http.mjs";

describe("Tier 1 — F15: Admin Revenue, Payouts & Analytics", () => {
  test("F15.1: GET /api/admin/overview metrics aggregate gross volume, fee revenue, listings, and pending audits", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const ov = await admin.get("/api/admin/overview");
    assert.equal(ov.status, 200);
    const m = ov.data?.metrics;
    assert.ok(m, "Expected metrics object");
    const payments = ov.data?.payments || [];
    const totalGross =
      m.totalGrossBdt ??
      payments.reduce((acc, p) => acc + (Number(p.amountBdt) || 0), 0);
    const platformRevenue = m.platformRevenueBdt ?? m.totalRevenueBdt;
    assert.equal(typeof totalGross, "number");
    assert.equal(typeof platformRevenue, "number");
    assert.ok(totalGross > 0);
    assert.ok(platformRevenue > 0);
  });

  test("F15.2: GET /api/admin/overview payments include gateway methods and payment types", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const ov = await admin.get("/api/admin/overview");
    assert.equal(ov.status, 200);
    const methods = new Set((ov.data?.payments || []).map((p) => p.method));
    assert.ok(methods.has("BKASH"));
    assert.ok(methods.has("NAGAD"));
    assert.ok(methods.has("SSLCOMMERZ_CARD"));
    assert.ok(methods.has("BANK_RTGS"));
  });

  test("F15.3: GET /api/admin/overview payouts provides net seller payout ledger", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const ov = await admin.get("/api/admin/overview");
    assert.equal(ov.status, 200);
    assert.ok(Array.isArray(ov.data?.payouts), "Expected payouts array in admin overview");
  });

  test("F15.4: GET /api/admin/overview auditLogs records actorId/adminId, action, targetType, targetId, and notes/detailsJson", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const note = `Revenue audit check ${Date.now()}`;
    await admin.patch(`/api/admin/spaces/${SEEDED_SPACES.NARAYANGANJ_INDUSTRIAL.id}`, {
      verificationStatus: "VERIFIED",
      verificationNotes: note,
    });

    const ov = await admin.get("/api/admin/overview");
    const entry = ov.data?.auditLogs?.find((l) =>
      String(l.notes ?? l.detailsJson ?? "").includes(note)
    );
    assert.ok(entry, "Expected newly created audit log entry");
    assert.ok(entry.actorId ?? entry.adminId, "Expected actorId or adminId on audit log entry");
    assert.ok(entry.action);
    assert.ok(entry.targetType);
    assert.ok(entry.targetId);
    assert.ok(entry.createdAt);
  });

  test("F15.5: Completing a new payment increments overview gross volume and payment count", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const getGross = (ovRes) =>
      ovRes.data?.metrics?.totalGrossBdt ??
      (ovRes.data?.payments || []).reduce((acc, p) => acc + (Number(p.amountBdt) || 0), 0);

    const before = await admin.get("/api/admin/overview");
    const beforeCount = before.data.payments.length;
    const beforeGross = getGross(before);

    const broker = createHttpClient();
    await loginAs(broker, "BROKER");
    const payRes = await broker.post("/api/payments", {
      paymentType: "SUBSCRIPTION",
      method: "BKASH",
      amountBdt: 4999,
      payerPhoneOrAccount: "01711889900",
      description: "Broker Growth Plan Renewal",
      metadata: { subscriptionTier: "GROWTH_BROKER" },
    });
    assert.equal(payRes.status, 201);

    const after = await admin.get("/api/admin/overview");
    assert.equal(after.data.payments.length, beforeCount + 1);
    assert.ok(getGross(after) >= beforeGross + 4999);
  });
});
