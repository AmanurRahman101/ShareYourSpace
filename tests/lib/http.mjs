import assert from "node:assert/strict";
import { SEEDED_USERS } from "./fixtures.mjs";

export function getBaseUrl() {
  return (process.env.E2E_BASE_URL || "http://localhost:3100").replace(/\/+$/, "");
}

function parseSetCookieHeader(rawCookie) {
  const parts = rawCookie.split(";").map((p) => p.trim());
  const [nameValue, ...attrs] = parts;
  const eqIdx = nameValue.indexOf("=");
  if (eqIdx === -1) return null;
  const name = nameValue.slice(0, eqIdx).trim();
  const value = nameValue.slice(eqIdx + 1).trim();

  let expired = value === "";
  for (const attr of attrs) {
    const lower = attr.toLowerCase();
    if (lower.startsWith("max-age=")) {
      const sec = Number(lower.slice("max-age=".length));
      if (Number.isFinite(sec) && sec <= 0) expired = true;
    } else if (lower.startsWith("expires=")) {
      const dt = Date.parse(attr.slice("expires=".length));
      if (!Number.isNaN(dt) && dt <= Date.now()) expired = true;
    }
  }
  return { name, value, expired };
}

export function createHttpClient(baseUrl = getBaseUrl()) {
  const jar = new Map();
  let lastSetCookies = [];

  function applySetCookies(headers) {
    const rawList =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : headers.get("set-cookie")
        ? [headers.get("set-cookie")]
        : [];
    lastSetCookies = rawList;
    for (const raw of rawList) {
      const parsed = parseSetCookieHeader(raw);
      if (!parsed) continue;
      if (parsed.expired) {
        jar.delete(parsed.name);
      } else {
        jar.set(parsed.name, parsed.value);
      }
    }
    return rawList;
  }

  function buildCookieHeader() {
    if (jar.size === 0) return "";
    return Array.from(jar.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  async function request(method, pathOrUrl, options = {}) {
    const url = pathOrUrl.startsWith("http")
      ? pathOrUrl
      : `${baseUrl}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;

    const headers = new Headers(options.headers || {});
    if (jar.size > 0 && !headers.has("cookie")) {
      headers.set("cookie", buildCookieHeader());
    }

    let body = options.body;
    if (body !== undefined && body !== null && typeof body !== "string" && !(body instanceof Uint8Array)) {
      if (!headers.has("content-type")) {
        headers.set("content-type", "application/json");
      }
      body = JSON.stringify(body);
    }

    const res = await fetch(url, {
      method,
      headers,
      body,
      redirect: options.redirect || "manual",
      signal: options.signal || AbortSignal.timeout(options.timeoutMs || 15000),
    });

    const setCookies = options.ignoreSetCookies ? [] : applySetCookies(res.headers);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    return {
      status: res.status,
      ok: res.ok,
      headers: res.headers,
      location: res.headers.get("location"),
      setCookies,
      text,
      data,
    };
  }

  return {
    baseUrl,
    request,
    get: (p, opts) => request("GET", p, opts),
    post: (p, body, opts) => request("POST", p, { ...opts, body }),
    patch: (p, body, opts) => request("PATCH", p, { ...opts, body }),
    put: (p, body, opts) => request("PUT", p, { ...opts, body }),
    del: (p, opts) => request("DELETE", p, opts),
    getCookie: (name) => jar.get(name) ?? null,
    getLastSetCookies: () => [...lastSetCookies],
    setCookie: (name, value) => jar.set(name, value),
    deleteCookie: (name) => jar.delete(name),
    clearCookies: () => jar.clear(),
    snapshotCookies: () => new Map(jar),
    restoreCookies: (snapshot) => {
      jar.clear();
      for (const [k, v] of snapshot.entries()) jar.set(k, v);
    },
  };
}

export async function loginAs(client, roleOrCreds) {
  let payload;
  if (typeof roleOrCreds === "string") {
    const user = SEEDED_USERS[roleOrCreds.toUpperCase()];
    if (!user) throw new Error(`Unknown seeded role: ${roleOrCreds}`);
    payload = { email: user.email, password: user.password };
  } else {
    payload = roleOrCreds;
  }

  const res = await client.post("/api/auth/login", payload);
  assert.equal(
    res.status,
    200,
    `Expected login 200 for ${JSON.stringify(payload)}, got ${res.status}: ${res.text}`
  );
  assert.ok(res.data?.user, "Login response must include user object");
  return res.data.user;
}

export async function registerUser(client, overrides = {}) {
  const unique = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = overrides.email || `e2e-user-${unique}@example.com`;
  const password = overrides.password || "StrongPass!2026";
  const payload = {
    name: overrides.name || `E2E User ${unique}`,
    email,
    phone: overrides.phone || "+8801711000123",
    password,
    role: overrides.role || "BUYER",
    companyName: overrides.companyName || "E2E Dhaka Ventures Ltd.",
    tradeLicenseNo: overrides.tradeLicenseNo,
    ...overrides,
  };

  const res = await client.post("/api/auth/register", payload);
  assert.equal(
    res.status,
    201,
    `Expected register 201 for ${email}, got ${res.status}: ${res.text}`
  );
  assert.ok(res.data?.user, "Register response must include user object");
  return { user: res.data.user, email, password, res };
}
