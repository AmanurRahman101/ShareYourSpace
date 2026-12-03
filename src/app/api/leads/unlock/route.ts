import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { leadUnlocks, spaces, users } from "@/db/schema";
import { jsonError, parseBody, requireUser } from "@/modules/auth/guards";
import { generateId } from "@/lib/utils";

const unlockSchema = z.object({
  spaceId: z.string().trim().min(1, "spaceId is required."),
});

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const unlocked = await db
    .select({ spaceId: leadUnlocks.spaceId, createdAt: leadUnlocks.createdAt })
    .from(leadUnlocks)
    .where(eq(leadUnlocks.userId, auth.user.id));

  return NextResponse.json({
    leadCredits: auth.user.leadCredits,
    unlockedSpaceIds: unlocked.map((r) => r.spaceId),
    unlocks: unlocked,
  });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const parsed = await parseBody(request, unlockSchema);
  if (parsed.error) return parsed.error;

  const { spaceId } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [row] = await tx
        .select({
          space: spaces,
          owner: {
            id: users.id,
            name: users.name,
            companyName: users.companyName,
            phone: users.phone,
            email: users.email,
            role: users.role,
          },
        })
        .from(spaces)
        .leftJoin(users, eq(spaces.ownerId, users.id))
        .where(eq(spaces.id, spaceId))
        .limit(1);

      if (!row || !row.owner) {
        return { error: jsonError("Commercial space not found.", 404) };
      }

      const [freshUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);
      if (!freshUser) {
        return { error: jsonError("Account not found.", 401) };
      }

      const isSelfOrAdmin =
        row.space.ownerId === user.id || user.role === "ADMIN";
      const [existing] = await tx
        .select()
        .from(leadUnlocks)
        .where(
          and(eq(leadUnlocks.userId, user.id), eq(leadUnlocks.spaceId, spaceId))
        )
        .limit(1);

      if (isSelfOrAdmin || existing) {
        return {
          status: 200,
          payload: {
            unlocked: true,
            alreadyUnlocked: true,
            leadCredits: freshUser.leadCredits,
            ownerContact: row.owner,
          },
        };
      }

      if (freshUser.leadCredits < 1) {
        return {
          status: 402,
          payload: {
            error:
              "You need 1 Verified Lead Credit to reveal direct owner contact details. Top up instantly via bKash or Nagad.",
            code: "INSUFFICIENT_CREDITS",
            leadCredits: freshUser.leadCredits,
          },
        };
      }

      const now = new Date().toISOString();
      await tx
        .update(users)
        .set({
          leadCredits: sql`${users.leadCredits} - 1`,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      await tx.insert(leadUnlocks).values({
        id: generateId("ulk"),
        userId: user.id,
        spaceId,
        creditsSpent: 1,
        createdAt: now,
      });

      const [updatedUser] = await tx
        .select({ leadCredits: users.leadCredits })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);

      return {
        status: 200,
        payload: {
          unlocked: true,
          alreadyUnlocked: false,
          leadCredits: updatedUser?.leadCredits ?? Math.max(0, freshUser.leadCredits - 1),
          ownerContact: row.owner,
        },
      };
    });

    if ("error" in result && result.error) {
      return result.error;
    }

    return NextResponse.json(result.payload, { status: result.status });
  } catch (err) {
    console.error("POST /api/leads/unlock error:", err);
    return jsonError("Unable to unlock direct contact right now.", 500);
  }
}
