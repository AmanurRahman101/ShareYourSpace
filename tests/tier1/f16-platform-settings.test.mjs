import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeValidSpacePayload } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F16: Dynamic Platform Settings", () => {
  after(async () => {
    // Restore baseline settings so downstream UI suites see seeded defaults
    const admin = createHttpClient();
    try {
      await loginAs(admin, "ADMIN");
      await admin.patch("/api/admin/settings", { settings: DEFAULT_SETTINGS });
    } catch {
      // Ignore if server unavailable in isolated partial check
    }
  });

  test("F16.1: GET /api/settings/public returns 200 unauthenticated with all 6 numeric keys", async () => {
    const anon = createHttpClient();
    const res = await anon.get("/api/settings/public");
    assert.equal(res.status, 200, `Expected 200 on /api/settings/public, got ${res.status}: ${res.text}`);
    const s = res.data?.settings;
    assert.ok(s);
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      assert.equal(typeof s[k], "number", `Expected numeric setting for ${k}`);
      assert.ok(s[k] > 0, `Expected positive setting for ${k}`);
    }
  });

  test("F16.2: PATCH /api/admin/settings updates settings and appends audit log", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch("/api/admin/settings", {
      settings: {
        featured_boost_price_bdt: 6500,
        escrow_fee_pct: 2.5,
      },
    });
    assert.equal(res.status, 200, `Expected 200 updating settings, got ${res.status}: ${res.text}`);

    const ov = await admin.get("/api/admin/overview");
    assert.ok(
      ov.data?.auditLogs?.some((l) => String(l.targetType || "").toUpperCase().includes("SETTING") || String(l.action || "").toUpperCase().includes("SETTING")),
      "Expected audit log entry for platform settings update"
    );
  });

  test("F16.3: GET /api/settings/public immediately reflects updated admin settings", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    await admin.patch("/api/admin/settings", {
      settings: {
        featured_boost_price_bdt: 7200,
        usd_exchange_rate: 124.0,
      },
    });

    const anon = createHttpClient();
    const pub = await anon.get("/api/settings/public");
    assert.equal(pub.status, 200);
    assert.equal(pub.data?.settings?.featured_boost_price_bdt, 7200);
    assert.equal(pub.data?.settings?.usd_exchange_rate, 124.0);
  });

  test("F16.4: LISTING_BOOST payment charges newly updated featured_boost_price_bdt", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    await admin.patch("/api/admin/settings", {
      settings: { featured_boost_price_bdt: 7500 },
    });

    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = await seller.post("/api/spaces", makeValidSpacePayload());
    assert.equal(sp.status, 201);

    const pay = await seller.post("/api/payments", {
      spaceId: sp.data.space.id,
      paymentType: "LISTING_BOOST",
      method: "BKASH",
      amountBdt: 7500,
      payerPhoneOrAccount: "01711000999",
      description: "Featured Boost Dynamic Price",
      metadata: { boostTier: "FEATURED" },
    });
    assert.equal(pay.status, 201, `Expected 201 on dynamic boost payment, got ${pay.status}: ${pay.text}`);
    assert.equal(pay.data?.receipt?.amountBdt, 7500);
  });

  test("F16.5: ESCROW_TOKEN payment computes platformFeeBdt using updated escrow_fee_pct", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    await admin.patch("/api/admin/settings", {
      settings: { escrow_fee_pct: 2.5 },
    });

    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = await seller.post("/api/spaces", makeValidSpacePayload());
    assert.equal(sp.status, 201);

    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const deal = await buyer.post("/api/deals", {
      spaceId: sp.data.space.id,
      requestedSqft: 4500,
      offeredPriceBdt: 175,
    });
    assert.equal(deal.status, 201);
    const dealId = deal.data.deal.id;

    const loiRes = await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 175 });
    assert.equal(loiRes.status, 200);

    const accRes = await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" });
    assert.equal(accRes.status, 200);

    const pay = await buyer.post("/api/payments", {
      dealId,
      paymentType: "ESCROW_TOKEN",
      method: "NAGAD",
      payerPhoneOrAccount: "01811000888",
      description: "Escrow Dynamic Fee",
    });
    assert.equal(pay.status, 201);
    const charged = pay.data?.receipt?.amountBdt;
    assert.ok(typeof charged === "number" && charged > 0);
    assert.equal(pay.data?.receipt?.platformFeeBdt, Math.round(charged * 0.025));
  });
});
