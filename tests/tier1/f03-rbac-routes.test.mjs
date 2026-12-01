import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_DEALS, SEEDED_SPACES, makeValidSpacePayload } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs } from "../lib/http.mjs";

describe("Tier 1 — F3: Route Protection & Server RBAC", () => {
  test("F3.1: Unauthenticated requests to protected UI routes redirect to /auth?next=...", async () => {
    const client = createHttpClient();
    for (const route of [
      "/admin",
      "/dashboard",
      `/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`,
      "/profile",
      "/onboarding",
    ]) {
      const res = await client.get(route, { redirect: "manual" });
      assert.ok(
        res.status === 307 || res.status === 302 || res.status === 303,
        `Expected redirect on unauthenticated ${route}, got ${res.status}`
      );
      assert.ok(
        res.location && res.location.includes("/auth") && res.location.includes("next="),
        `Expected redirect Location to /auth?next=... for ${route}, got ${res.location}`
      );
    }
  });

  test("F3.2: Protected API endpoints return 401 when unauthenticated", async () => {
    const client = createHttpClient();
    const checks = [
      await client.post("/api/spaces", makeValidSpacePayload()),
      await client.post("/api/saved", { spaceId: SEEDED_SPACES.GULSHAN_CREST.id }),
      await client.post("/api/deals", { spaceId: SEEDED_SPACES.BANANI_PENTHOUSE.id, requestedSqft: 1000 }),
      await client.get(`/api/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`),
      await client.post("/api/payments", {
        paymentType: "SUBSCRIPTION",
        method: "BKASH",
        amountBdt: 4999,
        payerPhoneOrAccount: "01711000111",
      }),
      await client.get("/api/account/profile"),
      await client.get("/api/admin/overview"),
    ];

    for (const res of checks) {
      assert.equal(res.status, 401, `Expected 401 unauthenticated, got ${res.status}: ${res.text}`);
    }
  });

  test("F3.3: Non-admin authenticated BUYER receives 403 on all /api/admin/* endpoints", async () => {
    const buyer = createHttpClient();
    await loginAs(buyer, "BUYER");

    const endpoints = [
      await buyer.get("/api/admin/overview"),
      await buyer.patch(`/api/admin/spaces/${SEEDED_SPACES.NARAYANGANJ_INDUSTRIAL.id}`, {
        verificationStatus: "VERIFIED",
      }),
      await buyer.patch("/api/admin/users/usr-buyer-1", { role: "ADMIN" }),
      await buyer.patch(`/api/admin/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`, { action: "ADMIN_CANCEL" }),
      await buyer.patch("/api/admin/settings", { settings: { escrow_fee_pct: "0.5" } }),
    ];

    for (const res of endpoints) {
      assert.equal(res.status, 403, `Expected 403 for BUYER on admin endpoint, got ${res.status}: ${res.text}`);
    }
  });

  test("F3.4: Ownership enforcement blocks non-owner from PATCH /api/spaces/[id]", async () => {
    const broker = createHttpClient();
    await loginAs(broker, "BROKER");

    const res = await broker.patch(`/api/spaces/${SEEDED_SPACES.GULSHAN_CREST.id}`, {
      title: "Unauthorized Hijacked Title",
    });
    assert.equal(res.status, 403, `Expected 403 for non-owner PATCH space, got ${res.status}: ${res.text}`);
  });

  test("F3.5: Party enforcement blocks uninvolved BROKER from accessing deal room", async () => {
    const broker = createHttpClient();
    await loginAs(broker, "BROKER");

    const getRes = await broker.get(`/api/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`);
    assert.equal(getRes.status, 403, `Expected 403 on GET deal for non-party, got ${getRes.status}`);

    const postRes = await broker.post(`/api/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`, {
      action: "SEND_MESSAGE",
      message: "Intruder message",
    });
    assert.equal(postRes.status, 403, `Expected 403 on POST deal for non-party, got ${postRes.status}`);
  });

  test("F3.6: Public marketplace catalog GET /api/spaces & GET /api/spaces/[id] work unauthenticated", async () => {
    const anon = createHttpClient();
    const listRes = await anon.get("/api/spaces");
    assert.equal(listRes.status, 200);
    assert.ok(Array.isArray(listRes.data?.spaces) && listRes.data.spaces.length >= 10);

    const detailRes = await anon.get(`/api/spaces/${SEEDED_SPACES.GULSHAN_CREST.id}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.data?.space?.id, SEEDED_SPACES.GULSHAN_CREST.id);
  });
});
