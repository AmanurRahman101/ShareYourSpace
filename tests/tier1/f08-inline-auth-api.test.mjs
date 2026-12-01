import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_SPACES, makeValidSpacePayload } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F8: Inline Auth & Return-to-Action Continuation (API Contract)", () => {
  test("F8.1: Unauth shortlist returns 401; after inline login, replaying POST /api/saved persists", async () => {
    const client = createHttpClient();
    const spaceId = SEEDED_SPACES.BANANI_PENTHOUSE.id;

    const unauth = await client.post("/api/saved", { spaceId });
    assert.equal(unauth.status, 401);

    await registerUser(client, { role: "BUYER" });
    const replay = await client.post("/api/saved", { spaceId });
    assert.equal(replay.status, 200);
    assert.equal(replay.data?.saved, true);

    const saved = await client.get("/api/saved");
    assert.ok(saved.data?.saved?.some((s) => s.id === spaceId));
  });

  test("F8.2: Unauth inquiry returns 401; after inline login, replaying POST /api/deals creates deal", async () => {
    const client = createHttpClient();
    const payload = {
      spaceId: SEEDED_SPACES.GULSHAN_CREST.id,
      requestedSqft: 3100,
      offeredPriceBdt: 230,
    };

    const unauth = await client.post("/api/deals", payload);
    assert.equal(unauth.status, 401);

    await registerUser(client, { role: "BUYER" });
    const replay = await client.post("/api/deals", payload);
    assert.equal(replay.status, 201);
    assert.ok(replay.data?.deal?.id);
  });

  test("F8.3: Unauth space publish returns 401; after inline SELLER login, replaying POST /api/spaces succeeds", async () => {
    const client = createHttpClient();
    const payload = makeValidSpacePayload();

    const unauth = await client.post("/api/spaces", payload);
    assert.equal(unauth.status, 401);

    await loginAs(client, "SELLER");
    const replay = await client.post("/api/spaces", payload);
    assert.equal(replay.status, 201);
    assert.ok(replay.data?.space?.id);
  });

  test("F8.4: Unauth payment returns 401; after inline login, replaying POST /api/payments succeeds", async () => {
    const client = createHttpClient();
    const payload = {
      paymentType: "SUBSCRIPTION",
      method: "BKASH",
      amountBdt: 4999,
      payerPhoneOrAccount: "01711223344",
      description: "Growth Broker Subscription",
      metadata: { subscriptionTier: "GROWTH_BROKER" },
    };

    const unauth = await client.post("/api/payments", payload);
    assert.equal(unauth.status, 401);

    await registerUser(client, { role: "BROKER" });
    const replay = await client.post("/api/payments", payload);
    assert.equal(replay.status, 201);
    assert.ok(replay.data?.receipt?.referenceCode);
  });

  test("F8.5: /api/auth/me immediately reflects authenticated user post-login for modal callback resumption", async () => {
    const client = createHttpClient();
    const before = await client.get("/api/auth/me");
    assert.equal(before.data?.user, null);

    const logged = await loginAs(client, "BUYER");
    const after = await client.get("/api/auth/me");
    assert.equal(after.data?.user?.id, logged.id);
    assert.equal(after.data?.user?.role, "BUYER");
  });
});
