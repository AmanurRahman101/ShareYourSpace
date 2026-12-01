import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createHttpClient, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F9: Role-Aware Onboarding", () => {
  test("F9.1: Newly registered user starts with onboardingCompleted === false", async () => {
    const client = createHttpClient();
    const { user } = await registerUser(client, { role: "BUYER" });
    assert.equal(user.onboardingCompleted, false, "Newly registered user should start with onboardingCompleted: false");
  });

  test("F9.2: POST /api/account/onboarding completes BUYER onboarding with company/phone/bio", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const res = await client.post("/api/account/onboarding", {
      role: "BUYER",
      companyName: "Dhaka FinTech Solutions",
      phone: "+8801711223399",
      bio: "Seeking 5,000 sqft Grade-A office in Gulshan or Banani.",
    });
    assert.equal(res.status, 200, `Expected 200 on BUYER onboarding, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.user?.onboardingCompleted, true);
    assert.equal(res.data?.user?.companyName, "Dhaka FinTech Solutions");
  });

  test("F9.3: POST /api/account/onboarding completes SELLER onboarding with tradeLicenseNo", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });

    const res = await client.post("/api/account/onboarding", {
      role: "SELLER",
      companyName: "Banani Commercial Holdings",
      tradeLicenseNo: "TRAD/DNCC/112233/2026",
      phone: "+8801811223399",
    });
    assert.equal(res.status, 200, `Expected 200 on SELLER onboarding, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.user?.role, "SELLER");
    assert.equal(res.data?.user?.onboardingCompleted, true);
    assert.equal(res.data?.user?.tradeLicenseNo, "TRAD/DNCC/112233/2026");
  });

  test("F9.4: POST /api/account/onboarding completes BROKER onboarding", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BROKER" });

    const res = await client.post("/api/account/onboarding", {
      role: "BROKER",
      companyName: "Meridian CRE Brokers",
      tradeLicenseNo: "TRAD/DSCC/556677/2026",
      bio: "Representing institutional logistics & Grade-A office tenants.",
    });
    assert.equal(res.status, 200, `Expected 200 on BROKER onboarding, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.user?.role, "BROKER");
    assert.equal(res.data?.user?.onboardingCompleted, true);
  });

  test("F9.5: GET /api/auth/me persists onboardingCompleted and updated role fields", async () => {
    const client = createHttpClient();
    await registerUser(client, { role: "BUYER" });
    await client.post("/api/account/onboarding", {
      role: "SELLER",
      companyName: "Persisted Holdings Ltd.",
      tradeLicenseNo: "TRAD/DNCC/990011/2026",
    });

    const me = await client.get("/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.data?.user?.onboardingCompleted, true);
    assert.equal(me.data?.user?.role, "SELLER");
    assert.equal(me.data?.user?.companyName, "Persisted Holdings Ltd.");
  });
});
