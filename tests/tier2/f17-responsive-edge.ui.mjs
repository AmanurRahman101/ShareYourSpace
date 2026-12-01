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
} from "../lib/browser.mjs";

describe("Tier 2 — F17: Responsive, Error State & UI Edge Cases", () => {
  let browser;
  const baseUrl = getBaseUrl();

  before(async () => {
    browser = await launchBrowser();
  });

  after(async () => {
    await browser?.close();
  });

  test("T2-F17.1: Mobile 375x812 public routes have zero horizontal overflow and zero clipped controls (Light & Dark)", async () => {
    for (const theme of ["light", "dark"]) {
      const context = await createConfiguredContext(browser, VIEWPORTS.MOBILE, theme);
      const page = await context.newPage();
      const errors = attachErrorCollectors(page);
      try {
        for (const route of ["/", "/explore", "/pricing", "/how-it-works", "/auth", "/list"]) {
          await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
          await page.waitForSelector("main#main-content", { timeout: 10000 });
          await assertNoHorizontalOverflow(page, `${route} (${theme} 375px)`);
          await assertNoClippedControls(page, `${route} (${theme} 375px)`);
        }
        errors.assertZeroErrors(`mobile sweep (${theme})`);
      } finally {
        await context.close();
      }
    }
  });

  test("T2-F17.2: /explore displays resilient error state when /api/spaces fails", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    attachErrorCollectors(page);
    try {
      await context.route("**/api/spaces*", async (route) => {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Simulated database outage" }),
        });
      });

      await page.goto(`${baseUrl}/explore`, { waitUntil: "domcontentloaded" });
      await page.getByText(/error|failed|unable|retry|try again/i).first().waitFor({ timeout: 10000 });
      await assertNoHorizontalOverflow(page, "/explore error state");
    } finally {
      await context.close();
    }
  });

  test("T2-F17.3: /list Step 1 blocks advancing when required Listing Headline is empty and shows validation feedback", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/list`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("main#main-content", { timeout: 10000 });

      const headlineInput = page.getByLabel(/Listing Headline|Headline|Title/i).first();
      await headlineInput.waitFor({ state: "visible", timeout: 8000 });
      await headlineInput.fill("");

      const continueBtn = page.getByRole("button", { name: /^Continue/i }).first();
      await continueBtn.click();

      // Should remain on Step 1 and show explicit validation feedback (never match static label)
      assert.equal(
        await headlineInput.isVisible(),
        true,
        "Expected Step 1 headline input to remain visible when validation blocks advancing"
      );
      const validationFeedback = page
        .locator('[role="alert"], [data-sonner-toast], .field-error')
        .filter({ hasText: /required|at least|please enter|cannot be empty|must be/i })
        .or(page.getByText(/required|at least|please enter|cannot be empty|must be/i))
        .first();
      await validationFeedback.waitFor({ state: "visible", timeout: 5000 });
      errors.assertZeroErrors("/list validation");
    } finally {
      await context.close();
    }
  });

  test("T2-F17.4: /map mobile 375x812 transaction bar stays inside viewport without overflow or clipping", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.MOBILE, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/map`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("main#main-content", { timeout: 10000 });
      await assertNoHorizontalOverflow(page, "/map mobile 375px");
      await assertNoClippedControls(page, "/map mobile 375px");
      errors.assertZeroErrors("/map mobile");
    } finally {
      await context.close();
    }
  });

  test("T2-F17.5: CommandPalette (Ctrl+K) contains zero Admin switch or backdoor options", async () => {
    const context = await createConfiguredContext(browser, VIEWPORTS.DESKTOP, "light");
    const page = await context.newPage();
    const errors = attachErrorCollectors(page);
    try {
      await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("main#main-content", { timeout: 10000 });
      await page.keyboard.press("Control+k");

      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ timeout: 5000 });
      const text = (await dialog.textContent()) || "";
      assert.equal(
        /Switch to Super Admin|Admin Command Center|Demo Admin/i.test(text),
        false,
        `CommandPalette must not contain any admin switch option, got: ${text}`
      );
      errors.assertZeroErrors("CommandPalette");
    } finally {
      await context.close();
    }
  });
});
