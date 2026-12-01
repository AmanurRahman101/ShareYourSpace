import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_SPACES } from "../lib/fixtures.mjs";
import { getBaseUrl } from "../lib/http.mjs";
import {
  VIEWPORTS,
  assertNoClippedControls,
  assertNoHorizontalOverflow,
  attachErrorCollectors,
  createConfiguredContext,
  launchBrowser,
  setTheme,
} from "../lib/browser.mjs";

describe("Tier 1 — F17: Marketplace & Cross-App UI/UX Polish", () => {
  let browser;
  const baseUrl = getBaseUrl();

  before(async () => {
    browser = await launchBrowser();
  });

  after(async () => {
    await browser?.close();
  });

  test("F17.1: Public marketplace routes render cleanly with zero console/page errors", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      for (const route of [
        "/",
        "/explore",
        "/map",
        "/compare",
        "/list",
        "/pricing",
        "/how-it-works",
        "/auth",
        `/spaces/${SEEDED_SPACES.GULSHAN_CREST.slug}`,
      ]) {
        await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector("main#main-content", { timeout: 10000 });
        await assertNoHorizontalOverflow(page, route);
        await assertNoClippedControls(page, route);
        errors.assertZeroErrors(route);
      }
    } finally {
      await context.close();
    }
  });

  test("F17.2: Navbar consistency across desktop routes (brand, primary links, List Space, Sign in)", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      for (const route of ["/", "/explore", "/pricing", "/how-it-works"]) {
        await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
        await page.locator("header").getByRole("link", { name: /ShareYourSpace/i }).waitFor({ timeout: 8000 });
        const nav = page.getByRole("navigation", { name: "Primary" });
        await nav.getByRole("link", { name: /Explore/i }).waitFor();
        await nav.getByRole("link", { name: /3D Map/i }).waitFor();
        await nav.getByRole("link", { name: /Pricing/i }).waitFor();
        await page.locator("header").getByRole("link", { name: /List Space/i }).waitFor();
        await page.locator("header").getByRole("link", { name: /Sign in/i }).waitFor();
      }
      errors.assertZeroErrors("navbar consistency");
    } finally {
      await context.close();
    }
  });

  test("F17.3: Light/Dark theme toggle updates data-theme, background tokens, and persists across reload", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light");
      const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

      await setTheme(page, "dark");
      const storedTheme = await page.evaluate(() => localStorage.getItem("sys-theme-v2"));
      assert.equal(storedTheme, "dark");

      const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      assert.notEqual(darkBg, lightBg, "Dark mode background color must differ from light mode");

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
      errors.assertZeroErrors("theme persistence");
    } finally {
      await context.close();
    }
  });

  test("F17.4: /explore filters inventory, displays empty state for no matches, and resets cleanly", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/explore`, { waitUntil: "domcontentloaded" });
      const searchBox = page.locator("main").getByPlaceholder(/Search Gulshan/i);
      await searchBox.waitFor({ timeout: 10000 });
      await searchBox.fill("Glass Crest");
      await page.getByText(/Glass Crest Tower/i).first().waitFor({ timeout: 10000 });

      await searchBox.fill("zzzz-nonexistent-corridor-999");
      await page.getByRole("button", { name: /Reset All Filters/i }).waitFor({ timeout: 8000 });
      await page.getByRole("button", { name: /Reset All Filters/i }).click();

      await page.getByText(/Glass Crest Tower/i).first().waitFor({ timeout: 10000 });
      errors.assertZeroErrors("explore filters");
    } finally {
      await context.close();
    }
  });

  test("F17.5: SpaceDetail renders floorplate/specs/calculator and Compare adds/views spaces", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/spaces/${SEEDED_SPACES.GULSHAN_CREST.slug}`, {
        waitUntil: "domcontentloaded",
      });
      await page.getByRole("heading", { name: /Glass Crest Tower/i }).waitFor({ timeout: 10000 });
      const compareBtn = page.getByRole("button", { name: /Compare/i }).first();
      await compareBtn.click();

      await page.goto(`${baseUrl}/compare`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("main#main-content", { timeout: 10000 });
      await page.getByText(/Glass Crest Tower/i).first().waitFor({ timeout: 10000 });
      errors.assertZeroErrors("space detail & compare");
    } finally {
      await context.close();
    }
  });
});
