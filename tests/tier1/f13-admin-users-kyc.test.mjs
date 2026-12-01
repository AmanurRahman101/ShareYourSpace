import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F13: Admin User KYC, Role & Status Management", () => {
  test("F13.1: Admin approves user KYC with kycStatus VERIFIED, nidVerified true, and notes", async () => {
    const target = createHttpClient();
    const { user } = await registerUser(target, { role: "SELLER" });
    await target.patch("/api/account/profile", {
      nidNumber: "1990112233445",
      tradeLicenseNo: "TRAD/DNCC/100200/2026",
      submitKyc: true,
    });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const res = await admin.patch(`/api/admin/users/${user.id}`, {
      kycStatus: "VERIFIED",
      nidVerified: true,
      kycNotes: "NID and trade license verified against registry.",
    });
    assert.equal(res.status, 200, `Expected 200 approving user KYC, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.user?.kycStatus, "VERIFIED");
    assert.equal(res.data?.user?.nidVerified, true);
    assert.equal(res.data?.user?.kycNotes, "NID and trade license verified against registry.");
  });

  test("F13.2: Admin rejects user KYC with kycStatus REJECTED and notes", async () => {
    const target = createHttpClient();
    const { user } = await registerUser(target, { role: "BROKER" });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const res = await admin.patch(`/api/admin/users/${user.id}`, {
      kycStatus: "REJECTED",
      nidVerified: false,
      kycNotes: "Trade license scan expired.",
    });
    assert.equal(res.status, 200, `Expected 200 rejecting user KYC, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.user?.kycStatus, "REJECTED");
    assert.equal(res.data?.user?.nidVerified, false);
    assert.equal(res.data?.user?.kycNotes, "Trade license scan expired.");
  });

  test("F13.3: Admin updates user role and subscriptionTier", async () => {
    const target = createHttpClient();
    const { user } = await registerUser(target, { role: "BUYER" });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const res = await admin.patch(`/api/admin/users/${user.id}`, {
      role: "BROKER",
      subscriptionTier: "GROWTH_BROKER",
    });
    assert.equal(res.status, 200);
    assert.equal(res.data?.user?.role, "BROKER");
    assert.equal(res.data?.user?.subscriptionTier, "GROWTH_BROKER");
  });

  test("F13.4: Admin suspends and reactivates user; reactivated user can log in again", async () => {
    const target = createHttpClient();
    const { user, email, password } = await registerUser(target, { role: "BUYER" });
    await target.post("/api/auth/logout", {});

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const susp = await admin.patch(`/api/admin/users/${user.id}`, { status: "SUSPENDED" });
    assert.equal(susp.status, 200);
    assert.equal(susp.data?.user?.status, "SUSPENDED");

    const blockedLogin = await target.post("/api/auth/login", { email, password });
    assert.equal(blockedLogin.status, 403, "Suspended user login must fail with 403");

    const reactivate = await admin.patch(`/api/admin/users/${user.id}`, { status: "ACTIVE" });
    assert.equal(reactivate.status, 200);
    assert.equal(reactivate.data?.user?.status, "ACTIVE");

    const restored = await loginAs(target, { email, password });
    assert.equal(restored.id, user.id);
  });

  test("F13.5: Admin user mutations record auditLogs entries", async () => {
    const target = createHttpClient();
    const { user } = await registerUser(target, { role: "BUYER" });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const kycNote = `KYC audit log ${Date.now()}`;
    await admin.patch(`/api/admin/users/${user.id}`, {
      kycStatus: "VERIFIED",
      kycNotes: kycNote,
    });

    const ov = await admin.get("/api/admin/overview");
    assert.equal(ov.status, 200);
    assert.ok(
      ov.data?.auditLogs?.some((l) => l.targetId === user.id),
      "Expected admin audit log entry for user mutation"
    );
  });
});
