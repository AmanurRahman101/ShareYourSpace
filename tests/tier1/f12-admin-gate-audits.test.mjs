import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_SPACES, makeValidSpacePayload } from "../lib/fixtures.mjs";
import { createHttpClient, loginAs } from "../lib/http.mjs";

describe("Tier 1 — F12: Admin Auth Gate & Space Audits", () => {
  test("F12.1: Authenticated ADMIN accesses GET /api/admin/overview with full operations payload", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.get("/api/admin/overview");
    assert.equal(res.status, 200, `Expected 200 on admin overview, got ${res.status}: ${res.text}`);
    for (const key of ["metrics", "spaces", "users", "deals", "payments", "payouts", "auditLogs", "settings"]) {
      assert.ok(key in res.data, `Expected "${key}" in GET /api/admin/overview response`);
    }
  });

  test("F12.2: Admin approves pending space audit with verificationNotes and fireSafetyCertified", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/spaces/${SEEDED_SPACES.NARAYANGANJ_INDUSTRIAL.id}`, {
      verificationStatus: "VERIFIED",
      verificationNotes: "Laser measurement and RAJUK clearance verified on site.",
      fireSafetyCertified: true,
    });
    assert.equal(res.status, 200, `Expected 200 approving space, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.space?.verificationStatus, "VERIFIED");
    assert.equal(
      res.data?.space?.verificationNotes,
      "Laser measurement and RAJUK clearance verified on site."
    );
    assert.equal(res.data?.space?.fireNocVerified, true);
  });

  test("F12.3: Admin rejects pending space audit with persisted rejection notes", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const res = await admin.patch(`/api/admin/spaces/${SEEDED_SPACES.SYLHET_RETAIL.id}`, {
      verificationStatus: "REJECTED",
      verificationNotes: "Missing updated Fire NOC certificate for 2026.",
    });
    assert.equal(res.status, 200, `Expected 200 rejecting space, got ${res.status}: ${res.text}`);
    assert.equal(res.data?.space?.verificationStatus, "REJECTED");
    assert.equal(res.data?.space?.verificationNotes, "Missing updated Fire NOC certificate for 2026.");
  });

  test("F12.4: Admin updates boostTier and listing status on a space", async () => {
    const seller = createHttpClient();
    await loginAs(seller, "SELLER");
    const created = await seller.post("/api/spaces", makeValidSpacePayload());
    assert.equal(created.status, 201);
    const spaceId = created.data.space.id;

    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");
    const patchRes = await admin.patch(`/api/admin/spaces/${spaceId}`, {
      boostTier: "FEATURED",
      status: "ARCHIVED",
    });
    assert.equal(patchRes.status, 200, `Expected 200 updating space boost/status, got ${patchRes.status}: ${patchRes.text}`);
    assert.equal(patchRes.data?.space?.boostTier, "FEATURED");
    assert.equal(patchRes.data?.space?.status, "ARCHIVED");
  });

  test("F12.5: Space audit mutations append entries to admin auditLogs", async () => {
    const admin = createHttpClient();
    await loginAs(admin, "ADMIN");

    const note = `Audit check note ${Date.now()}`;
    await admin.patch(`/api/admin/spaces/${SEEDED_SPACES.NARAYANGANJ_INDUSTRIAL.id}`, {
      verificationStatus: "VERIFIED",
      verificationNotes: note,
    });

    const ov = await admin.get("/api/admin/overview");
    assert.equal(ov.status, 200);
    assert.ok(
      ov.data?.auditLogs?.some(
        (log) =>
          log.targetId === SEEDED_SPACES.NARAYANGANJ_INDUSTRIAL.id &&
          String(log.notes ?? log.detailsJson ?? "").includes(note)
      ),
      "Expected auditLogs entry matching targetId and verification note"
    );
  });
});
