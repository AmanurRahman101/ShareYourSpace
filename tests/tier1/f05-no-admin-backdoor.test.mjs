import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_DEMO_PASSWORD } from "../lib/fixtures.mjs";
import { createHttpClient, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F5: Remove Admin Backdoors", () => {
  test("F5.1: POST /api/auth/login with demoRole ADMIN returns 403 and sets no session cookie", async () => {
    const client = createHttpClient();
    const res = await client.post("/api/auth/login", { demoRole: "ADMIN" });
    assert.equal(res.status, 403, `Expected 403 for demoRole ADMIN, got ${res.status}: ${res.text}`);
    assert.equal(client.getCookie("sys_session"), null, "No session cookie may be set for demoRole ADMIN");
  });

  test("F5.2: POST /api/auth/register cannot create an ADMIN user", async () => {
    const client = createHttpClient();
    const res = await client.post("/api/auth/register", {
      name: "Escalation Attempt",
      email: `esc-${Date.now()}@example.com`,
      phone: "+8801711000222",
      password: "StrongPass!2026",
      role: "ADMIN",
    });
    assert.ok(
      res.status === 400 || res.status === 403,
      `Expected 400/403 when registering with role ADMIN, got ${res.status}: ${res.text}`
    );
    assert.notEqual(res.data?.user?.role, "ADMIN");
  });

  test("F5.3: POST /api/account/onboarding cannot escalate role to ADMIN", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const res = await client.post("/api/account/onboarding", {
      role: "ADMIN",
      companyName: "Evil Corp",
    });
    assert.ok(
      res.status === 400 || res.status === 403,
      `Expected 400/403 when onboarding attempts role ADMIN, got ${res.status}: ${res.text}`
    );

    const me = await client.get("/api/auth/me");
    assert.notEqual(me.data?.user?.role, "ADMIN");
  });

  test("F5.4: PATCH /api/account/profile ignores or rejects privilege/KYC self-escalation fields", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const res = await client.patch("/api/account/profile", {
      name: "Regular Buyer",
      role: "ADMIN",
      status: "ACTIVE",
      kycStatus: "VERIFIED",
      nidVerified: true,
    });
    assert.ok([200, 400, 403].includes(res.status));

    const me = await client.get("/api/auth/me");
    assert.equal(me.data?.user?.role, "BUYER", "Profile patch must never escalate role to ADMIN");
    assert.equal(me.data?.user?.nidVerified, false, "Profile patch must never self-verify NID");
    assert.notEqual(me.data?.user?.kycStatus, "VERIFIED", "Profile patch must never self-approve KYC");
  });

  test("F5.5: /auth page HTML contains no admin credential hints or 1-click admin login", async () => {
    const client = createHttpClient();
    const res = await client.get("/auth");
    assert.equal(res.status, 200);
    assert.equal(
      res.text.includes("admin@shareyourspace.bd"),
      false,
      "/auth HTML must not expose admin@shareyourspace.bd"
    );
    assert.equal(
      res.text.includes(`admin`) && res.text.includes(DEFAULT_DEMO_PASSWORD),
      false,
      "/auth HTML must not expose admin demo password hint"
    );
  });
});
