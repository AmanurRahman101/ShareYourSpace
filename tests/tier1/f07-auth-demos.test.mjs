import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_USERS } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F7: Email/Password Auth & Non-Admin Demos", () => {
  test("F7.1: POST /api/auth/register creates new BUYER account and sets session cookie", async () => {
    const client = createHttpClient();
    const { user, email } = await registerUser(client, { role: "BUYER" });
    assert.equal(user.email, email);
    assert.equal(user.role, "BUYER");
    assert.ok(client.getCookie("sys_session"), "Expected session cookie after registration");
  });

  test("F7.2: POST /api/auth/login authenticates newly registered email/password", async () => {
    const client = createHttpClient();
    const { email, password } = await registerUser(client, { role: "SELLER" });
    await client.post("/api/auth/logout", {});

    const user = await loginAs(client, { email, password });
    assert.equal(user.email, email);
    assert.equal(user.role, "SELLER");
  });

  test("F7.3: Non-admin sample login BUYER succeeds", async () => {
    const client = createHttpClient();
    const user = await loginAs(client, { demoRole: "BUYER" });
    assert.equal(user.id, SEEDED_USERS.BUYER.id);
    assert.equal(user.role, "BUYER");
  });

  test("F7.4: Non-admin sample login SELLER succeeds", async () => {
    const client = createHttpClient();
    const user = await loginAs(client, { demoRole: "SELLER" });
    assert.equal(user.id, SEEDED_USERS.SELLER.id);
    assert.equal(user.role, "SELLER");
  });

  test("F7.5: Non-admin sample login BROKER succeeds", async () => {
    const client = createHttpClient();
    const user = await loginAs(client, { demoRole: "BROKER" });
    assert.equal(user.id, SEEDED_USERS.BROKER.id);
    assert.equal(user.role, "BROKER");
  });
});
