import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, SEEDED_SPACES, SEEDED_USERS } from "../lib/fixtures.mjs";
import { createHttpClient, getBaseUrl, loginAs, registerUser } from "../lib/http.mjs";
import {
  VIEWPORTS,
  attachErrorCollectors,
  createConfiguredContext,
  launchBrowser,
  loginViaUi,
  setTheme,
} from "../lib/browser.mjs";

describe("Tier 3 — Cross-Feature Pairwise Browser Integration", () => {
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

  test("UI Pair 01 (F8 × F17): Signed-out shortlist opens inline AuthDialog and completes save on login", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/explore`, { waitUntil: "domcontentloaded" });
      const saveBtn = page.getByRole("button", { name: /Save space/i }).first();
      await saveBtn.waitFor({ timeout: 10000 });
      await saveBtn.click();

      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ timeout: 5000 });
      await dialog.getByLabel(/Email/i).first().fill(SEEDED_USERS.BUYER.email);
      await dialog.getByLabel(/Password/i).first().fill(SEEDED_USERS.BUYER.password);

      await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/saved") && r.request().method() === "POST"),
        dialog.locator("form button[type='submit']").first().click(),
      ]);

      await dialog.waitFor({ state: "hidden", timeout: 5000 });
      errors.assertZeroErrors("UI Pair 01");
    } finally {
      await context.close();
    }
  });

  test("UI Pair 02 (F8 × F4): Signed-out inquiry on SpaceDetail opens AuthDialog and resumes Deal Room creation", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/spaces/${SEEDED_SPACES.MOTIJHEEL_HQ_SALE.slug}`, {
        waitUntil: "domcontentloaded",
      });
      const loiBtn = page.getByRole("button", { name: /Open Deal Room & Submit LOI/i });
      await loiBtn.waitFor({ timeout: 10000 });
      await loiBtn.click();

      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ timeout: 5000 });
      await dialog.getByLabel(/Email/i).first().fill(SEEDED_USERS.BUYER.email);
      await dialog.getByLabel(/Password/i).first().fill(SEEDED_USERS.BUYER.password);

      await Promise.all([
        page.waitForURL(/\/deals\/deal-/, { timeout: 15000 }),
        dialog.locator("form button[type='submit']").first().click(),
      ]);
      errors.assertZeroErrors("UI Pair 02");
    } finally {
      await context.close();
    }
  });

  test("UI Pair 03 (F16 × F17): Admin fee update reflects in /pricing UI immediately", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const upd = await admin.patch("/api/admin/settings", {
      settings: { featured_boost_price_bdt: 6800, escrow_fee_pct: 2.2 },
    });
    assert.equal(upd.status, 200);

    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/pricing`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("main#main-content", { timeout: 10000 });
      await page.getByText(/6,800|6800/).first().waitFor({ timeout: 10000 });
      await page.getByText(/2\.2%/).first().waitFor({ timeout: 10000 });
      errors.assertZeroErrors("UI Pair 03");
    } finally {
      await context.close();
    }
  });

  test("UI Pair 04 (F2 × F13): Admin suspending user immediately kicks active browser session to /auth", async () => {
    const api = createHttpClient();
    const { user, email, password } = await registerUser(api, { role: "BUYER" });

    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await loginViaUi(page, baseUrl, email, password);
      await page.goto(`${baseUrl}/dashboard`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("main#main-content", { timeout: 10000 });

      const admin = createHttpClient();
      await loginAs(admin, "ADMIN");
      await admin.patch(`/api/admin/users/${user.id}`, { status: "SUSPENDED" });

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForURL(/\/auth/, { timeout: 10000 });
      errors.assertZeroErrors("UI Pair 04");
    } finally {
      await context.close();
    }
  });

  test("UI Pair 05 (F17 × F16): Theme, Locale (BN/EN), and Currency (USD/BDT) persist across page reload", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/explore`, { waitUntil: "domcontentloaded" });
      await setTheme(page, "dark");

      const currBtn = page.locator("header").getByTitle(/Toggle BDT \/ USD/i);
      await currBtn.click();
      await page.waitForFunction(() => localStorage.getItem("sys_currency") === "USD");

      const langBtn = page.locator("header").getByTitle(/Switch English/i);
      await langBtn.click();
      await page.waitForFunction(() => localStorage.getItem("sys_locale") === "bn");

      await page.reload({ waitUntil: "domcontentloaded" });
      const state = await page.evaluate(() => ({
        theme: document.documentElement.getAttribute("data-theme"),
        currency: localStorage.getItem("sys_currency"),
        locale: localStorage.getItem("sys_locale"),
      }));
      assert.deepEqual(state, { theme: "dark", currency: "USD", locale: "bn" });
      errors.assertZeroErrors("UI Pair 05");
    } finally {
      await context.close();
    }
  });
});
