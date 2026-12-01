import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { generateId } from "@/lib/utils";
import { jsonError, parseBody, requireAdmin } from "@/modules/auth/guards";
import { upsertPlatformSettings } from "@/modules/settings/service";

const adminSettingsPatchSchema = z.object({
  settings: z.record(z.string(), z.union([z.string(), z.number()])),
});

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const admin = auth.user;

  const parsed = await parseBody(request, adminSettingsPatchSchema);
  if (parsed.error) return parsed.error;

  const entries = parsed.data.settings;
  const keys = Object.keys(entries);
  if (keys.length === 0) {
    return jsonError("At least one platform setting is required.", 400);
  }

  const now = new Date().toISOString();

  try {
    const updated = await db.transaction(async (tx) => {
      const nextSettings = await upsertPlatformSettings(entries, tx);
      await tx.insert(adminAuditLogs).values({
        id: generateId("aud"),
        adminId: admin.id,
        action: "UPDATE_SETTINGS",
        targetType: "SETTING",
        targetId: keys.join(","),
        detailsJson: JSON.stringify({ updatedKeys: keys, settings: entries }),
        createdAt: now,
      });
      return nextSettings;
    });

    return NextResponse.json({ ok: true, settings: updated });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonError(err.message, err.status);
    }
    console.error("PATCH /api/admin/settings error:", err);
    return jsonError("Failed to update platform settings.", 500);
  }
}
