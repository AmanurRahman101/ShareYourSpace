import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const VIEWPORTS = {
  DESKTOP: { width: 1440, height: 900 },
  MOBILE: { width: 375, height: 812 },
};

let cachedPlaywright = null;
let cachedExecutablePath = undefined;

function parseSemverTuple(str) {
  const match = String(str || "").match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match) return [0, 0, 0];
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareSemverDesc(a, b) {
  const ta = parseSemverTuple(a);
  const tb = parseSemverTuple(b);
  for (let i = 0; i < 3; i++) {
    if (tb[i] !== ta[i]) return tb[i] - ta[i];
  }
  return 0;
}

function findFallbackExecutable() {
  const localAppData = process.env.LOCALAPPDATA || "";
  const msPlaywrightDir = path.join(localAppData, "ms-playwright");
  if (fs.existsSync(msPlaywrightDir)) {
    const dirs = fs.readdirSync(msPlaywrightDir, { withFileTypes: true }).filter((d) => d.isDirectory());

    const headlessShells = dirs
      .filter((d) => /^chromium_headless_shell-(\d+)$/.test(d.name))
      .sort((a, b) => {
        const ra = Number(a.name.split("-")[1] || 0);
        const rb = Number(b.name.split("-")[1] || 0);
        return rb - ra;
      });

    for (const dir of headlessShells) {
      const candidate = path.join(msPlaywrightDir, dir.name, "chrome-headless-shell-win64", "chrome-headless-shell.exe");
      if (fs.existsSync(candidate)) return candidate;
    }

    const fullChromiums = dirs
      .filter((d) => /^chromium-(\d+)$/.test(d.name))
      .sort((a, b) => {
        const ra = Number(a.name.split("-")[1] || 0);
        const rb = Number(b.name.split("-")[1] || 0);
        return rb - ra;
      });

    for (const dir of fullChromiums) {
      const candidate = path.join(msPlaywrightDir, dir.name, "chrome-win64", "chrome.exe");
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

export async function loadPlaywright() {
  if (cachedPlaywright) {
    return { playwright: cachedPlaywright, executablePath: cachedExecutablePath };
  }

  const candidates = [];

  if (process.env.PLAYWRIGHT_PATH) {
    candidates.push({ source: "PLAYWRIGHT_PATH", path: process.env.PLAYWRIGHT_PATH, version: "999.0.0" });
  }

  for (const pkgName of ["playwright", "playwright-core"]) {
    try {
      const mod = await import(pkgName);
      const pw = mod.default ?? mod;
      if (pw?.chromium) {
        const defaultExec = pw.chromium.executablePath?.();
        const executablePath = defaultExec && fs.existsSync(defaultExec) ? defaultExec : findFallbackExecutable();
        cachedPlaywright = pw;
        cachedExecutablePath = executablePath;
        return { playwright: pw, executablePath };
      }
    } catch {
      // Not directly resolvable from project node_modules
    }
  }

  const localAppData = process.env.LOCALAPPDATA || "";
  const npxCacheDir = path.join(localAppData, "npm-cache", "_npx");
  if (fs.existsSync(npxCacheDir)) {
    for (const entry of fs.readdirSync(npxCacheDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const pkgJsonPath = path.join(npxCacheDir, entry.name, "node_modules", "playwright", "package.json");
      const indexPath = path.join(npxCacheDir, entry.name, "node_modules", "playwright", "index.mjs");
      if (fs.existsSync(indexPath)) {
        let version = "0.0.0";
        try {
          version = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8")).version || "0.0.0";
        } catch {
          // ignore
        }
        candidates.push({ source: `_npx/${entry.name}`, path: indexPath, version });
      }
    }
  }

  candidates.sort((a, b) => compareSemverDesc(a.version, b.version));

  let bestFallback = null;
  for (const cand of candidates) {
    try {
      const mod = await import(pathToFileURL(cand.path).href);
      const pw = mod.default ?? mod;
      if (!pw?.chromium) continue;

      let defaultExec;
      try {
        defaultExec = pw.chromium.executablePath();
      } catch {
        defaultExec = undefined;
      }

      if (defaultExec && fs.existsSync(defaultExec)) {
        cachedPlaywright = pw;
        cachedExecutablePath = defaultExec;
        return { playwright: pw, executablePath: defaultExec };
      }
      if (!bestFallback) bestFallback = pw;
    } catch {
      // Try next candidate
    }
  }

  if (bestFallback) {
    const executablePath = findFallbackExecutable();
    if (executablePath) {
      cachedPlaywright = bestFallback;
      cachedExecutablePath = executablePath;
      return { playwright: bestFallback, executablePath };
    }
  }

  throw new Error(
    "Unable to load Playwright. Set PLAYWRIGHT_PATH or ensure Playwright + Chromium binaries exist in npm-cache/_npx and ms-playwright."
  );
}

export async function launchBrowser(options = {}) {
  const { playwright, executablePath } = await loadPlaywright();
  const launchOpts = {
    headless: options.headless ?? true,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      ...(options.args || []),
    ],
  };
  if (executablePath) {
    launchOpts.executablePath = executablePath;
  }
  return playwright.chromium.launch(launchOpts);
}

export async function probePlaywright() {
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({ viewport: VIEWPORTS.DESKTOP });
    const page = await context.newPage();
    await page.setContent("<html><body><h1>Playwright Probe OK</h1></body></html>");
    const h1 = await page.locator("h1").textContent();
    assert.equal(h1, "Playwright Probe OK");
    await context.close();
    return { ok: true, executablePath: cachedExecutablePath || "default" };
  } finally {
    await browser.close();
  }
}

export async function stubExternalMapTiles(context) {
  await context.route("**/*cartocdn.com/**", async (route) => {
    const url = route.request().url();
    if (url.includes("style.json")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          version: 8,
          name: "e2e-blank-style",
          sources: {},
          layers: [],
        }),
      });
    } else {
      await route.fulfill({ status: 204, body: "" });
    }
  });

  await context.route("**/*openstreetmap.org/**", async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });
}

export function attachErrorCollectors(page) {
  const pageErrors = [];
  const consoleErrors = [];

  page.on("pageerror", (err) => {
    pageErrors.push(err instanceof Error ? err.message : String(err));
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const txt = msg.text();
      const locUrl = msg.location()?.url || "";
      // Only ignore external resource load noise originating from map tile/font CDN URLs,
      // never application console.error calls even if their message mentions those domains.
      if (
        /^https?:\/\/([^/]+\.)?(cartocdn\.com|openstreetmap\.org)\b/i.test(locUrl) &&
        /Failed to load resource|ERR_FAILED|net::/i.test(txt)
      ) {
        return;
      }
      consoleErrors.push(txt);
    }
  });

  return {
    pageErrors,
    consoleErrors,
    assertZeroErrors(label = "page") {
      assert.deepEqual(
        pageErrors,
        [],
        `Expected 0 uncaught pageErrors on ${label}, got: ${JSON.stringify(pageErrors)}`
      );
      assert.deepEqual(
        consoleErrors,
        [],
        `Expected 0 console.error messages on ${label}, got: ${JSON.stringify(consoleErrors)}`
      );
    },
    clear() {
      pageErrors.length = 0;
      consoleErrors.length = 0;
    },
  };
}

export async function seedInitialTheme(context, initialTheme = "light") {
  await context.addInitScript((theme) => {
    try {
      if (localStorage.getItem("sys-theme-v2") === null) {
        localStorage.setItem("sys-theme-v2", theme);
      }
    } catch {
      // ignore
    }
  }, initialTheme);
}

export async function setTheme(page, targetTheme) {
  const current = await page.locator("html").getAttribute("data-theme");
  if (current !== targetTheme) {
    const toggle = page
      .getByRole("button", {
        name: targetTheme === "dark" ? /Switch to dark mode/i : /Switch to daylight mode/i,
      })
      .first();
    const count = await toggle.count();
    if (count === 0) {
      throw new Error(
        `Theme toggle button for "${targetTheme}" mode was not found on the page.`
      );
    }
    const visible = await toggle.isVisible();
    if (!visible) {
      throw new Error(
        `Theme toggle button for "${targetTheme}" mode exists in DOM but is not visible.`
      );
    }
    await toggle.click();
  }
  await page.waitForFunction(
    (expected) => document.documentElement.getAttribute("data-theme") === expected,
    targetTheme,
    { timeout: 5000 }
  );
}

export async function assertNoHorizontalOverflow(page, label = "page") {
  const result = await page.evaluate(() => {
    const docScrollW = document.documentElement.scrollWidth;
    const docClientW = document.documentElement.clientWidth;
    const bodyScrollW = document.body ? document.body.scrollWidth : 0;
    const innerW = window.innerWidth;

    const overflowing = [];
    const skipTags = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "META", "LINK"]);
    const all = document.body ? document.body.querySelectorAll("*") : [];

    for (const el of all) {
      if (skipTags.has(el.tagName)) continue;
      if (el instanceof SVGElement && el.tagName.toLowerCase() !== "svg") continue;
      if (el.classList.contains("sr-only") || el.classList.contains("visually-hidden")) continue;

      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        Number(style.opacity) === 0 ||
        style.clipPath === "inset(50%)"
      ) {
        continue;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      // Ignore descendants clipped or scrolled inside an explicit container below body
      let p = el.parentElement;
      let containedByAncestor = false;
      while (p && p !== document.body && p !== document.documentElement) {
        const ps = window.getComputedStyle(p);
        if (
          ps.overflowX === "auto" ||
          ps.overflowX === "scroll" ||
          ps.overflowX === "hidden" ||
          ps.overflowX === "clip"
        ) {
          containedByAncestor = true;
          break;
        }
        p = p.parentElement;
      }
      if (containedByAncestor) continue;

      if (rect.right > innerW + 2 || rect.left < -2) {
        overflowing.push({
          tag: el.tagName.toLowerCase(),
          id: el.id || undefined,
          text: (el.textContent || "").trim().slice(0, 40),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          innerW,
        });
        if (overflowing.length >= 10) break;
      }
    }

    return { docScrollW, docClientW, bodyScrollW, innerW, overflowing };
  });

  assert.ok(
    result.docScrollW <= result.docClientW + 1,
    `Horizontal document overflow on ${label}: scrollWidth=${result.docScrollW} > clientWidth=${result.docClientW}`
  );
  assert.ok(
    result.bodyScrollW <= result.innerW + 1,
    `Horizontal body overflow on ${label}: body.scrollWidth=${result.bodyScrollW} > innerWidth=${result.innerW}`
  );
  assert.deepEqual(
    result.overflowing,
    [],
    `Horizontal content overflow past innerWidth (${result.innerW}) on ${label}: ${JSON.stringify(result.overflowing)}`
  );
}

export async function assertNoClippedControls(page, label = "page") {
  const clipped = await page.evaluate(() => {
    const vw = window.innerWidth;
    const issues = [];
    const candidates = document.querySelectorAll(
      'a, button, input, select, textarea, [role="button"], [role="tab"]'
    );
    for (const el of candidates) {
      if (el instanceof HTMLInputElement && el.type === "hidden") continue;
      if (el.classList.contains("sr-only") || el.classList.contains("visually-hidden")) continue;

      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        Number(style.opacity) === 0 ||
        style.clipPath === "inset(50%)"
      ) {
        continue;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue;

      const controlLabel = (
        el.textContent ||
        el.getAttribute("aria-label") ||
        el.getAttribute("placeholder") ||
        el.getAttribute("name") ||
        el.tagName
      )
        .trim()
        .slice(0, 40);

      let p = el.parentElement;
      let insideScrollStrip = false;
      let ancestorClip = null;
      while (p && p !== document.documentElement) {
        const ps = window.getComputedStyle(p);
        if ((ps.overflowX === "auto" || ps.overflowX === "scroll") && p.scrollWidth > p.clientWidth) {
          insideScrollStrip = true;
          break;
        }
        if (ps.overflowX === "hidden" || ps.overflowX === "clip") {
          const pRect = p.getBoundingClientRect();
          if (pRect.width > 0 && (rect.right > pRect.right + 2 || rect.left < pRect.left - 2)) {
            ancestorClip = {
              reason: "clipped-by-ancestor",
              ancestor: p.tagName.toLowerCase(),
              text: controlLabel,
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              ancestorLeft: Math.round(pRect.left),
              ancestorRight: Math.round(pRect.right),
              vw,
            };
            break;
          }
        }
        p = p.parentElement;
      }
      if (insideScrollStrip) continue;

      if (ancestorClip) {
        issues.push(ancestorClip);
      } else if (rect.right > vw + 2 || rect.left < -2) {
        issues.push({
          reason: "outside-viewport",
          text: controlLabel,
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          vw,
        });
      }
    }
    return issues;
  });

  assert.deepEqual(
    clipped,
    [],
    `Found clipped controls on ${label}: ${JSON.stringify(clipped)}`
  );
}

export async function createConfiguredContext(browser, viewport = VIEWPORTS.DESKTOP, initialTheme = "light") {
  const context = await browser.newContext({ viewport });
  await stubExternalMapTiles(context);
  await seedInitialTheme(context, initialTheme);
  return context;
}

export async function loginViaUi(page, baseUrl, email, password) {
  await page.goto(`${baseUrl}/auth`, { waitUntil: "domcontentloaded" });
  const signInTab = page.getByRole("button", { name: /^Sign In$/i });
  if ((await signInTab.count()) > 0) {
    await signInTab.first().click();
  }
  const emailInput = page.getByLabel(/Work Email|Email/i).first();
  const passwordInput = page.getByLabel(/^Password$/i).first();
  await emailInput.fill(email);
  await passwordInput.fill(password);

  const submitBtn = page.locator("form button[type='submit']").first();
  await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/auth/login") && r.request().method() === "POST"),
    submitBtn.click(),
  ]);
}
