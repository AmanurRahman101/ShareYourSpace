import { describe, test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PROJECT_ROOT } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 1 — F2: Session & Secret Hardening", () => {
  test("F2.1: Login sets httpOnly sys_session cookie and /api/auth/me returns PublicUser without secrets", async () => {
    const client = createHttpClient();
    const user = await loginAs(client, "BUYER");
    const cookieHeader = client.getLastSetCookies().find((c) => c.startsWith("sys_session="));
    assert.ok(cookieHeader, "Expected Set-Cookie header for sys_session");
    assert.match(cookieHeader, /HttpOnly/i, "Session cookie must be HttpOnly");

    const meRes = await client.get("/api/auth/me");
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data?.user?.id, user.id);
    assert.equal("passwordHash" in meRes.data.user, false, "PublicUser must not expose passwordHash");
    assert.equal("tokenVersion" in meRes.data.user, false, "PublicUser must not expose tokenVersion");
  });

  test("F2.2: Logout clears sys_session cookie and subsequent /api/auth/me & protected API fail", async () => {
    const client = createHttpClient();
    await loginAs(client, "BUYER");

    const outRes = await client.post("/api/auth/logout", {});
    assert.equal(outRes.status, 200);
    assert.equal(client.getCookie("sys_session"), null, "sys_session cookie should be cleared on logout");

    const meRes = await client.get("/api/auth/me");
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data?.user, null);

    const profRes = await client.get("/api/account/profile");
    assert.equal(profRes.status, 401);
  });

  test("F2.3: Changing password increments tokenVersion and immediately invalidates prior session cookie", async () => {
    const client = createHttpClient();
    const { email } = await registerUser(client, { role: "BUYER" });
    const oldCookieSnapshot = client.snapshotCookies();

    const changeRes = await client.post("/api/account/password", {
      currentPassword: "StrongPass!2026",
      newPassword: "RotatedPass!2026",
    });
    assert.equal(changeRes.status, 200, `Expected password change 200, got ${changeRes.status}: ${changeRes.text}`);

    // Current client should still be authenticated with rotated token
    const meCurrent = await client.get("/api/auth/me");
    assert.equal(meCurrent.data?.user?.email, email);

    // Prior captured session cookie must be rejected due to tokenVersion mismatch
    const staleClient = createHttpClient();
    staleClient.restoreCookies(oldCookieSnapshot);
    const meStale = await staleClient.get("/api/auth/me");
    assert.equal(meStale.data?.user, null, "Old session cookie must be invalidated after password change");
    const profStale = await staleClient.get("/api/account/profile");
    assert.equal(profStale.status, 401);
  });

  test("F2.4: Suspending an active user immediately invalidates their active session", async () => {
    const userClient = createHttpClient();
    const { user } = await registerUser(userClient, { role: "BUYER" });

    const beforeMe = await userClient.get("/api/auth/me");
    assert.equal(beforeMe.data?.user?.id, user.id);

    const adminClient = createHttpClient();
    await loginAs(adminClient, "ADMIN");
    const suspRes = await adminClient.patch(`/api/admin/users/${user.id}`, {
      status: "SUSPENDED",
    });
    assert.equal(suspRes.status, 200, `Admin suspend failed: ${suspRes.text}`);

    const afterMe = await userClient.get("/api/auth/me");
    assert.equal(afterMe.data?.user, null, "Suspended user's active cookie must fail getCurrentUser()");

    const afterProf = await userClient.get("/api/account/profile");
    assert.equal(afterProf.status, 401, "Suspended user must receive 401 on protected endpoint");
  });

  test("F2.5: Production environment fails fast when AUTH_SECRET is missing", () => {
    const tsxCli = path.join(PROJECT_ROOT, "node_modules", "tsx", "dist", "cli.mjs");
    const env = { ...process.env, NODE_ENV: "production" };
    delete env.AUTH_SECRET;

    const res = spawnSync(
      process.execPath,
      [
        tsxCli,
        "-e",
        `import { createSessionToken } from "./src/modules/auth/session";
         (async () => {
           await createSessionToken({ id: "u1", email: "a@b.com", role: "BUYER", tokenVersion: 1 } as any);
         })().then(() => process.exit(0)).catch((e) => { console.error(e?.message || e); process.exit(2); });`,
      ],
      {
        cwd: PROJECT_ROOT,
        env,
        encoding: "utf8",
        stdio: "pipe",
      }
    );

    assert.notEqual(
      res.status,
      0,
      `Expected production session signing without AUTH_SECRET to fail fast, got exit 0`
    );
  });
});
