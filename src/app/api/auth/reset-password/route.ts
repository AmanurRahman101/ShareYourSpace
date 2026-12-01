import crypto from "crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { jsonError, parseBody } from "@/modules/auth/guards";
import { clearSessionCookie } from "@/modules/auth/session";
import { passwordSchema } from "@/modules/auth/validation";

const resetPasswordSchema = z.object({
  token: z
    .string()
    .trim()
    .min(16, "Invalid or expired password reset token.")
    .max(256, "Invalid or expired password reset token."),
  newPassword: passwordSchema,
});

export async function POST(request: Request) {
  try {
    const parsed = await parseBody(request, resetPasswordSchema);
    if (parsed.error) return parsed.error;

    const tokenHash = crypto
      .createHash("sha256")
      .update(parsed.data.token)
      .digest("hex");
    const now = new Date().toISOString();

    const [preCheck] = await db
      .select({ id: passwordResetTokens.id })
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now)
        )
      )
      .limit(1);

    if (!preCheck) {
      return jsonError("Invalid or expired password reset token.", 400);
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);

    await db.transaction(async (tx) => {
      const [claimed] = await tx
        .update(passwordResetTokens)
        .set({ usedAt: now })
        .where(
          and(
            eq(passwordResetTokens.tokenHash, tokenHash),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, now)
          )
        )
        .returning();

      if (!claimed) {
        throw new DomainError("Invalid or expired password reset token.", 400);
      }

      const [target] = await tx
        .select()
        .from(users)
        .where(eq(users.id, claimed.userId))
        .limit(1);

      if (!target || target.status !== "ACTIVE") {
        throw new DomainError(
          "This account is suspended or unavailable.",
          403
        );
      }

      await tx
        .update(users)
        .set({
          passwordHash,
          tokenVersion: sql`${users.tokenVersion} + 1`,
          updatedAt: now,
        })
        .where(eq(users.id, target.id));

      await tx
        .update(passwordResetTokens)
        .set({ usedAt: now })
        .where(
          and(
            eq(passwordResetTokens.userId, target.id),
            isNull(passwordResetTokens.usedAt)
          )
        );
    });

    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonError(err.message, err.status);
    }
    console.error("Reset password error:", err);
    return jsonError("Unable to reset password right now.", 500);
  }
}
