import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  SEEDED_SPACES,
  SEEDED_USERS,
  makeValidSpacePayload,
} from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F4: Validation, State Machine & Payments", () => {
  test("F4.1: POST /api/spaces creates listing for SELLER and derives ownerId from session", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");

    const payload = makeValidSpacePayload({ ownerId: SEEDED_USERS.BUYER.id });
    const res = await seller.post("/api/spaces", payload);
    assert.equal(res.status, 201, `Expected 201 on space creation, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.space?.ownerId, SEEDED_USERS.SELLER.id, "ownerId must be derived from session, not request body");
    assert.equal(res.data?.space?.verificationStatus, "UNVERIFIED");
  });

  test("F4.2: Deal lifecycle progression SCHEDULE_VIEWING -> SIGN_NDA -> SUBMIT_LOI", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });

    const createRes = await buyer.post("/api/deals", {
      spaceId: SEEDED_SPACES.BANANI_PENTHOUSE.id,
      requestedSqft: 3000,
      offeredPriceBdt: 190,
      message: "Requesting commercial terms",
    });
    assert.equal(createRes.status, 201, `Expected 201 creating deal, got ${createRes.status}: ${createRes.text}`);
    const dealId = createRes.data?.deal?.id;
    assert.ok(dealId);

    const viewRes = await buyer.post(`/api/deals/${dealId}`, {
      action: "SCHEDULE_VIEWING",
      viewingType: "IN_PERSON",
    });
    assert.equal(viewRes.status, 200);
    assert.equal(viewRes.data?.deal?.stage, "VIEWING_SCHEDULED");

    const ndaRes = await buyer.post(`/api/deals/${dealId}`, {
      action: "SIGN_NDA",
      ndaSignerName: "E2E Authorized Signatory",
    });
    assert.equal(ndaRes.status, 200);
    assert.equal(ndaRes.data?.deal?.stage, "NDA_SIGNED");

    const loiRes = await buyer.post(`/api/deals/${dealId}`, {
      action: "SUBMIT_LOI",
      offeredPriceBdt: 185,
      offeredAdvanceMonths: 6,
      proposedTermMonths: 36,
      rentFreeFitoutDays: 30,
    });
    assert.equal(loiRes.status, 200);
    assert.equal(loiRes.data?.deal?.stage, "LOI_SUBMITTED");
  });

  test("F4.3: Seller COUNTER_OFFER and ACCEPT_OFFER transitions", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });

    const createRes = await buyer.post("/api/deals", {
      spaceId: SEEDED_SPACES.BANANI_PENTHOUSE.id,
      requestedSqft: 2500,
      offeredPriceBdt: 180,
    });
    assert.equal(createRes.status, 201);
    const dealId = createRes.data.deal.id;

    await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 180 });

    const seller = createHttpClient();
    await loginAs(seller, "SELLER");

    const counterRes = await seller.post(`/api/deals/${dealId}`, {
      action: "COUNTER_OFFER",
      offeredPriceBdt: 195,
    });
    assert.equal(counterRes.status, 200);
    assert.equal(counterRes.data?.deal?.stage, "COUNTERED");

    const acceptRes = await buyer.post(`/api/deals/${dealId}`, {
      action: "ACCEPT_OFFER",
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data?.deal?.stage, "ACCEPTED");
  });

  test("F4.4: POST /api/payments ESCROW_TOKEN computes authoritative platformFeeBdt and funds deal", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });

    const dealRes = await buyer.post("/api/deals", {
      spaceId: SEEDED_SPACES.GULSHAN_FLEX_SHARE.id,
      requestedSqft: 1200,
      offeredPriceBdt: 250000,
    });
    assert.equal(dealRes.status, 201);
    const dealId = dealRes.data.deal.id;

    const loiRes = await buyer.post(`/api/deals/${dealId}`, {
      action: "SUBMIT_LOI",
      offeredPriceBdt: 250000,
    });
    assert.equal(loiRes.status, 200);

    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const accRes = await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" });
    assert.equal(accRes.status, 200);

    const payRes = await buyer.post("/api/payments", {
      dealId,
      paymentType: "ESCROW_TOKEN",
      method: "BKASH",
      payerPhoneOrAccount: "01711223344",
      description: "Escrow token funding",
    });
    assert.equal(payRes.status, 201, `Expected 201 for escrow payment, got ${payRes.status}: ${payRes.text}`);

    const chargedAmount = payRes.data?.receipt?.amountBdt;
    assert.ok(typeof chargedAmount === "number" && chargedAmount > 0, "Expected positive server-authoritative escrow amount");
    const expectedFee = Math.round(chargedAmount * (DEFAULT_SETTINGS.escrow_fee_pct / 100));
    assert.equal(payRes.data?.receipt?.platformFeeBdt, expectedFee);

    const checkDeal = await buyer.get(`/api/deals/${dealId}`);
    assert.equal(checkDeal.data?.deal?.stage, "ESCROW_FUNDED");
  });

  test("F4.5: LISTING_BOOST and VERIFICATION_AUDIT charge authoritative platform_settings prices", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");

    const spaceRes = await seller.post("/api/spaces", makeValidSpacePayload());
    assert.equal(spaceRes.status, 201);
    const spaceId = spaceRes.data.space.id;

    const boostRes = await seller.post("/api/payments", {
      spaceId,
      paymentType: "LISTING_BOOST",
      method: "NAGAD",
      amountBdt: DEFAULT_SETTINGS.featured_boost_price_bdt,
      payerPhoneOrAccount: "01811223344",
      description: "Featured Boost",
      metadata: { boostTier: "FEATURED" },
    });
    assert.equal(boostRes.status, 201, `Expected 201 boost payment, got ${boostRes.status}: ${boostRes.text}`);
    assert.equal(boostRes.data?.receipt?.amountBdt, DEFAULT_SETTINGS.featured_boost_price_bdt);

    const auditRes = await seller.post("/api/payments", {
      spaceId,
      paymentType: "VERIFICATION_AUDIT",
      method: "SSLCOMMERZ_CARD",
      amountBdt: DEFAULT_SETTINGS.verification_audit_price_bdt,
      payerPhoneOrAccount: "4242-XXXX-XXXX-4242",
      description: "Verification Audit",
    });
    assert.equal(auditRes.status, 201, `Expected 201 audit payment, got ${auditRes.status}: ${auditRes.text}`);
    assert.equal(auditRes.data?.receipt?.amountBdt, DEFAULT_SETTINGS.verification_audit_price_bdt);

    const spCheck = await seller.get(`/api/spaces/${spaceId}`);
    assert.equal(spCheck.data?.space?.boostTier, "FEATURED");
    assert.equal(spCheck.data?.space?.verificationStatus, "PENDING_AUDIT");
  });

  test("F4.6: Public spaces catalog strips sensitive owner PII", async () => {
    const anon = createHttpClient();
    const res = await anon.get("/api/spaces");
    assert.equal(res.status, 200);
    for (const sp of res.data.spaces) {
      if (sp.owner) {
        assert.equal("passwordHash" in sp.owner, false);
        assert.equal("tokenVersion" in sp.owner, false);
        assert.equal("email" in sp.owner, false, "Public space owner must not expose email");
        assert.equal("nidNumber" in sp.owner, false, "Public space owner must not expose nidNumber");
        assert.equal("tradeLicenseNo" in sp.owner, false, "Public space owner must not expose tradeLicenseNo");
      }
    }
  });
});
