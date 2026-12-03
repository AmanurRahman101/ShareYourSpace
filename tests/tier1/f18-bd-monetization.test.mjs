import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, SEEDED_SPACES, makeValidSpacePayload } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

const BD_DEFAULT_SETTINGS = {
  ...DEFAULT_SETTINGS,
  lead_credit_price_bdt: 500,
  due_diligence_price_bdt: 18500,
  brokerage_lease_months: 1.0,
  brokerage_sale_fee_pct: 1.5,
  managed_flex_share_pct: 18.0,
  partner_referral_fee_pct: 4.0,
};

describe("Tier 1 — F18: Bangladesh CRE Monetization Engine", () => {
  after(async () => {
    const admin = createHttpClient();
    try {
      await loginAs(admin, "ADMIN");
      await admin.patch("/api/admin/settings", { settings: BD_DEFAULT_SETTINGS });
    } catch {
      // ignore if isolated run
    }
  });

  test("F18.1: Owner phone is masked until unlocked via Lead Credit Pack (bKash) with idempotent deduplication", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });

    // Before unlock: owner phone is masked
    const before = await buyer.get(`/api/spaces/${SEEDED_SPACES.GULSHAN_CREST.id}`);
    assert.equal(before.status, 200);
    assert.equal(before.data?.space?.contactUnlocked, false);
    assert.match(before.data?.space?.owner?.phone || "", /XX-XXXX/);

    // Unlock attempt with 0 credits returns 402 INSUFFICIENT_CREDITS
    const failUnlock = await buyer.post("/api/leads/unlock", {
      spaceId: SEEDED_SPACES.GULSHAN_CREST.id,
    });
    assert.equal(failUnlock.status, 402);
    assert.equal(failUnlock.data?.code, "INSUFFICIENT_CREDITS");

    // Purchase Starter 5-Credit Pack via bKash (authoritative 2000 BDT)
    const packPay = await buyer.post("/api/payments", {
      paymentType: "LEAD_CREDIT_PACK",
      method: "BKASH",
      payerPhoneOrAccount: "01711223344",
      metadata: { leadPackId: "STARTER_5" },
    });
    assert.equal(packPay.status, 201, `Expected 201 on lead pack checkout, got ${packPay.status}: ${packPay.text}`);
    assert.equal(packPay.data?.receipt?.amountBdt, 2000);
    assert.equal(packPay.data?.receipt?.platformFeeBdt, 2000);

    // Unlock now succeeds and deducts 1 credit (5 -> 4)
    const okUnlock = await buyer.post("/api/leads/unlock", {
      spaceId: SEEDED_SPACES.GULSHAN_CREST.id,
    });
    assert.equal(okUnlock.status, 200);
    assert.equal(okUnlock.data?.unlocked, true);
    assert.equal(okUnlock.data?.alreadyUnlocked, false);
    assert.equal(okUnlock.data?.leadCredits, 4);
    assert.equal(okUnlock.data?.ownerContact?.phone, "+880 1819-402715");

    // Repeated unlock on same space is idempotent (no second credit charge)
    const repeatUnlock = await buyer.post("/api/leads/unlock", {
      spaceId: SEEDED_SPACES.GULSHAN_CREST.id,
    });
    assert.equal(repeatUnlock.status, 200);
    assert.equal(repeatUnlock.data?.alreadyUnlocked, true);
    assert.equal(repeatUnlock.data?.leadCredits, 4);

    // GET /api/spaces/[id] now exposes unmasked phone for this buyer
    const after = await buyer.get(`/api/spaces/${SEEDED_SPACES.GULSHAN_CREST.id}`);
    assert.equal(after.status, 200);
    assert.equal(after.data?.space?.contactUnlocked, true);
    assert.equal(after.data?.space?.owner?.phone, "+880 1819-402715");
  });

  test("F18.2: Buyer orders Independent Legal & RAJUK Due Diligence Dossier and Admin delivers report", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });

    const payRes = await buyer.post("/api/payments", {
      paymentType: "DUE_DILIGENCE_REPORT",
      method: "NAGAD",
      spaceId: SEEDED_SPACES.BANANI_PENTHOUSE.id,
      payerPhoneOrAccount: "01811223344",
    });
    assert.equal(payRes.status, 201, `Expected 201 on due diligence order, got ${payRes.status}: ${payRes.text}`);
    assert.equal(payRes.data?.receipt?.amountBdt, 18500);

    const listRes = await buyer.get("/api/due-diligence");
    assert.equal(listRes.status, 200);
    const order = listRes.data?.orders?.find(
      (o) => o.spaceId === SEEDED_SPACES.BANANI_PENTHOUSE.id
    );
    assert.ok(order, "Expected due diligence order in buyer GET /api/due-diligence");
    assert.equal(order.status, "ORDERED");

    // Admin fulfills the dossier
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const summary = "RAJUK commercial occupancy & Fire NOC verified for Banani Penthouse.";
    const deliverRes = await admin.patch(`/api/admin/due-diligence/${order.id}`, {
      status: "DELIVERED",
      reportSummary: summary,
    });
    assert.equal(deliverRes.status, 200);
    assert.equal(deliverRes.data?.order?.status, "DELIVERED");
    assert.equal(deliverRes.data?.order?.reportSummary, summary);

    const buyerAfter = await buyer.get("/api/due-diligence");
    const updated = buyerAfter.data?.orders?.find((o) => o.id === order.id);
    assert.equal(updated?.status, "DELIVERED");
    assert.equal(updated?.reportSummary, summary);
  });

  test("F18.3: Managed Corporate Brokerage Mandate computes 1-month rent + 15% Mushak-6.3 VAT and settles via RTGS", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const spRes = await seller.post(
      "/api/spaces",
      makeValidSpacePayload({
        mandateType: "MANAGED_BROKERAGE",
        transactionType: "LEASE",
        priceUnit: "PER_SQFT_MO",
        priceAmountBdt: 200,
        totalAreaSqft: 5000,
      })
    );
    assert.equal(spRes.status, 201);
    assert.equal(spRes.data?.space?.mandateType, "MANAGED_BROKERAGE");

    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const dealRes = await buyer.post("/api/deals", {
      spaceId: spRes.data.space.id,
      requestedSqft: 5000,
      offeredPriceBdt: 200,
    });
    assert.equal(dealRes.status, 201);
    const dealId = dealRes.data.deal.id;

    // 5000 sqft * 200 BDT/sqft = 1,000,000 BDT (1 month rent), 15% VAT = 150,000 BDT
    assert.equal(dealRes.data.deal.brokerageFeeBdt, 1_000_000);
    assert.equal(dealRes.data.deal.vatAmountBdt, 150_000);

    assert.equal((await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 200 })).status, 200);
    const acc = await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" });
    assert.equal(acc.status, 200);
    assert.equal(acc.data?.deal?.commissionStatus, "INVOICED");

    const settle = await buyer.post("/api/payments", {
      paymentType: "BROKERAGE_COMMISSION",
      method: "BANK_RTGS",
      dealId,
      payerPhoneOrAccount: "EBL-CORP-994120",
    });
    assert.equal(settle.status, 201, `Expected 201 settling brokerage fee, got ${settle.status}: ${settle.text}`);
    assert.equal(settle.data?.receipt?.amountBdt, 1_150_000);
    assert.equal(settle.data?.receipt?.platformFeeBdt, 1_000_000);

    const dealAfter = await buyer.get(`/api/deals/${dealId}`);
    assert.equal(dealAfter.data?.deal?.commissionStatus, "COLLECTED");
  });

  test("F18.4: B2B Interior Fit-Out Partner Referral computes 4% estimated commission and Admin advances status", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });

    const refRes = await buyer.post("/api/referrals", {
      spaceId: SEEDED_SPACES.GULSHAN_CREST.id,
      serviceType: "INTERIOR_FITOUT",
      estimatedBudgetBdt: 10_000_000,
      notes: "Turnkey 5,000 sqft corporate fit-out quote request.",
    });
    assert.equal(refRes.status, 201, `Expected 201 creating referral, got ${refRes.status}: ${refRes.text}`);
    assert.equal(refRes.data?.referral?.referralFeePct, 4);
    assert.equal(refRes.data?.referral?.estimatedCommissionBdt, 400_000);

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const upd = await admin.patch(`/api/admin/referrals/${refRes.data.referral.id}`, {
      status: "COMMISSION_PAID",
      notes: "4% vendor commission received via bank transfer.",
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.data?.referral?.status, "COMMISSION_PAID");
  });

  test("F18.5: FREE Owner Starter enforces 3 active listings cap and Growth Broker upgrade grants 15 bonus Lead Credits", async () => {
    const seller = createHttpClient();
    await registerUser(seller, { role: "SELLER" });

    for (let i = 1; i <= 3; i++) {
      const r = await seller.post("/api/spaces", makeValidSpacePayload({ title: `Quota Space ${i} ${Date.now()}` }));
      assert.equal(r.status, 201, `Expected listing #${i} to succeed for FREE tier, got ${r.status}: ${r.text}`);
    }

    // 4th listing blocked by quota
    const blocked = await seller.post("/api/spaces", makeValidSpacePayload({ title: `Quota Space 4 ${Date.now()}` }));
    assert.equal(blocked.status, 403);
    assert.equal(blocked.data?.code, "LISTING_QUOTA_EXCEEDED");

    // Upgrade to GROWTH_BROKER -> grants +15 Lead Credits & raises cap to 25
    const upgrade = await seller.post("/api/payments", {
      paymentType: "SUBSCRIPTION",
      method: "BKASH",
      payerPhoneOrAccount: "01755443322",
      metadata: { subscriptionTier: "GROWTH_BROKER" },
    });
    assert.equal(upgrade.status, 201);

    const me = await seller.get("/api/auth/me");
    assert.equal(me.data?.user?.subscriptionTier, "GROWTH_BROKER");
    assert.equal(me.data?.user?.leadCredits, 15);

    const fourth = await seller.post("/api/spaces", makeValidSpacePayload({ title: `Quota Space 4 Upgraded ${Date.now()}` }));
    assert.equal(fourth.status, 201);
  });

  test("F18.6: Admin dynamically updates BD monetization settings and checkout charges updated price", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const upd = await admin.patch("/api/admin/settings", {
      settings: {
        lead_credit_price_bdt: 600,
        due_diligence_price_bdt: 22000,
      },
    });
    assert.equal(upd.status, 200);

    const pub = await admin.get("/api/settings/public");
    assert.equal(pub.data?.settings?.lead_credit_price_bdt, 600);
    assert.equal(pub.data?.settings?.due_diligence_price_bdt, 22000);

    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const pay = await buyer.post("/api/payments", {
      paymentType: "DUE_DILIGENCE_REPORT",
      method: "SSLCOMMERZ_CARD",
      spaceId: SEEDED_SPACES.GULSHAN_CREST.id,
      payerPhoneOrAccount: "4532-XXXX-XXXX-8810",
    });
    assert.equal(pay.status, 201);
    assert.equal(pay.data?.receipt?.amountBdt, 22000);
  });
});
