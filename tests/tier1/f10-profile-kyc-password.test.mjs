import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F10: Profile, KYC & Password Lifecycle", () => {
  test("F10.1: GET /api/account/profile returns authenticated user's profile and KYC fields", async () => {
    const client = createHttpClient();
    const { user } = await registerUser(client, { role: "SELLER" });

    const res = await client.get("/api/account/profile");
    assert.equal(res.status, 200, `Expected 200 on GET /api/account/profile, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.user?.id, user.id);
    assert.ok("kycStatus" in res.data.user);
    assert.ok("nidNumber" in res.data.user);
  });

  test("F10.2: PATCH /api/account/profile updates name, phone, companyName, bio, and avatarColor", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const patchRes = await client.patch("/api/account/profile", {
      name: "Updated E2E Name",
      phone: "+8801711998877",
      companyName: "Updated Capital Ltd.",
      bio: "Commercial expansion lead.",
      avatarColor: "#13795b",
    });
    assert.equal(patchRes.status, 200, `Expected 200 on PATCH /api/account/profile, got ${patchRes.status}: ${patchRes.text}`);
    assert.equal(patchRes.data?.user?.name, "Updated E2E Name");
    assert.equal(patchRes.data?.user?.companyName, "Updated Capital Ltd.");
    assert.equal(patchRes.data?.user?.avatarColor, "#13795b");
  });

  test("F10.3: PATCH /api/account/profile with submitKyc: true transitions kycStatus to PENDING", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "SELLER" });

    const res = await client.patch("/api/account/profile", {
      nidNumber: "1992123456789",
      tradeLicenseNo: "TRAD/DNCC/445566/2026",
      submitKyc: true,
    });
    assert.equal(res.status, 200, `Expected 200 on KYC submission, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.user?.kycStatus, "PENDING");
    assert.equal(res.data?.user?.nidNumber, "1992123456789");
  });

  test("F10.4: POST /api/account/password rotates password and authenticates new password", async () => {
    const client = createHttpClient();
    const { email, password } = await registerUser(client, { role: "BUYER" });
    const newPassword = "NewStrongPass!2026";

    const chgRes = await client.post("/api/account/password", {
      currentPassword: password,
      newPassword,
    });
    assert.equal(chgRes.status, 200, `Expected 200 on password change, got ${chgRes.status}: ${chgRes.text}`);
    assert.equal(chgRes.data?.ok, true);

    await client.post("/api/auth/logout", {});
    const oldAttempt = await client.post("/api/auth/login", { email, password });
    assert.equal(oldAttempt.status, 401, "Old password must be rejected after change");

    const newUser = await loginAs(client, { email, password: newPassword });
    assert.equal(newUser.email, email);
  });

  test("F10.5: POST /api/auth/forgot-password returns ok and devResetToken in non-prod preview", async () => {
    const client = createHttpClient();
    const { email } = await registerUser(client, { role: "BUYER" });
    await client.post("/api/auth/logout", {});

    const res = await client.post("/api/auth/forgot-password", { email });
    assert.equal(res.status, 200, `Expected 200 on forgot-password, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.ok, true);
    assert.ok(res.data?.devResetToken, "Expected devResetToken in local/test non-production mode");
  });

  test("F10.6: POST /api/auth/reset-password resets password, revokes prior session, and allows new login", async () => {
    const client = createHttpClient();
    const { email } = await registerUser(client, { role: "BUYER" });
    const oldSnapshot = client.snapshotCookies();

    const forgotRes = await client.post("/api/auth/forgot-password", { email });
    assert.equal(forgotRes.status, 200);
    const token = forgotRes.data?.devResetToken;
    assert.ok(token, "Expected devResetToken from forgot-password");

    const resetPassword = "ResetSuccess!2026";
    const anon = createHttpClient();
    const resetRes = await anon.post("/api/auth/reset-password", {
      token,
      newPassword: resetPassword,
    });
    assert.equal(resetRes.status, 200, `Expected 200 on reset-password, got ${resetRes.status}: ${resetRes.text}`);
    assert.equal(resetRes.data?.ok, true);

    // Prior session must be invalidated
    const oldSessionClient = createHttpClient();
    oldSessionClient.restoreCookies(oldSnapshot);
    const oldMe = await oldSessionClient.get("/api/auth/me");
    assert.equal(oldMe.data?.user, null, "Session prior to reset-password must be invalidated");

    // Login with reset password works
    const logged = await loginAs(anon, { email, password: resetPassword });
    assert.equal(logged.email, email);
  });
});
