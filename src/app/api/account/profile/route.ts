import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { jsonError, requireUser } from "@/modules/auth/guards";
import { toPublicUser } from "@/modules/auth/session";

const PRIVILEGED_PROFILE_KEYS = [
  "role",
  "status",
  "kycStatus",
  "nidVerified",
  "subscriptionTier",
  "tokenVersion",
  "passwordHash",
  "id",
  "email",
] as const;

const profilePatchSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be at most 100 characters.")
    .optional(),
  phone: z
    .string()
    .trim()
    .min(8, "Please enter a valid mobile number.")
    .max(30, "Phone number must be at most 30 characters.")
    .optional(),
  companyName: z
    .string()
    .trim()
    .max(160, "Company name must be at most 160 characters.")
    .optional()
    .nullable(),
  tradeLicenseNo: z
    .string()
    .trim()
    .max(80, "Trade license number must be at most 80 characters.")
    .optional()
    .nullable(),
  nidNumber: z
    .string()
    .trim()
    .max(24, "NID number must be at most 24 characters.")
    .optional()
    .nullable(),
  bio: z
    .string()
    .trim()
    .max(500, "Bio must be at most 500 characters.")
    .optional()
    .nullable(),
  avatarColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Avatar color must be a valid hex color.")
    .optional(),
  submitKyc: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  return NextResponse.json({ user: auth.user });
}

export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  try {
    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      return jsonError("Invalid JSON request body.", 400);
    }

    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return jsonError("Invalid request payload.", 400);
    }

    const rawObj = raw as Record<string, unknown>;
    for (const key of PRIVILEGED_PROFILE_KEYS) {
      if (rawObj[key] !== undefined) {
        return jsonError(
          "Forbidden: privileged account fields cannot be modified via profile.",
          403
        );
      }
    }

    const parsed = profilePatchSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid profile update payload.",
        400,
        {
          details: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        }
      );
    }

    const data = parsed.data;
    const normalizedCompany =
      data.companyName !== undefined ? data.companyName || null : undefined;
    const normalizedTradeLicense =
      data.tradeLicenseNo !== undefined
        ? data.tradeLicenseNo || null
        : undefined;
    const normalizedNid =
      data.nidNumber !== undefined ? data.nidNumber || null : undefined;
    const normalizedBio =
      data.bio !== undefined ? data.bio || null : undefined;

    if (
      normalizedNid !== undefined &&
      normalizedNid !== null &&
      normalizedNid.length < 8
    ) {
      return jsonError(
        "NID number must be between 8 and 24 characters.",
        400
      );
    }

    const nextNid =
      normalizedNid !== undefined ? normalizedNid : auth.user.nidNumber;
    const nextTradeLicense =
      normalizedTradeLicense !== undefined
        ? normalizedTradeLicense
        : auth.user.tradeLicenseNo;

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (data.name !== undefined) updates.name = data.name;
    if (data.phone !== undefined) updates.phone = data.phone;
    if (normalizedCompany !== undefined) updates.companyName = normalizedCompany;
    if (normalizedTradeLicense !== undefined)
      updates.tradeLicenseNo = normalizedTradeLicense;
    if (normalizedNid !== undefined) updates.nidNumber = normalizedNid;
    if (normalizedBio !== undefined) updates.bio = normalizedBio;
    if (data.avatarColor !== undefined) updates.avatarColor = data.avatarColor;

    if (data.submitKyc === true) {
      if (!nextNid && !nextTradeLicense) {
        return jsonError(
          "Provide an NID number or Trade License number to submit KYC.",
          400
        );
      }
      updates.kycStatus = "PENDING";
      updates.nidVerified = false;
      updates.kycNotes = null;
    } else if (
      auth.user.kycStatus === "VERIFIED" &&
      ((normalizedNid !== undefined && nextNid !== auth.user.nidNumber) ||
        (normalizedTradeLicense !== undefined &&
          nextTradeLicense !== auth.user.tradeLicenseNo))
    ) {
      updates.kycStatus = "UNSUBMITTED";
      updates.nidVerified = false;
      updates.kycNotes = null;
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, auth.user.id))
      .returning();

    if (!updated) {
      return jsonError("Account not found.", 404);
    }

    return NextResponse.json({ user: toPublicUser(updated) });
  } catch (err) {
    console.error("Profile update error:", err);
    return jsonError("Unable to update profile right now.", 500);
  }
}
