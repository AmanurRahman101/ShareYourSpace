import crypto from "crypto";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { jsonError, parseBody } from "@/modules/auth/guards";
import { generateId } from "@/lib/utils";

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address."),
});

const GENERIC_MESSAGE =
  "If an active account exists for that email, reset instructions have been issued.";

export async function POST(request: Request) {
  try {
    const parsed = await parseBody(request, forgotPasswordSchema);
    if (parsed.error) return parsed.error;

    const [found] = await db
      .select()
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);

    if (!found || found.status !== "ACTIVE") {
      return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(passwordResetTokens)
        .set({ usedAt: now })
        .where(
          and(
            eq(passwordResetTokens.userId, found.id),
            isNull(passwordResetTokens.usedAt)
          )
        );

      await tx.insert(passwordResetTokens).values({
        id: generateId("prt"),
        userId: found.id,
        tokenHash,
        expiresAt,
        usedAt: null,
        createdAt: now,
      });
    });

    const allowPreview =
      !process.env.SMTP_HOST &&
      process.env.ALLOW_RESET_TOKEN_PREVIEW !== "false" &&
      found.role !== "ADMIN";

    return NextResponse.json({
      ok: true,
      message: GENERIC_MESSAGE,
      ...(allowPreview ? { devResetToken: rawToken } : {}),
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return jsonError("Unable to process password reset request.", 500);
  }
}
