import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { jsonError, parseBody, requireUser } from "@/modules/auth/guards";
import { setSessionCookie } from "@/modules/auth/session";
import { passwordSchema } from "@/modules/auth/validation";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: passwordSchema,
});

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  try {
    const parsed = await parseBody(request, changePasswordSchema);
    if (parsed.error) return parsed.error;

    const [found] = await db
      .select()
      .from(users)
      .where(eq(users.id, auth.user.id))
      .limit(1);

    if (!found) {
      return jsonError("Authentication required.", 401);
    }

    const matches = await bcrypt.compare(
      parsed.data.currentPassword,
      found.passwordHash
    );
    if (!matches) {
      return jsonError("Current password is incorrect.", 400);
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 10);
    const now = new Date().toISOString();

    const [updated] = await db
      .update(users)
      .set({
        passwordHash: newHash,
        tokenVersion: sql`${users.tokenVersion} + 1`,
        updatedAt: now,
      })
      .where(eq(users.id, found.id))
      .returning();

    if (!updated) {
      return jsonError("Account not found.", 404);
    }

    await setSessionCookie(updated.id, updated.role, updated.tokenVersion);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Change password error:", err);
    return jsonError("Unable to update password right now.", 500);
  }
}
