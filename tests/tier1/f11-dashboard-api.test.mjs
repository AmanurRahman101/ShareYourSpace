import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_USERS } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F11: Role-Tailored User Dashboard APIs", () => {
  test("F11.1: BUYER receives buyer-scoped saved spaces, deals, and payments", async () => {
    const buyer = createHttpClient();
    await loginAs(buyer, "BUYER");

    const saved = await buyer.get("/api/saved");
    const deals = await buyer.get("/api/deals");
    const payments = await buyer.get("/api/payments");

    assert.equal(saved.status, 200);
    assert.equal(deals.status, 200);
    assert.equal(payments.status, 200);
    assert.ok(Array.isArray(saved.data?.saved));
    assert.ok(deals.data?.deals?.length >= 2);
    for (const d of deals.data.deals) {
      assert.ok(
        d.buyerId === SEEDED_USERS.BUYER.id || d.sellerId === SEEDED_USERS.BUYER.id,
        "BUYER must only see own deals"
      );
    }
  });

  test("F11.2: SELLER receives seller-owned listings and seller-side deal rooms", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");

    const listings = await seller.get(`/api/spaces?ownerId=${SEEDED_USERS.SELLER.id}&includeAll=true`);
    const deals = await seller.get("/api/deals");

    assert.equal(listings.status, 200);
    assert.ok(listings.data?.spaces?.length >= 8);
    assert.ok(deals.data?.deals?.every((d) => d.sellerId === SEEDED_USERS.SELLER.id || d.buyerId === SEEDED_USERS.SELLER.id));
  });

  test("F11.3: BROKER receives broker-owned listings", async () => {
    const broker = createHttpClient();
    await loginAs(broker, "BROKER");

    const listings = await broker.get(`/api/spaces?ownerId=${SEEDED_USERS.BROKER.id}&includeAll=true`);
    assert.equal(listings.status, 200);
    assert.ok(listings.data?.spaces?.length >= 8);
    for (const sp of listings.data.spaces) {
      assert.equal(sp.ownerId, SEEDED_USERS.BROKER.id);
    }
  });

  test("F11.4: GET /api/auth/me reflects live kycStatus, onboardingCompleted, and subscriptionTier updates", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BROKER" });

    await client.post("/api/account/onboarding", {
      role: "BROKER",
      companyName: "Dash Sync Advisory",
      tradeLicenseNo: "TRAD/DNCC/778899/2026",
    });
    await client.patch("/api/account/profile", {
      nidNumber: "1991998877665",
      submitKyc: true,
    });
    await client.post("/api/payments", {
      paymentType: "SUBSCRIPTION",
      method: "NAGAD",
      amountBdt: 4999,
      payerPhoneOrAccount: "01911629034",
      description: "Growth Broker Upgrade",
      metadata: { subscriptionTier: "GROWTH_BROKER" },
    });

    const me = await client.get("/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.data?.user?.onboardingCompleted, true);
    assert.equal(me.data?.user?.kycStatus, "PENDING");
    assert.equal(me.data?.user?.subscriptionTier, "GROWTH_BROKER");
  });

  test("F11.5: Logout immediately clears dashboard user context", async () => {
    const client = createHttpClient();
    await loginAs(client, "BUYER");
    await client.post("/api/auth/logout", {});

    const me = await client.get("/api/auth/me");
    assert.equal(me.data?.user, null);
  });
});
