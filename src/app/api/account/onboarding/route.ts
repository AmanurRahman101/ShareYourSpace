import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { jsonError, requireUser } from "@/modules/auth/guards";
import { setSessionCookie, toPublicUser } from "@/modules/auth/session";

const onboardingSchema = z.object({
  role: z.enum(["BUYER", "SELLER", "BROKER"]).optional(),
  companyName: z
    .string()
    .trim()
    .max(160, "Company name must be at most 160 characters.")
    .optional()
    .nullable(),
  phone: z
    .string()
    .trim()
    .min(8, "Please enter a valid mobile number.")
    .max(30, "Phone number must be at most 30 characters.")
    .optional(),
  bio: z
    .string()
    .trim()
    .max(500, "Bio must be at most 500 characters.")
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
  submitKyc: z.boolean().optional(),
});

export async function POST(request: Request) {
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
    if (
      typeof rawObj.role === "string" &&
      rawObj.role.trim().toUpperCase() === "ADMIN"
    ) {
      return jsonError("Admin role cannot be assigned via onboarding.", 403);
    }
    if (auth.user.role === "ADMIN" && rawObj.role !== undefined) {
      return jsonError("Admin role cannot be modified via onboarding.", 403);
    }

    const parsed = onboardingSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid onboarding payload.",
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
    const normalizedBio =
      data.bio !== undefined ? data.bio || null : undefined;
    const normalizedTradeLicense =
      data.tradeLicenseNo !== undefined
        ? data.tradeLicenseNo || null
        : undefined;
    const normalizedNid =
      data.nidNumber !== undefined ? data.nidNumber || null : undefined;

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

    const now = new Date().toISOString();
    const roleChanged =
      data.role !== undefined &&
      auth.user.role !== "ADMIN" &&
      data.role !== auth.user.role;

    const updates: Record<string, unknown> = {
      onboardingCompleted: true,
      updatedAt: now,
    };

    if (data.phone !== undefined) updates.phone = data.phone;
    if (normalizedCompany !== undefined) updates.companyName = normalizedCompany;
    if (normalizedBio !== undefined) updates.bio = normalizedBio;
    if (normalizedTradeLicense !== undefined)
      updates.tradeLicenseNo = normalizedTradeLicense;
    if (normalizedNid !== undefined) updates.nidNumber = normalizedNid;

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

    if (roleChanged && data.role) {
      updates.role = data.role;
      updates.tokenVersion = sql`${users.tokenVersion} + 1`;
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, auth.user.id))
      .returning();

    if (!updated) {
      return jsonError("Account not found.", 404);
    }

    if (roleChanged) {
      await setSessionCookie(updated.id, updated.role, updated.tokenVersion);
    }

    return NextResponse.json({ user: toPublicUser(updated) });
  } catch (err) {
    console.error("Onboarding error:", err);
    return jsonError("Unable to complete onboarding right now.", 500);
  }
}
