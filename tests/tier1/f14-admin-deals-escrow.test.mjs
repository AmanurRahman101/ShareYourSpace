import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_DEALS, SEEDED_SPACES, makeValidSpacePayload } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

async function createAcceptedAndFundedDeal() {
  const seller = createHttpClient();
  await loginAs(seller, "SELLER");
  const spRes = await seller.post("/api/spaces", makeValidSpacePayload());
  assert.equal(spRes.status, 201);
  const spaceId = spRes.data.space.id;

  const buyer = createHttpClient();
  await registerUser(buyer, { role: "BUYER" });
  const dealRes = await buyer.post("/api/deals", {
    spaceId,
    requestedSqft: 4500,
    offeredPriceBdt: 175,
  });
  assert.equal(dealRes.status, 201);
  const dealId = dealRes.data.deal.id;

  const loiRes = await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 175 });
  assert.equal(loiRes.status, 200);

  const accRes = await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" });
  assert.equal(accRes.status, 200);

  const payRes = await buyer.post("/api/payments", {
    dealId,
    paymentType: "ESCROW_TOKEN",
    method: "SSLCOMMERZ_CARD",
    amountBdt: 150000,
    payerPhoneOrAccount: "4242-XXXX-XXXX-4242",
    description: "Escrow Token for Admin Oversight",
  });
  assert.equal(payRes.status, 201);

  return { dealId, spaceId };
}

describe("Tier 1 — F14: Admin Deal Room & Escrow Oversight", () => {
  test("F14.1: GET /api/admin/overview returns deals with escrowAmountBdt, platformFeeBdt, and stage", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const ov = await admin.get("/api/admin/overview");
    assert.equal(ov.status, 200);
    assert.ok(Array.isArray(ov.data?.deals) && ov.data.deals.length >= 2);
    const sample = ov.data.deals[0];
    assert.ok("stage" in sample);
    assert.ok("escrowAmountBdt" in sample);
    assert.ok("platformFeeBdt" in sample);
  });

  test("F14.2: ADMIN can inspect any deal room via GET /api/deals/[id] even when not party", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.get(`/api/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`);
    assert.equal(res.status, 200, `Expected 200 for ADMIN inspecting deal room, got ${res.status}`);
    assert.equal(res.data?.deal?.id, SEEDED_DEALS.LOI_GULSHAN.id);
  });

  test("F14.3: PATCH /api/admin/deals/[id] RELEASE_ESCROW closes deal WON and logs audit", async () => {
    const { dealId } = await createAcceptedAndFundedDeal();

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const res = await admin.patch(`/api/admin/deals/${dealId}`, {
      action: "RELEASE_ESCROW",
      notes: "Lease execution verified by compliance.",
    });
    assert.equal(res.status, 200, `Expected 200 on RELEASE_ESCROW, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.deal?.stage, "CLOSED_WON");

    const ov = await admin.get("/api/admin/overview");
    assert.ok(ov.data?.auditLogs?.some((l) => l.targetId === dealId));
  });

  test("F14.4: PATCH /api/admin/deals/[id] REFUND_ESCROW cancels deal, refunds payment, restores space ACTIVE", async () => {
    const { dealId, spaceId } = await createAcceptedAndFundedDeal();

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const res = await admin.patch(`/api/admin/deals/${dealId}`, {
      action: "REFUND_ESCROW",
      notes: "Mutual withdrawal approved.",
    });
    assert.equal(res.status, 200, `Expected 200 on REFUND_ESCROW, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.deal?.stage, "CANCELLED");

    const spRes = await admin.get(`/api/spaces/${spaceId}`);
    assert.equal(spRes.data?.space?.status, "ACTIVE", "Space should revert to ACTIVE after escrow refund");

    const ov = await admin.get("/api/admin/overview");
    const refundedPay = ov.data?.payments?.find(
      (p) => p.dealId === dealId && p.paymentType === "ESCROW_TOKEN"
    );
    assert.equal(refundedPay?.status, "REFUNDED");
  });

  test("F14.5: PATCH /api/admin/deals/[id] ADMIN_CANCEL cancels an active non-closed deal", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const dealRes = await buyer.post("/api/deals", {
      spaceId: SEEDED_SPACES.GAZIPUR_WAREHOUSE.id,
      requestedSqft: 15000,
      offeredPriceBdt: 42,
    });
    assert.equal(dealRes.status, 201);
    const dealId = dealRes.data.deal.id;

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const cancelRes = await admin.patch(`/api/admin/deals/${dealId}`, {
      action: "ADMIN_CANCEL",
      notes: "Compliance hold cancellation.",
    });
    assert.equal(cancelRes.status, 200, `Expected 200 on ADMIN_CANCEL, got ${cancelRes.status}: ${cancelRes.text}`);
    assert.equal(cancelRes.data?.deal?.stage, "CANCELLED");
  });
});
