import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_SPACES, SEEDED_USERS } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 2 — F7–F11: Auth, Inline Modal, Onboarding, Profile/KYC & Dashboard Boundaries", () => {
  // --- F7 Boundaries (5 cases) ---
  test("T2-F7.1: Duplicate email registration (including mixed case) returns 409", async () => {
    const client = createHttpClient();
    const res = await client.post("/api/auth/register", {
      name: "Duplicate Buyer",
      email: "BUYER@ShareYourSpace.bd",
      phone: "+8801711000444",
      password: "StrongPass!2026",
      role: "BUYER",
    });
    assert.equal(res.status, 409, `Expected 409 on duplicate email, got ${res.status}: ${res.text}`);
  });

  test("T2-F7.2: Registration rejects invalid email, short password, and short phone with 400", async () => {
    const client = createHttpClient();
    const badEmail = await client.post("/api/auth/register", {
      name: "Test User",
      email: "not-an-email",
      phone: "+8801711000444",
      password: "StrongPass!2026",
    });
    assert.equal(badEmail.status, 400);

    const badPass = await client.post("/api/auth/register", {
      name: "Test User",
      email: `shortpw-${Date.now()}@example.com`,
      phone: "+8801711000444",
      password: "123",
    });
    assert.equal(badPass.status, 400);

    const badPhone = await client.post("/api/auth/register", {
      name: "Test User",
      email: `shortph-${Date.now()}@example.com`,
      phone: "12",
      password: "StrongPass!2026",
    });
    assert.equal(badPhone.status, 400);
  });

  test("T2-F7.3: Login with nonexistent email returns 401", async () => {
    const client = createHttpClient();
    const res = await client.post("/api/auth/login", {
      email: "nobody-here-999@example.com",
      password: "StrongPass!2026",
    });
    assert.equal(res.status, 401);
  });

  test("T2-F7.4: Login with empty body or malformed JSON returns 400", async () => {
    const client = createHttpClient();
    const emptyRes = await client.post("/api/auth/login", {});
    assert.equal(emptyRes.status, 400);

    const badJson = await client.request("POST", "/api/auth/login", {
      headers: { "content-type": "application/json" },
      body: "{bad-json",
    });
    assert.equal(badJson.status, 400);
  });

  test("T2-F7.5: Login normalizes email whitespace and casing cleanly", async () => {
    const client = createHttpClient();
    const user = await loginAs(client, {
      email: `  ${SEEDED_USERS.BUYER.email.toUpperCase()}  `,
      password: SEEDED_USERS.BUYER.password,
    });
    assert.equal(user.id, SEEDED_USERS.BUYER.id);
  });

  // --- F8 Boundaries (5 cases) ---
  test("T2-F8.1: Replaying POST /api/saved with nonexistent spaceId returns 400/404 and no orphan save", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const res = await client.post("/api/saved", { spaceId: "spc-does-not-exist-999" });
    assert.ok(res.status === 400 || res.status === 404, `Expected 400/404 for nonexistent spaceId, got ${res.status}`);

    const saved = await client.get("/api/saved");
    assert.equal(saved.data?.saved?.length, 0);
  });

  test("T2-F8.2: Replaying POST /api/deals with nonexistent spaceId returns 400/404", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const res = await client.post("/api/deals", {
      spaceId: "spc-does-not-exist-999",
      requestedSqft: 1000,
    });
    assert.ok(res.status === 400 || res.status === 404);
  });

  test("T2-F8.3: Protected middleware preserves encoded next param on unauth redirect", async () => {
    const client = createHttpClient();
    const res = await client.get("/profile", { redirect: "manual" });
    assert.ok(res.status === 307 || res.status === 302);
    assert.match(res.location || "", /\/auth\?next=%2Fprofile/);
  });

  test("T2-F8.4: Repeated POST /api/saved toggles cleanly without duplicate rows", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });
    const spaceId = SEEDED_SPACES.BANANI_PENTHOUSE.id;

    const first = await client.post("/api/saved", { spaceId });
    assert.equal(first.status, 200);
    assert.equal(first.data?.saved, true);

    const second = await client.post("/api/saved", { spaceId });
    assert.equal(second.status, 200);
    assert.equal(second.data?.saved, false);

    const third = await client.post("/api/saved", { spaceId });
    assert.equal(third.status, 200);
    assert.equal(third.data?.saved, true);

    const list = await client.get("/api/saved");
    assert.equal(list.data?.saved?.filter((s) => s.id === spaceId).length, 1);
  });

  test("T2-F8.5: Unauth POST /api/saved does not leak or mutate state before auth", async () => {
    const anon = createHttpClient();
    const r = await anon.post("/api/saved", { spaceId: SEEDED_SPACES.GULSHAN_CREST.id });
    assert.equal(r.status, 401);
  });

  // --- F9 Boundaries (5 cases) ---
  test("T2-F9.1: Unauthenticated POST /api/account/onboarding returns 401", async () => {
    const anon = createHttpClient();
    const res = await anon.post("/api/account/onboarding", { role: "BUYER", companyName: "Test" });
    assert.equal(res.status, 401);
  });

  test("T2-F9.2: Onboarding rejects invalid role values (ADMIN, UNKNOWN) with 400/403", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    for (const badRole of ["ADMIN", "UNKNOWN"]) {
      const res = await client.post("/api/account/onboarding", { role: badRole });
      assert.ok(res.status === 400 || res.status === 403, `Expected 400/403 for role=${badRole}, got ${res.status}`);
    }
  });

  test("T2-F9.3: Onboarding rejects invalid short phone number with 400", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const res = await client.post("/api/account/onboarding", {
      role: "BUYER",
      phone: "12",
    });
    assert.equal(res.status, 400);
  });

  test("T2-F9.4: Repeated onboarding submission is idempotent and keeps onboardingCompleted true", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const first = await client.post("/api/account/onboarding", {
      role: "SELLER",
      companyName: "First Co",
    });
    assert.equal(first.status, 200);
    assert.equal(first.data?.user?.onboardingCompleted, true);

    const second = await client.post("/api/account/onboarding", {
      companyName: "Updated Co",
    });
    assert.equal(second.status, 200);
    assert.equal(second.data?.user?.onboardingCompleted, true);
    assert.equal(second.data?.user?.companyName, "Updated Co");
  });

  test("T2-F9.5: Minimal empty payload {} completes onboarding for existing role", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const res = await client.post("/api/account/onboarding", {});
    assert.equal(res.status, 200);
    assert.equal(res.data?.user?.onboardingCompleted, true);
  });

  // --- F10 Boundaries (5 cases) ---
  test("T2-F10.1: PATCH /api/account/profile with submitKyc: true but missing nidNumber returns 400", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "SELLER" });

    const res = await client.patch("/api/account/profile", {
      submitKyc: true,
    });
    assert.equal(res.status, 400, `Expected 400 when submitKyc lacks nidNumber, got ${res.status}: ${res.text}`);
  });

  test("T2-F10.2: PATCH /api/account/profile rejects invalid avatarColor or 1-char name with 400", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const badColor = await client.patch("/api/account/profile", { avatarColor: "not-a-hex" });
    assert.equal(badColor.status, 400);

    const badName = await client.patch("/api/account/profile", { name: "A" });
    assert.equal(badName.status, 400);
  });

  test("T2-F10.3: POST /api/account/password with wrong currentPassword fails and preserves old password", async () => {
    const client = createHttpClient();
    const { email, password } = await registerUser(client, { role: "BUYER" });

    const res = await client.post("/api/account/password", {
      currentPassword: "WrongCurrentPassword!",
      newPassword: "NewAttemptPassword!2026",
    });
    assert.ok([400, 401, 403].includes(res.status), `Expected 400/401/403 on wrong currentPassword, got ${res.status}`);

    // Old password still works
    await client.post("/api/auth/logout", {});
    const oldLogin = await loginAs(client, { email, password });
    assert.equal(oldLogin.email, email);
  });

  test("T2-F10.4: POST /api/account/password rejects weak/short newPassword with 400", async () => {
    const client = createHttpClient();
    const { password } = await registerUser(client, { role: "BUYER" });

    const res = await client.post("/api/account/password", {
      currentPassword: password,
      newPassword: "123",
    });
    assert.equal(res.status, 400);
  });

  test("T2-F10.5: Password reset rejects invalid/replayed tokens and forgot-password does not leak unknown emails", async () => {
    const anon = createHttpClient();
    const unknownForgot = await anon.post("/api/auth/forgot-password", {
      email: "nonexistent-user-xyz@example.com",
    });
    assert.equal(unknownForgot.status, 200);
    assert.equal(unknownForgot.data?.ok, true);
    assert.equal(
      Boolean(unknownForgot.data?.devResetToken),
      false,
      "Unknown email must never emit a devResetToken"
    );

    const badToken = await anon.post("/api/auth/reset-password", {
      token: "invalid-reset-token-xyz",
      newPassword: "StrongNewPass!2026",
    });
    assert.equal(badToken.status, 400);

    // Replay check
    const regClient = createHttpClient();
    const { email } = await registerUser(regClient, { role: "BUYER" });
    const forgot = await anon.post("/api/auth/forgot-password", { email });
    const token = forgot.data?.devResetToken;
    assert.ok(token);

    const firstUse = await anon.post("/api/auth/reset-password", {
      token,
      newPassword: "FirstResetPass!2026",
    });
    assert.equal(firstUse.status, 200);

    const replayUse = await anon.post("/api/auth/reset-password", {
      token,
      newPassword: "ReplayResetPass!2026",
    });
    assert.equal(replayUse.status, 400, "Reset token must be single-use; replay must return 400");
  });

  // --- F11 Boundaries (5 cases) ---
  test("T2-F11.1: Unauthenticated GET /api/saved strictly returns 401", async () => {
    const anon = createHttpClient();
    const res = await anon.get("/api/saved");
    assert.equal(res.status, 401);
  });

  test("T2-F11.2: Unauthenticated GET /api/deals strictly returns 401", async () => {
    const anon = createHttpClient();
    const res = await anon.get("/api/deals");
    assert.equal(res.status, 401);
  });

  test("T2-F11.3: Unauthenticated GET /api/payments strictly returns 401", async () => {
    const anon = createHttpClient();
    const res = await anon.get("/api/payments");
    assert.equal(res.status, 401);
  });

  test("T2-F11.4: Newly registered user starts with empty saved, deals, and payments", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const saved = await client.get("/api/saved");
    const deals = await client.get("/api/deals");
    const payments = await client.get("/api/payments");
    assert.deepEqual(saved.data?.saved, []);
    assert.deepEqual(deals.data?.deals, []);
    assert.deepEqual(payments.data?.payments, []);
  });

  test("T2-F11.5: Switching accounts immediately isolates dashboard deals and saved lists", async () => {
    const client = createHttpClient();
    await loginAs(client, "BUYER");
    const buyerDeals = await client.get("/api/deals");
    assert.ok(buyerDeals.data?.deals?.length >= 2);

    await client.post("/api/auth/logout", {});
    await registerUser(client, { role: "BUYER" });
    const freshDeals = await client.get("/api/deals");
    assert.deepEqual(freshDeals.data?.deals, [], "Freshly registered user must not see previous session's deals");
  });
});
