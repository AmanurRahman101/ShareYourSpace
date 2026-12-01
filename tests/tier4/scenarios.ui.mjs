import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_DEMO_PASSWORD,
  DEFAULT_SETTINGS,
  SEEDED_DEALS,
  SEEDED_SPACES,
  SEEDED_USERS,
  makeValidSpacePayload,
} from "../lib/fixtures.mjs";
import { createHttpClient, getBaseUrl, loginAs, registerUser } from "../lib/http.mjs";
import {
  VIEWPORTS,
  assertNoClippedControls,
  assertNoHorizontalOverflow,
  attachErrorCollectors,
  createConfiguredContext,
  launchBrowser,
  loginViaUi,
  setTheme,
} from "../lib/browser.mjs";

describe("Tier 4 — Real-World End-to-End Application Scenarios (9 Scenarios)", () => {
  let browser;
  const baseUrl = getBaseUrl();

  before(async () => {
    browser = await launchBrowser();
  });

  after(async () => {
    await browser?.close();
    const admin = createHttpClient();
    try {
      await loginAs(admin, "ADMIN");
      await admin.patch("/api/admin/settings", { settings: DEFAULT_SETTINGS });
    } catch {
      // ignore
    }
  });

  test("Scenario 1: Complete Buyer Journey (Browse -> Inline Shortlist -> Inline Inquiry -> Deal Room -> NDA -> LOI -> Escrow)", async () => {
    const uniqueEmail = `t4-buyer-${Date.now()}@example.com`;
    const apiReg = createHttpClient();
    await registerUser(apiReg, { email: uniqueEmail, password: "StrongPass!2026", role: "BUYER" });

    const buyerCtx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await buyerCtx.newPage();
    const errors = attachErrorCollectors(page);
    try {
      // 1. Browse /explore while signed out & filter
      await page.goto(`${baseUrl}/explore`, { waitUntil: "domcontentloaded" });
      await page.locator("main").getByPlaceholder(/Search Gulshan/i).fill("Glass Crest");
      await page.getByText(/Glass Crest Tower/i).first().waitFor({ timeout: 10000 });

      // 2. Click Shortlist while signed out -> inline AuthDialog opens
      await page.getByRole("button", { name: /Save space/i }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ timeout: 5000 });

      // 3. Sign in inline -> shortlist persists
      await dialog.getByLabel(/Email/i).first().fill(uniqueEmail);
      await dialog.getByLabel(/Password/i).first().fill("StrongPass!2026");
      const [saveRes] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/saved") && r.request().method() === "POST"),
        dialog.locator("form button[type='submit']").first().click(),
      ]);
      assert.equal(saveRes.status(), 200, "Expected POST /api/saved to return 200 after inline sign-in");
      await dialog.waitFor({ state: "hidden", timeout: 5000 });

      // Verify shortlist persisted across reload and on /dashboard
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.goto(`${baseUrl}/dashboard`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("main#main-content", { timeout: 10000 });
      await page.getByText(/Glass Crest Tower/i).first().waitFor({ timeout: 10000 });

      // 4. Fresh signed-out context on SpaceDetail -> inline inquiry resumes Deal Room
      const inquiryCtx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
      const inqPage = await inquiryCtx.newPage();
      const inqErrors = attachErrorCollectors(inqPage);
      try {
        await inqPage.goto(`${baseUrl}/spaces/${SEEDED_SPACES.GULSHAN_CREST.slug}`, {
          waitUntil: "domcontentloaded",
        });
        await inqPage.getByRole("button", { name: /Open Deal Room & Submit LOI/i }).click();
        const inqDialog = inqPage.getByRole("dialog");
        await inqDialog.waitFor({ timeout: 5000 });
        await inqDialog.getByLabel(/Email/i).first().fill(uniqueEmail);
        await inqDialog.getByLabel(/Password/i).first().fill("StrongPass!2026");

        await Promise.all([
          inqPage.waitForURL(/\/deals\/deal-/, { timeout: 15000 }),
          inqDialog.locator("form button[type='submit']").first().click(),
        ]);
        const dealUrl = inqPage.url();
        const dealId = dealUrl.split("/deals/")[1].split("?")[0];

        // 5. Chat, Sign 1-Click NDA, Submit LOI (await each API mutation)
        await inqPage.getByPlaceholder(/Write a message/i).fill("Requesting substation load chart");
        await Promise.all([
          inqPage.waitForResponse(
            (r) => r.url().includes(`/api/deals/${dealId}`) && r.request().method() === "POST" && r.status() === 200
          ),
          inqPage.getByRole("button", { name: /^Send$/i }).click(),
        ]);
        await inqPage.getByText(/Requesting substation load chart/i).waitFor({ timeout: 8000 });

        await Promise.all([
          inqPage.waitForResponse(
            (r) => r.url().includes(`/api/deals/${dealId}`) && r.request().method() === "POST" && r.status() === 200
          ),
          inqPage.getByRole("button", { name: /Sign 1-Click Digital NDA/i }).click(),
        ]);
        await inqPage.getByText(/Unlocked/i).first().waitFor({ timeout: 8000 });

        await Promise.all([
          inqPage.waitForResponse(
            (r) => r.url().includes(`/api/deals/${dealId}`) && r.request().method() === "POST" && r.status() === 200
          ),
          inqPage.getByRole("button", { name: /Submit \/ Update LOI/i }).click(),
        ]);
        await inqPage.getByText(/LOI SUBMITTED/i).first().waitFor({ timeout: 8000 });

        // 6. Seller accepts via separate context (await response before closing)
        const sellerCtx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
        const sellerPage = await sellerCtx.newPage();
        try {
          await loginViaUi(sellerPage, baseUrl, SEEDED_USERS.SELLER.email, SEEDED_USERS.SELLER.password);
          await sellerPage.goto(`${baseUrl}/deals/${dealId}`, { waitUntil: "domcontentloaded" });
          await Promise.all([
            sellerPage.waitForResponse(
              (r) => r.url().includes(`/api/deals/${dealId}`) && r.request().method() === "POST" && r.status() === 200
            ),
            sellerPage.getByRole("button", { name: /Accept Terms/i }).click(),
          ]);
          await sellerPage.getByText(/ACCEPTED/i).first().waitFor({ timeout: 8000 });
        } finally {
          await sellerCtx.close();
        }

        // 7. Buyer reloads, funds Escrow Token, and verifies reload persistence
        await inqPage.reload({ waitUntil: "domcontentloaded" });
        await inqPage.getByRole("button", { name: /Fund Escrow Token/i }).click();
        const checkout = inqPage.getByRole("dialog");
        await checkout.waitFor({ timeout: 5000 });
        await checkout.locator("#payer-account").fill("01711223344");
        await Promise.all([
          inqPage.waitForResponse(
            (r) => r.url().includes("/api/payments") && r.request().method() === "POST" && r.status() === 201
          ),
          checkout.getByRole("button", { name: /Authorize/i }).click(),
        ]);
        await checkout.getByText(/Ref: SYS-/i).waitFor({ timeout: 8000 });
        await checkout.getByRole("button", { name: /Done/i }).click();
        await inqPage.getByText(/ESCROW FUNDED/i).first().waitFor({ timeout: 8000 });
        await inqPage.reload({ waitUntil: "domcontentloaded" });
        await inqPage.getByText(/ESCROW FUNDED/i).first().waitFor({ timeout: 8000 });

        await assertNoHorizontalOverflow(inqPage, "Scenario 1 Deal Room");
        inqErrors.assertZeroErrors("Scenario 1 Inquiry Context");
      } finally {
        await inquiryCtx.close();
      }
      errors.assertZeroErrors("Scenario 1 Buyer Context");
    } finally {
      await buyerCtx.close();
    }
  });

  test("Scenario 2: Complete Seller/Broker Journey (Register -> Onboarding -> KYC -> 5-Step Listing -> Admin Approve -> Deal Counter/Accept)", async () => {
    const sellerEmail = `t4-seller-${Date.now()}@example.com`;
    const sellerCtx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await sellerCtx.newPage();
    const errors = attachErrorCollectors(page);
    try {
      // 1. Register as SELLER on /auth
      await page.goto(`${baseUrl}/auth`, { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: /Create Account/i }).first().click();
      await page.getByLabel(/Full Name/i).fill("Dhaka Prime Seller");
      await page.getByLabel(/Work Email|Email/i).fill(sellerEmail);
      await page.getByLabel(/Mobile Number|Phone/i).fill("+8801711888999");
      await page.getByLabel(/^Password$/i).fill("StrongPass!2026");

      const roleSelect = page.getByLabel(/Account Role|Role/i);
      if ((await roleSelect.count()) > 0) {
        await roleSelect.selectOption("SELLER");
      }
      await Promise.all([
        page.waitForURL(/\/(onboarding|dashboard)/, { timeout: 15000 }),
        page.locator("form button[type='submit']").first().click(),
      ]);

      // 2. Onboarding (if landed on /onboarding or navigate to /onboarding)
      if (!page.url().includes("/onboarding")) {
        await page.goto(`${baseUrl}/onboarding`, { waitUntil: "domcontentloaded" });
      }
      const obCompany = page.getByLabel(/Company|Organization/i).first();
      if ((await obCompany.count()) > 0) await obCompany.fill("Dhaka Prime Assets Ltd.");
      const obTrade = page.getByLabel(/Trade License/i).first();
      if ((await obTrade.count()) > 0) await obTrade.fill("TRAD/DNCC/998877/2026");
      await Promise.all([
        page.waitForURL(/\/dashboard/, { timeout: 15000 }),
        page.getByRole("button", { name: /Complete Onboarding|Continue|Save/i }).first().click(),
      ]);

      // 3. Submit KYC on /profile
      await page.goto(`${baseUrl}/profile`, { waitUntil: "domcontentloaded" });
      await page.getByLabel(/NID/i).first().fill("1990123456789");
      const profTrade = page.getByLabel(/Trade License/i).first();
      if ((await profTrade.count()) > 0) await profTrade.fill("TRAD/DNCC/998877/2026");
      await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/account/profile") && r.request().method() === "PATCH" && r.status() === 200
        ),
        page.getByRole("button", { name: /Submit KYC/i }).first().click(),
      ]);
      await page.getByText(/PENDING/i).first().waitFor({ timeout: 8000 });

      // 4. Complete 5-step wizard on /list
      await page.goto(`${baseUrl}/list`, { waitUntil: "domcontentloaded" });
      const uniqueTitle = `Banani Lakeview E2E Suite ${Date.now()}`;
      await page.getByLabel(/Listing Headline|Headline/i).first().fill(uniqueTitle);
      await page.getByLabel(/One-Line Executive Highlight|Summary/i).first().fill("Grade-A corporate suite in Banani with 500 KVA power.");
      await page.getByLabel(/Description/i).first().fill("Turnkey commercial floorplate with 100% backup generator and RAJUK commercial clearance.");
      await page.getByRole("button", { name: /^Continue/i }).first().click();

      // Step 2 -> Step 3 -> Step 4 -> Step 5
      await page.getByRole("button", { name: /^Continue/i }).first().click();
      await page.getByRole("button", { name: /^Continue/i }).first().click();
      await page.getByRole("button", { name: /^Continue/i }).first().click();

      const [publishRes] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/spaces") && r.request().method() === "POST"),
        page.getByRole("button", { name: /Publish Free Listing Live/i }).click(),
      ]);
      assert.equal(publishRes.status(), 201, "Expected POST /api/spaces to return 201");
      await page.getByText(/Space published live|View Live Listing/i).first().waitFor({ timeout: 10000 });

      // 5. Admin approves KYC and space audit in separate context (await response before closing)
      const adminCtx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
      const adminPage = await adminCtx.newPage();
      try {
        await loginViaUi(adminPage, baseUrl, SEEDED_USERS.ADMIN.email, SEEDED_USERS.ADMIN.password);
        await adminPage.goto(`${baseUrl}/admin`, { waitUntil: "domcontentloaded" });
        await adminPage.getByText(uniqueTitle).first().waitFor({ timeout: 10000 });
        const spaceRow = adminPage.locator("tr, article, div").filter({ hasText: uniqueTitle }).first();
        await Promise.all([
          adminPage.waitForResponse(
            (r) => r.url().includes("/api/admin/") && r.request().method() === "PATCH" && r.status() === 200
          ),
          spaceRow.getByRole("button", { name: /Approve/i }).first().click(),
        ]);
        await spaceRow.getByText(/VERIFIED/i).first().waitFor({ timeout: 8000 });
      } finally {
        await adminCtx.close();
      }

      // 6. Buyer opens deal via API, then Seller counters & accepts on /deals/[id]
      const buyerApi = createHttpClient();
      await loginAs(buyerApi, "BUYER");
      const spList = await buyerApi.get(`/api/spaces?q=${encodeURIComponent(uniqueTitle)}`);
      const createdSpace = spList.data?.spaces?.[0];
      assert.ok(createdSpace?.id, "Newly published space must be searchable");
      assert.equal(createdSpace.verificationStatus, "VERIFIED", "Space verificationStatus must persist as VERIFIED");
      const dealRes = await buyerApi.post("/api/deals", {
        spaceId: createdSpace.id,
        requestedSqft: 3000,
        offeredPriceBdt: 170,
      });
      const dealId = dealRes.data.deal.id;
      await buyerApi.post(`/api/deals/${dealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 170 });

      await page.goto(`${baseUrl}/deals/${dealId}`, { waitUntil: "domcontentloaded" });
      await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes(`/api/deals/${dealId}`) && r.request().method() === "POST" && r.status() === 200
        ),
        page.getByRole("button", { name: /Send Counter-Offer/i }).click(),
      ]);
      await page.getByText(/COUNTERED/i).first().waitFor({ timeout: 8000 });

      await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes(`/api/deals/${dealId}`) && r.request().method() === "POST" && r.status() === 200
        ),
        page.getByRole("button", { name: /Accept Terms/i }).click(),
      ]);
      await page.getByText(/ACCEPTED/i).first().waitFor({ timeout: 8000 });
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByText(/ACCEPTED/i).first().waitFor({ timeout: 8000 });

      errors.assertZeroErrors("Scenario 2");
    } finally {
      await sellerCtx.close();
    }
  });

  test("Scenario 3: Complete Admin Operations Journey (Strict Gate -> Audits -> Users/KYC -> Escrow Release -> Settings)", async () => {
    // Prepare deterministic PENDING KYC user and ESCROW_FUNDED deal via API for Admin UI execution
    const kycClient = createHttpClient();
    const { user: kycUser } = await registerUser(kycClient, {
      role: "SELLER",
      email: `t4-admin-kyc-${Date.now()}@example.com`,
    });
    const kycSubmit = await kycClient.patch("/api/account/profile", {
      nidNumber: "1991887766554",
      tradeLicenseNo: "TRAD/DNCC/554433/2026",
      submitKyc: true,
    });
    assert.equal(kycSubmit.status, 200);

    const sellerApi = createHttpClient();
    await loginAs(sellerApi, "SELLER");
    const escrowSpace = await sellerApi.post("/api/spaces", makeValidSpacePayload());
    assert.equal(escrowSpace.status, 201);
    const buyerApi = createHttpClient();
    await registerUser(buyerApi, { role: "BUYER" });
    const escrowDeal = await buyerApi.post("/api/deals", {
      spaceId: escrowSpace.data.space.id,
      requestedSqft: 3500,
      offeredPriceBdt: 175,
    });
    assert.equal(escrowDeal.status, 201);
    const escrowDealId = escrowDeal.data.deal.id;
    const escrowDealCode = escrowDeal.data.deal.dealCode;
    assert.equal((await buyerApi.post(`/api/deals/${escrowDealId}`, { action: "SUBMIT_LOI", offeredPriceBdt: 175 })).status, 200);
    assert.equal((await sellerApi.post(`/api/deals/${escrowDealId}`, { action: "ACCEPT_OFFER" })).status, 200);
    const escrowPay = await buyerApi.post("/api/payments", {
      dealId: escrowDealId,
      paymentType: "ESCROW_TOKEN",
      method: "BKASH",
      amountBdt: 125000,
      payerPhoneOrAccount: "01711998877",
      description: "Scenario 3 Admin Escrow Release Setup",
    });
    assert.equal(escrowPay.status, 201);

    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      // 1. Unauth /admin redirects to /auth?next=%2Fadmin with zero admin metrics
      await page.goto(`${baseUrl}/admin`, { waitUntil: "domcontentloaded" });
      await page.waitForURL(/\/auth\?next=%2Fadmin/, { timeout: 10000 });
      assert.equal(await page.getByRole("button", { name: /1-Click Switch to Super Admin/i }).count(), 0);

      // 2. Non-admin BUYER accessing /admin cannot see admin console or 1-click switch
      await loginViaUi(page, baseUrl, SEEDED_USERS.BUYER.email, SEEDED_USERS.BUYER.password);
      await page.goto(`${baseUrl}/admin`, { waitUntil: "domcontentloaded" });
      assert.equal(await page.getByRole("button", { name: /1-Click Switch to Super Admin/i }).count(), 0);
      if (!page.url().includes("/auth")) {
        assert.equal(await page.getByRole("button", { name: /Settings/i }).count(), 0);
        assert.equal(await page.getByRole("tab", { name: /Settings/i }).count(), 0);
      }

      // 3. Sign out & sign in as ADMIN
      const signOutBtn = page.getByRole("button", { name: /Sign out/i }).first();
      if ((await signOutBtn.count()) > 0) await signOutBtn.click();
      await loginViaUi(page, baseUrl, SEEDED_USERS.ADMIN.email, SEEDED_USERS.ADMIN.password);
      await page.goto(`${baseUrl}/admin`, { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: /Inventory|Audits/i }).first().waitFor({ timeout: 10000 });

      // 4. Approve Narayanganj & Reject Sylhet with notes
      const approveRow = page.locator("tr, article, div").filter({ hasText: /Narayanganj|Fatullah/i }).first();
      await approveRow.waitFor({ timeout: 10000 });
      await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/admin/") && r.request().method() === "PATCH" && r.status() === 200
        ),
        approveRow.getByRole("button", { name: /Approve/i }).first().click(),
      ]);
      await approveRow.getByText(/VERIFIED/i).first().waitFor({ timeout: 8000 });

      const rejectRow = page.locator("tr, article, div").filter({ hasText: /Sylhet|Zindabazar/i }).first();
      await rejectRow.waitFor({ timeout: 10000 });
      const inlineNoteInput = rejectRow.getByPlaceholder(/note|reason/i).first();
      if ((await inlineNoteInput.count()) > 0) {
        await inlineNoteInput.fill("Missing 2026 Fire NOC certificate.");
      }
      const rejectBtn = rejectRow.getByRole("button", { name: /Reject/i }).first();
      const rejectWait = page.waitForResponse(
        (r) => r.url().includes("/api/admin/") && r.request().method() === "PATCH" && r.status() === 200
      );
      await rejectBtn.click();
      const rejectDialog = page.getByRole("dialog").first();
      if ((await rejectDialog.count()) > 0 && (await rejectDialog.isVisible())) {
        const dlgNote = rejectDialog.locator("input, textarea").first();
        if ((await dlgNote.count()) > 0) await dlgNote.fill("Missing 2026 Fire NOC certificate.");
        await rejectDialog.getByRole("button", { name: /Reject|Confirm|Submit/i }).first().click();
      }
      await rejectWait;
      await rejectRow.getByText(/REJECTED/i).first().waitFor({ timeout: 8000 });

      // 5. Users & KYC tab -> Approve pending user KYC
      await page.getByRole("button", { name: /Users/i }).first().click();
      const kycRow = page.locator("tr, article, div").filter({ hasText: kycUser.email }).first();
      await kycRow.waitFor({ timeout: 8000 });
      await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/admin/") && r.request().method() === "PATCH" && r.status() === 200
        ),
        kycRow.getByRole("button", { name: /Approve|Verify/i }).first().click(),
      ]);
      await kycRow.getByText(/VERIFIED/i).first().waitFor({ timeout: 8000 });

      // 6. Deals & Escrow tab -> Release Escrow on funded deal
      await page.getByRole("button", { name: /Deals/i }).first().click();
      await page.getByText(/SYS-2026-0101/i).first().waitFor({ timeout: 8000 });
      const fundedRow = page.locator("tr, article, div").filter({ hasText: escrowDealCode }).first();
      await fundedRow.waitFor({ timeout: 8000 });
      await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/admin/") && r.request().method() === "PATCH" && r.status() === 200
        ),
        fundedRow.getByRole("button", { name: /Release Escrow/i }).first().click(),
      ]);
      await fundedRow.getByText(/CLOSED_WON|CLOSED WON|RELEASED/i).first().waitFor({ timeout: 8000 });

      // 7. Revenue & Payouts tab
      await page.getByRole("button", { name: /Revenue/i }).first().click();
      await page.getByText(/SYS-BK-88412/i).first().waitFor({ timeout: 8000 });

      // 8. Settings tab -> update featured_boost_price_bdt, await PATCH, verify reload + /pricing persistence
      await page.getByRole("button", { name: /Settings/i }).first().click();
      const boostInput = page.getByLabel(/Featured Boost/i).first();
      await boostInput.waitFor({ timeout: 8000 });
      await boostInput.fill("6400");
      await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/admin/") && r.request().method() === "PATCH" && r.status() === 200
        ),
        page.getByRole("button", { name: /Save Settings|Save/i }).first().click(),
      ]);

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: /Settings/i }).first().click();
      const reloadedBoost = page.getByLabel(/Featured Boost/i).first();
      await reloadedBoost.waitFor({ timeout: 8000 });
      assert.equal(await reloadedBoost.inputValue(), "6400");

      await page.goto(`${baseUrl}/pricing`, { waitUntil: "domcontentloaded" });
      await page.getByText(/6,400|6400/).first().waitFor({ timeout: 8000 });
      errors.assertZeroErrors("Scenario 3");
    } finally {
      await context.close();
    }
  });

  test("Scenario 4: Complete Password Lifecycle Journey (Change -> Stale Session Rejected -> Forgot/Reset -> Login)", async () => {
    const email = `t4-pwd-${Date.now()}@example.com`;
    const initialPw = "InitialPass!2026";
    const rotatedPw = "RotatedPass!2026";
    const finalPw = "FinalReset!2026";

    const api = createHttpClient();
    await registerUser(api, { email, password: initialPw, role: "BUYER" });

    const ctxA = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const ctxB = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();
    const errA = attachErrorCollectors(pageA);
    const errB = attachErrorCollectors(pageB);

    try {
      await loginViaUi(pageA, baseUrl, email, initialPw);
      await loginViaUi(pageB, baseUrl, email, initialPw);

      // Change password in Context A
      await pageA.goto(`${baseUrl}/profile`, { waitUntil: "domcontentloaded" });
      await pageA.getByLabel(/Current Password/i).fill(initialPw);
      await pageA.getByLabel(/New Password/i).fill(rotatedPw);
      await Promise.all([
        pageA.waitForResponse((r) => r.url().includes("/api/account/password") && r.status() === 200),
        pageA.getByRole("button", { name: /Update Password|Change Password/i }).click(),
      ]);

      // Context B's stale session must be rejected on reload of /dashboard
      await pageB.goto(`${baseUrl}/dashboard`, { waitUntil: "domcontentloaded" });
      await pageB.waitForURL(/\/auth/, { timeout: 10000 });

      // Forgot & Reset flow in Context B
      await pageB.getByRole("button", { name: /Forgot password/i }).click();
      await pageB.getByLabel(/Email/i).first().fill(email);

      const [forgotRes] = await Promise.all([
        pageB.waitForResponse((r) => r.url().includes("/api/auth/forgot-password")),
        pageB.getByRole("button", { name: /Send Reset|Request Reset/i }).click(),
      ]);
      const forgotJson = await forgotRes.json();
      assert.ok(forgotJson.devResetToken, "Expected devResetToken from forgot-password");

      const tokenInput = pageB.getByLabel(/Reset Token|Token/i).first();
      if ((await tokenInput.count()) > 0 && !(await tokenInput.inputValue())) {
        await tokenInput.fill(forgotJson.devResetToken);
      }
      await pageB.getByLabel(/New Password/i).first().fill(finalPw);
      await Promise.all([
        pageB.waitForResponse((r) => r.url().includes("/api/auth/reset-password") && r.status() === 200),
        pageB.getByRole("button", { name: /Reset Password|Confirm/i }).click(),
      ]);

      // Login with finalPw succeeds
      await loginViaUi(pageB, baseUrl, email, finalPw);
      await pageB.goto(`${baseUrl}/dashboard`, { waitUntil: "domcontentloaded" });
      await pageB.waitForSelector("main#main-content", { timeout: 10000 });

      errA.assertZeroErrors("Scenario 4 ctxA");
      errB.assertZeroErrors("Scenario 4 ctxB");
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });

  test("Scenario 5: Full Responsive Theme Sweep (Public & Protected Routes at 1440x900 & 375x812 in Light & Dark)", async () => {
    const publicRoutes = [
      "/",
      "/explore",
      "/map",
      "/compare",
      "/list",
      "/pricing",
      "/how-it-works",
      "/auth",
      `/spaces/${SEEDED_SPACES.GULSHAN_CREST.slug}`,
    ];
    const buyerRoutes = ["/dashboard", "/profile", "/onboarding", `/deals/${SEEDED_DEALS.LOI_GULSHAN.id}`];

    for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
      for (const theme of ["light", "dark"]) {
        const ctx = await createConfiguredContext(browser, viewport, theme);
        const page = await ctx.newPage();
        const errors = attachErrorCollectors(page);
        try {
          for (const route of publicRoutes) {
            await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
            await page.waitForSelector("main#main-content", { timeout: 10000 });
            const actualTheme = await page.locator("html").getAttribute("data-theme");
            assert.equal(actualTheme, theme);
            await assertNoHorizontalOverflow(page, `${route} ${vpName} ${theme}`);
            if (vpName === "MOBILE") {
              await assertNoClippedControls(page, `${route} ${vpName} ${theme}`);
            }
          }

          await loginViaUi(page, baseUrl, SEEDED_USERS.BUYER.email, SEEDED_USERS.BUYER.password);
          for (const route of buyerRoutes) {
            await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
            await page.waitForSelector("main#main-content", { timeout: 10000 });
            await assertNoHorizontalOverflow(page, `${route} ${vpName} ${theme}`);
            if (vpName === "MOBILE") {
              await assertNoClippedControls(page, `${route} ${vpName} ${theme}`);
            }
          }

          errors.assertZeroErrors(`Scenario 5 ${vpName} ${theme}`);
        } finally {
          await ctx.close();
        }
      }
    }
  });

  test("Scenario 6: Non-Admin Sample Account & Inline Checkout Continuation", async () => {
    const ctx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await ctx.newPage();
    const errors = attachErrorCollectors(page);
    try {
      // 1. /auth has no ADMIN demo button or admin password hint
      await page.goto(`${baseUrl}/auth`, { waitUntil: "domcontentloaded" });
      const authText = (await page.locator("main").textContent()) || "";
      assert.equal(authText.includes("admin@shareyourspace.bd"), false);
      assert.equal(authText.includes(DEFAULT_DEMO_PASSWORD) && /admin/i.test(authText), false);
      assert.equal(await page.getByRole("button", { name: /Admin/i }).count(), 0);

      // 2. Signed-out /pricing click triggers inline AuthDialog -> sample BROKER login -> PaymentCheckoutDialog resumes
      await page.goto(`${baseUrl}/pricing`, { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: /Activate Growth Broker/i }).click();

      const authDialog = page.getByRole("dialog");
      await authDialog.waitFor({ timeout: 5000 });
      await authDialog.getByRole("button", { name: /Broker/i }).first().click();

      // PaymentCheckoutDialog opens automatically after AuthDialog completes
      const checkout = page.getByRole("dialog", { name: /Activate Growth Broker/i });
      await checkout.waitFor({ timeout: 8000 });
      await checkout.getByRole("button", { name: /Nagad/i }).first().click();
      await checkout.locator("#payer-account").fill("01911629034");
      await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/payments") && r.request().method() === "POST" && r.status() === 201
        ),
        checkout.getByRole("button", { name: /Authorize/i }).click(),
      ]);
      await checkout.getByText(/Ref: SYS-/i).waitFor({ timeout: 8000 });
      errors.assertZeroErrors("Scenario 6");
    } finally {
      await ctx.close();
    }
  });

  test("Scenario 7: Suspension & Token Revocation Enforcement Across Active Sessions", async () => {
    const api = createHttpClient();
    const { email, password } = await registerUser(api, { role: "BUYER" });

    const userCtx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const adminCtx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const userPage = await userCtx.newPage();
    const adminPage = await adminCtx.newPage();
    const uErr = attachErrorCollectors(userPage);
    const aErr = attachErrorCollectors(adminPage);

    try {
      await loginViaUi(userPage, baseUrl, email, password);
      await userPage.goto(`${baseUrl}/dashboard`, { waitUntil: "domcontentloaded" });
      await userPage.waitForSelector("main#main-content", { timeout: 10000 });

      await loginViaUi(adminPage, baseUrl, SEEDED_USERS.ADMIN.email, SEEDED_USERS.ADMIN.password);
      await adminPage.goto(`${baseUrl}/admin`, { waitUntil: "domcontentloaded" });
      await adminPage.getByRole("button", { name: /Users/i }).first().click();

      const userRow = adminPage.locator("tr, article, div").filter({ hasText: email }).first();
      await userRow.waitFor({ timeout: 10000 });
      await Promise.all([
        adminPage.waitForResponse(
          (r) => r.url().includes("/api/admin/") && r.request().method() === "PATCH" && r.status() === 200
        ),
        userRow.getByRole("button", { name: /Suspend/i }).first().click(),
      ]);
      await userRow.getByText(/SUSPENDED/i).first().waitFor({ timeout: 8000 });

      // Active user session immediately kicked to /auth
      await userPage.reload({ waitUntil: "domcontentloaded" });
      await userPage.waitForURL(/\/auth/, { timeout: 10000 });

      // Reactivate user and verify login works again
      await Promise.all([
        adminPage.waitForResponse(
          (r) => r.url().includes("/api/admin/") && r.request().method() === "PATCH" && r.status() === 200
        ),
        userRow.getByRole("button", { name: /Activate|Reactivate/i }).first().click(),
      ]);
      await userRow.getByText(/ACTIVE/i).first().waitFor({ timeout: 8000 });
      await loginViaUi(userPage, baseUrl, email, password);
      await userPage.goto(`${baseUrl}/dashboard`, { waitUntil: "domcontentloaded" });
      await userPage.waitForSelector("main#main-content", { timeout: 10000 });

      uErr.assertZeroErrors("Scenario 7 user");
      aErr.assertZeroErrors("Scenario 7 admin");
    } finally {
      await userCtx.close();
      await adminCtx.close();
    }
  });

  test("Scenario 8: Space Listing Validation, Search/Filter URL Persistence & Mobile Map Flow", async () => {
    const ctx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await ctx.newPage();
    const errors = attachErrorCollectors(page);
    try {
      // 1. /list Step 1 validation + Katha conversion
      await page.goto(`${baseUrl}/list`, { waitUntil: "domcontentloaded" });
      const headline = page.getByLabel(/Listing Headline|Headline/i).first();
      await headline.waitFor({ state: "visible", timeout: 8000 });
      await headline.fill("");
      await page.getByRole("button", { name: /^Continue/i }).first().click();
      assert.equal(
        await headline.isVisible(),
        true,
        "Expected Step 1 headline input to remain visible when validation blocks advancing"
      );
      const listError = page
        .locator('[role="alert"], [data-sonner-toast], .field-error')
        .filter({ hasText: /required|at least|please enter|cannot be empty|must be/i })
        .or(page.getByText(/required|at least|please enter|cannot be empty|must be/i))
        .first();
      await listError.waitFor({ state: "visible", timeout: 5000 });

      await headline.fill("Uttara Commercial Validation Suite");
      await page.getByLabel(/One-Line Executive Highlight|Summary/i).first().fill("Grade-A suite near MRT-6 Uttara North station.");
      await page.getByLabel(/Description/i).first().fill("Modern commercial floorplate with 100% power backup and verified RAJUK zoning.");
      await page.getByRole("button", { name: /^Continue/i }).first().click();
      await page.getByRole("button", { name: /^Continue/i }).first().click();
      const areaInput = page.getByLabel(/Total Area/i).first();
      if ((await areaInput.count()) > 0) {
        await areaInput.fill("720");
        await page.getByText(/1\.00\s*Katha/i).first().waitFor({ timeout: 5000 });
      }

      // 2. /explore URL query sync & reload persistence
      await page.goto(`${baseUrl}/explore`, { waitUntil: "domcontentloaded" });
      await page.getByLabel("Transaction mode").selectOption("SHARE");
      await page.waitForURL(/tx=SHARE/, { timeout: 8000 });
      await page.reload({ waitUntil: "domcontentloaded" });
      assert.equal(await page.getByLabel("Transaction mode").inputValue(), "SHARE");

      // 3. Mobile 375x812 /explore map toggle & /map flow
      await page.setViewportSize(VIEWPORTS.MOBILE);
      const mapToggle = page.getByRole("button", { name: /^Map$/i });
      if ((await mapToggle.count()) > 0) {
        await mapToggle.click();
        await assertNoHorizontalOverflow(page, "Scenario 8 mobile explore map");
      }

      await page.goto(`${baseUrl}/map`, { waitUntil: "domcontentloaded" });
      await assertNoHorizontalOverflow(page, "Scenario 8 /map mobile");
      await assertNoClippedControls(page, "Scenario 8 /map mobile");
      errors.assertZeroErrors("Scenario 8");
    } finally {
      await ctx.close();
    }
  });

  test("Scenario 9: Admin Deal Room Oversight & Escrow Refund Flow", async () => {
    // 1. Buyer funds escrow on seeded ACCEPTED deal-sys-102
    const buyerCtx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const buyerPage = await buyerCtx.newPage();
    const bErr = attachErrorCollectors(buyerPage);
    try {
      await loginViaUi(buyerPage, baseUrl, SEEDED_USERS.BUYER.email, SEEDED_USERS.BUYER.password);
      await buyerPage.goto(`${baseUrl}/deals/${SEEDED_DEALS.ACCEPTED_FLEX.id}`, {
        waitUntil: "domcontentloaded",
      });
      await buyerPage.getByRole("button", { name: /Fund Escrow Token/i }).click();
      const checkout = buyerPage.getByRole("dialog");
      await checkout.waitFor({ timeout: 5000 });
      await checkout.locator("#payer-account").fill("4242-XXXX-XXXX-4242");
      await Promise.all([
        buyerPage.waitForResponse(
          (r) => r.url().includes("/api/payments") && r.request().method() === "POST" && r.status() === 201
        ),
        checkout.getByRole("button", { name: /Authorize/i }).click(),
      ]);
      await checkout.getByText(/Ref: SYS-/i).waitFor({ timeout: 8000 });
      await checkout.getByRole("button", { name: /Done/i }).click();
      await buyerPage.getByText(/ESCROW FUNDED/i).first().waitFor({ timeout: 8000 });
      await buyerPage.reload({ waitUntil: "domcontentloaded" });
      await buyerPage.getByText(/ESCROW FUNDED/i).first().waitFor({ timeout: 8000 });
      bErr.assertZeroErrors("Scenario 9 buyer");
    } finally {
      await buyerCtx.close();
    }

    // 2. Admin inspects deal room and triggers Refund Escrow
    const adminCtx = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const adminPage = await adminCtx.newPage();
    const aErr = attachErrorCollectors(adminPage);
    try {
      await loginViaUi(adminPage, baseUrl, SEEDED_USERS.ADMIN.email, SEEDED_USERS.ADMIN.password);
      await adminPage.goto(`${baseUrl}/admin`, { waitUntil: "domcontentloaded" });
      await adminPage.getByRole("button", { name: /Deals/i }).first().click();

      const dealRow = adminPage.locator("tr, article, div").filter({ hasText: /SYS-2026-0102/i }).first();
      await dealRow.waitFor({ timeout: 10000 });
      await Promise.all([
        adminPage.waitForResponse(
          (r) => r.url().includes("/api/admin/") && r.request().method() === "PATCH" && r.status() === 200
        ),
        dealRow.getByRole("button", { name: /Refund Escrow/i }).first().click(),
      ]);

      await dealRow.getByText(/CANCELLED|REFUNDED/i).first().waitFor({ timeout: 8000 });
      await adminPage.reload({ waitUntil: "domcontentloaded" });
      await adminPage.getByRole("button", { name: /Deals/i }).first().click();
      const reloadedDealRow = adminPage.locator("tr, article, div").filter({ hasText: /SYS-2026-0102/i }).first();
      await reloadedDealRow.getByText(/CANCELLED|REFUNDED/i).first().waitFor({ timeout: 8000 });
      aErr.assertZeroErrors("Scenario 9 admin");
    } finally {
      await adminCtx.close();
    }
  });
});
