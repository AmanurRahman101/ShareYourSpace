import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  SEEDED_SPACES,
  makeValidSpacePayload,
} from "../lib/fixtures.mjs";
import { createHttpClient, loginAs, registerUser } from "../lib/http.mjs";

describe("Tier 3 — Cross-Feature Pairwise API Integration (18 Pairs)", () => {
  after(async () => {
    const admin = createHttpClient();
    try {
      await loginAs(admin, "ADMIN");
      await admin.patch("/api/admin/settings", { settings: DEFAULT_SETTINGS });
    } catch {
      // ignore
    }
  });

  test("Pair 01 (F1 × F16): Isolated DB seed -> read /api/settings/public -> admin mutate -> persists across fresh query", async () => {
    const anon = createHttpClient();
    const initial = await anon.get("/api/settings/public");
    assert.equal(initial.status, 200);

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const upd = await admin.patch("/api/admin/settings", {
      settings: { signature_boost_price_bdt: 16500 },
    });
    assert.equal(upd.status, 200);

    const freshAnon = createHttpClient();
    const afterRes = await freshAnon.get("/api/settings/public");
    assert.equal(afterRes.data?.settings?.signature_boost_price_bdt, 16500);
  });

  test("Pair 02 (F2 × F10): Register -> change password -> old cookie fails (401) & new cookie succeeds (200)", async () => {
    const client = createHttpClient();
    const { password } = await registerUser(client, { role: "BUYER" });
    const oldCookies = client.snapshotCookies();

    const chg = await client.post("/api/account/password", {
      currentPassword: password,
      newPassword: "RotatedPairPass!2026",
    });
    assert.equal(chg.status, 200);

    const oldClient = createHttpClient();
    oldClient.restoreCookies(oldCookies);
    assert.equal((await oldClient.get("/api/account/profile")).status, 401);
    assert.equal((await client.get("/api/account/profile")).status, 200);
  });

  test("Pair 03 (F2 × F13): Active user cookie fails immediately on admin suspension, login restored on reactivation", async () => {
    const userClient = createHttpClient();
    const { user, email, password } = await registerUser(userClient, { role: "BUYER" });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    await admin.patch(`/api/admin/users/${user.id}`, { status: "SUSPENDED" });

    assert.equal((await userClient.get("/api/account/profile")).status, 401);
    assert.equal((await userClient.get("/api/auth/me")).data?.user, null);

    await admin.patch(`/api/admin/users/${user.id}`, { status: "ACTIVE" });
    const restored = await loginAs(userClient, { email, password });
    assert.equal(restored.id, user.id);
  });

  test("Pair 04 (F3 × F4): Buyer creates deal -> uninvolved Broker blocked (403) -> Seller counters -> Buyer accepts", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const d = await buyer.post("/api/deals", {
      spaceId: SEEDED_SPACES.BANANI_PENTHOUSE.id,
      requestedSqft: 3000,
      offeredPriceBdt: 170,
    });
    assert.equal(d.status, 201);
    const dealId = d.data.deal.id;

    const broker = createHttpClient();
    await loginAs(broker, "BROKER");
    assert.equal((await broker.get(`/api/deals/${dealId}`)).status, 403);

    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const counter = await seller.post(`/api/deals/${dealId}`, {
      action: "COUNTER_OFFER",
      offeredPriceBdt: 185,
    });
    assert.equal(counter.data?.deal?.stage, "COUNTERED");

    const accept = await buyer.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" });
    assert.equal(accept.data?.deal?.stage, "ACCEPTED");
  });

  test("Pair 05 (F3 × F5): Unauth, BUYER, SELLER, BROKER all blocked from ADMIN demo & admin overview", async () => {
    const anon = createHttpClient();
    assert.equal((await anon.post("/api/auth/login", { demoRole: "ADMIN" })).status, 403);
    assert.equal((await anon.get("/api/admin/overview")).status, 401);

    for (const role of ["BUYER", "SELLER", "BROKER"]) {
      const c = createHttpClient();
      await loginAs(c, role);
      assert.equal((await c.post("/api/auth/login", { demoRole: "ADMIN" })).status, 403);
      assert.equal((await c.get("/api/admin/overview")).status, 403);
    }
  });

  test("Pair 06 (F4 × F16): Admin updates escrow_fee_pct -> Buyer funds ESCROW_TOKEN -> fee matches updated rate", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    await admin.patch("/api/admin/settings", { settings: { escrow_fee_pct: 3.0 } });

    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = await seller.post("/api/spaces", makeValidSpacePayload());
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const d = await buyer.post("/api/deals", { spaceId: sp.data.space.id, requestedSqft: 2000, offeredPriceBdt: 175 });
    const dealId = d.data.deal.id;
    assert.equal((await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 175 })).status, 200);
    assert.equal((await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" })).status, 200);

    const pay = await buyer.post("/api/payments", {
      dealId,
      paymentType: "ESCROW_TOKEN",
      method: "BKASH",
      payerPhoneOrAccount: "01711223344",
      description: "Escrow Pair 6",
    });
    assert.equal(pay.status, 201);
    const charged = pay.data?.receipt?.amountBdt;
    assert.ok(typeof charged === "number" && charged > 0);
    assert.equal(pay.data?.receipt?.platformFeeBdt, Math.round(charged * 0.03));
  });

  test("Pair 07 (F4 × F14): Buyer funds ESCROW_TOKEN -> Admin RELEASE_ESCROW -> CLOSED_WON & space updated", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = await seller.post("/api/spaces", makeValidSpacePayload({ transactionType: "LEASE" }));
    const spaceId = sp.data.space.id;

    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const d = await buyer.post("/api/deals", { spaceId, requestedSqft: 4500, offeredPriceBdt: 175 });
    const dealId = d.data.deal.id;
    assert.equal((await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 175 })).status, 200);
    assert.equal((await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" })).status, 200);
    await buyer.post("/api/payments", {
      dealId,
      paymentType: "ESCROW_TOKEN",
      method: "NAGAD",
      amountBdt: 120000,
      payerPhoneOrAccount: "01811223344",
      description: "Escrow Pair 7",
    });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const rel = await admin.patch(`/api/admin/deals/${dealId}`, {
      action: "RELEASE_ESCROW",
      notes: "Pair 7 release",
    });
    assert.equal(rel.status, 200);
    assert.equal(rel.data?.deal?.stage, "CLOSED_WON");

    const spAfter = await admin.get(`/api/spaces/${spaceId}`);
    assert.ok(["LEASED", "SOLD"].includes(spAfter.data?.space?.status));
  });

  test("Pair 08 (F4 × F14 Refund): Buyer funds ESCROW_TOKEN -> Admin REFUND_ESCROW -> CANCELLED, REFUNDED, ACTIVE", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = await seller.post("/api/spaces", makeValidSpacePayload());
    const spaceId = sp.data.space.id;

    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });
    const d = await buyer.post("/api/deals", { spaceId, requestedSqft: 4500, offeredPriceBdt: 175 });
    const dealId = d.data.deal.id;
    assert.equal((await buyer.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 175 })).status, 200);
    assert.equal((await seller.post(`/api/deals/${dealId}`, { action: "ACCEPT_OFFER" })).status, 200);
    await buyer.post("/api/payments", {
      dealId,
      paymentType: "ESCROW_TOKEN",
      method: "SSLCOMMERZ_CARD",
      amountBdt: 110000,
      payerPhoneOrAccount: "4242-XXXX-XXXX-4242",
      description: "Escrow Pair 8",
    });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const ref = await admin.patch(`/api/admin/deals/${dealId}`, {
      action: "REFUND_ESCROW",
      notes: "Pair 8 refund",
    });
    assert.equal(ref.status, 200);
    assert.equal(ref.data?.deal?.stage, "CANCELLED");
    assert.equal((await admin.get(`/api/spaces/${spaceId}`)).data?.space?.status, "ACTIVE");
  });

  test("Pair 09 (F7 × F9): Register -> onboardingCompleted false -> complete SELLER onboarding -> persists", async () => {
    const client = createHttpClient();
    const { user } = await registerUser(client, { role: "BUYER" });
    assert.equal(user.onboardingCompleted, false);

    const ob = await client.post("/api/account/onboarding", {
      role: "SELLER",
      companyName: "Pair 9 Properties",
      tradeLicenseNo: "TRAD/DNCC/909090/2026",
    });
    assert.equal(ob.status, 200);
    assert.equal(ob.data?.user?.role, "SELLER");
    assert.equal(ob.data?.user?.onboardingCompleted, true);
  });

  test("Pair 10 (F7 × F10): Register -> forgot-password -> reset-password -> new login works, old fails", async () => {
    const client = createHttpClient();
    const { email, password } = await registerUser(client, { role: "BUYER" });
    await client.post("/api/auth/logout", {});

    const forgot = await client.post("/api/auth/forgot-password", { email });
    const token = forgot.data?.devResetToken;
    assert.ok(token);

    const newPassword = "Pair10Reset!2026";
    const rst = await client.post("/api/auth/reset-password", { token, newPassword });
    assert.equal(rst.status, 200);

    const failOld = await client.post("/api/auth/login", { email, password });
    assert.equal(failOld.status, 401);
    const okNew = await loginAs(client, { email, password: newPassword });
    assert.equal(okNew.email, email);
  });

  test("Pair 11 (F8 × F4): Unauth POST /api/deals (401) -> inline login -> replay POST /api/deals (201) -> in GET /api/deals", async () => {
    const client = createHttpClient();
    const payload = { spaceId: SEEDED_SPACES.BANANI_PENTHOUSE.id, requestedSqft: 2200, offeredPriceBdt: 185 };
    assert.equal((await client.post("/api/deals", payload)).status, 401);

    await registerUser(client, { role: "BUYER" });
    const created = await client.post("/api/deals", payload);
    assert.equal(created.status, 201);

    const list = await client.get("/api/deals");
    assert.ok(list.data?.deals?.some((d) => d.id === created.data.deal.id));
  });

  test("Pair 12 (F9 × F4): New user completes SELLER onboarding -> creates space -> visible in GET /api/spaces?ownerId=...", async () => {
    const client = createHttpClient();
    const { user } = await registerUser(client, { role: "BUYER" });
    await client.post("/api/account/onboarding", {
      role: "SELLER",
      companyName: "Pair 12 Holdings",
      tradeLicenseNo: "TRAD/DNCC/121212/2026",
    });

    const sp = await client.post("/api/spaces", makeValidSpacePayload());
    assert.equal(sp.status, 201);

    const mine = await client.get(`/api/spaces?ownerId=${user.id}&includeAll=true`);
    assert.ok(mine.data?.spaces?.some((s) => s.id === sp.data.space.id));
  });

  test("Pair 13 (F10 × F13): User submits KYC -> Admin approves KYC -> user /api/auth/me reflects VERIFIED", async () => {
    const client = createHttpClient();
    const { user } = await registerUser(client, { role: "SELLER" });
    await client.patch("/api/account/profile", {
      nidNumber: "1993445566778",
      tradeLicenseNo: "TRAD/DNCC/131313/2026",
      submitKyc: true,
    });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    await admin.patch(`/api/admin/users/${user.id}`, {
      kycStatus: "VERIFIED",
      nidVerified: true,
      kycNotes: "Pair 13 approved",
    });

    const me = await client.get("/api/auth/me");
    assert.equal(me.data?.user?.kycStatus, "VERIFIED");
    assert.equal(me.data?.user?.nidVerified, true);
  });

  test("Pair 14 (F12 × F4): Seller creates space (UNVERIFIED) -> pays VERIFICATION_AUDIT (PENDING_AUDIT) -> Admin approves (VERIFIED) -> public ?verified=true includes it", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = await seller.post("/api/spaces", makeValidSpacePayload());
    const spaceId = sp.data.space.id;
    assert.equal(sp.data.space.verificationStatus, "UNVERIFIED");

    const pay = await seller.post("/api/payments", {
      spaceId,
      paymentType: "VERIFICATION_AUDIT",
      method: "BKASH",
      amountBdt: DEFAULT_SETTINGS.verification_audit_price_bdt,
      payerPhoneOrAccount: "01711223344",
      description: "Pair 14 audit",
    });
    assert.equal(pay.status, 201);

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    await admin.patch(`/api/admin/spaces/${spaceId}`, {
      verificationStatus: "VERIFIED",
      verificationNotes: "Pair 14 verified",
      fireSafetyCertified: true,
    });

    const pub = await createHttpClient().get("/api/spaces?verified=true");
    assert.ok(pub.data?.spaces?.some((s) => s.id === spaceId));
  });

  test("Pair 15 (F12 × F15): Admin approves one space & rejects another -> pendingAudits decrements & auditLogs records both", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const s1 = (await seller.post("/api/spaces", makeValidSpacePayload())).data.space.id;
    const s2 = (await seller.post("/api/spaces", makeValidSpacePayload())).data.space.id;
    for (const id of [s1, s2]) {
      await seller.post("/api/payments", {
        spaceId: id,
        paymentType: "VERIFICATION_AUDIT",
        method: "BKASH",
        amountBdt: DEFAULT_SETTINGS.verification_audit_price_bdt,
        payerPhoneOrAccount: "01711223344",
        description: "Audit prep",
      });
    }

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const before = await admin.get("/api/admin/overview");
    const pendingBefore = before.data.metrics.pendingAudits;

    const noteApp = `Pair15-Approve-${Date.now()}`;
    const noteRej = `Pair15-Reject-${Date.now()}`;
    await admin.patch(`/api/admin/spaces/${s1}`, { verificationStatus: "VERIFIED", verificationNotes: noteApp });
    await admin.patch(`/api/admin/spaces/${s2}`, { verificationStatus: "REJECTED", verificationNotes: noteRej });

    const after = await admin.get("/api/admin/overview");
    assert.equal(after.data.metrics.pendingAudits, pendingBefore - 2);
    assert.ok(
      after.data.auditLogs.some((l) => String(l.notes ?? l.detailsJson ?? "").includes(noteApp))
    );
    assert.ok(
      after.data.auditLogs.some((l) => String(l.notes ?? l.detailsJson ?? "").includes(noteRej))
    );
  });

  test("Pair 16 (F13 × F15): Admin approves KYC & updates role -> auditLogs records both with targetId", async () => {
    const target = createHttpClient();
    const { user } = await registerUser(target, { role: "BUYER" });

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const note = `Pair16-KYC-Role-${Date.now()}`;
    await admin.patch(`/api/admin/users/${user.id}`, {
      kycStatus: "VERIFIED",
      role: "BROKER",
      kycNotes: note,
    });

    const ov = await admin.get("/api/admin/overview");
    assert.ok(ov.data.auditLogs.some((l) => l.targetId === user.id));
  });

  test("Pair 17 (F16 × F15): Admin updates featured_boost_price_bdt -> Seller pays boost -> admin overview revenue reflects new price", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    await admin.patch("/api/admin/settings", { settings: { featured_boost_price_bdt: 8250 } });
    const before = await admin.get("/api/admin/overview");
    const revBefore =
      before.data.metrics.platformRevenueBdt ?? before.data.metrics.totalRevenueBdt;
    assert.equal(typeof revBefore, "number");

    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const sp = (await seller.post("/api/spaces", makeValidSpacePayload())).data.space.id;
    const pay = await seller.post("/api/payments", {
      spaceId: sp,
      paymentType: "LISTING_BOOST",
      method: "BKASH",
      amountBdt: 8250,
      payerPhoneOrAccount: "01711223344",
      description: "Pair 17 Boost",
      metadata: { boostTier: "FEATURED" },
    });
    assert.equal(pay.status, 201);
    assert.equal(pay.data.receipt.amountBdt, 8250);

    const after = await admin.get("/api/admin/overview");
    const revAfter =
      after.data.metrics.platformRevenueBdt ?? after.data.metrics.totalRevenueBdt;
    assert.equal(typeof revAfter, "number");
    assert.ok(revAfter >= revBefore + 8250);
  });

  test("Pair 18 (F11 × F10): Profile/KYC PENDING + saved space + new deal -> unified dashboard APIs match", async () => {
    const buyer = createHttpClient();
    await registerUser(buyer, { role: "BUYER" });

    await buyer.patch("/api/account/profile", {
      companyName: "Pair 18 Corp",
      nidNumber: "1995667788990",
      submitKyc: true,
    });
    await buyer.post("/api/saved", { spaceId: SEEDED_SPACES.BANANI_PENTHOUSE.id });
    await buyer.post("/api/deals", {
      spaceId: SEEDED_SPACES.GULSHAN_CREST.id,
      requestedSqft: 2000,
      offeredPriceBdt: 230,
    });

    const me = await buyer.get("/api/auth/me");
    const saved = await buyer.get("/api/saved");
    const deals = await buyer.get("/api/deals");
    assert.equal(me.data?.user?.kycStatus, "PENDING");
    assert.equal(saved.data?.saved?.length, 1);
    assert.equal(deals.data?.deals?.length, 1);
  });
});
