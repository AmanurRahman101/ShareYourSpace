import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { parseBody } from "@/modules/auth/guards";
import { setSessionCookie, toPublicUser } from "@/modules/auth/session";

const DEMO_EMAILS: Record<"BUYER" | "SELLER" | "BROKER", string> = {
  BUYER: "buyer@shareyourspace.bd",
  SELLER: "landlord@shareyourspace.bd",
  BROKER: "broker@shareyourspace.bd",
};

const loginSchema = z.union([
  z.object({
    demoRole: z.string().trim().min(1, "Demo role is required."),
  }),
  z.object({
    email: z.string().trim().email("Please enter a valid email address."),
    password: z.string().min(1, "Password is required."),
  }),
]);

export async function POST(request: Request) {
  try {
    const parsed = await parseBody(request, loginSchema);
    if (parsed.error) return parsed.error;

    const now = new Date().toISOString();

    if ("demoRole" in parsed.data) {
      const roleKey = parsed.data.demoRole.toUpperCase();
      if (roleKey === "ADMIN") {
        return NextResponse.json(
          { error: "Admin demo sign-in is disabled." },
          { status: 403 }
        );
      }

      if (roleKey !== "BUYER" && roleKey !== "SELLER" && roleKey !== "BROKER") {
        return NextResponse.json(
          { error: "Unsupported demo role." },
          { status: 400 }
        );
      }

      const [demoUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, DEMO_EMAILS[roleKey]))
        .limit(1);

      if (!demoUser) {
        return NextResponse.json(
          { error: "Demo account not found. Please run database seed." },
          { status: 404 }
        );
      }

      if (demoUser.status !== "ACTIVE") {
        return NextResponse.json(
          { error: "This account has been suspended." },
          { status: 403 }
        );
      }

      const [updatedDemoUser] = await db
        .update(users)
        .set({ lastLoginAt: now, updatedAt: now })
        .where(eq(users.id, demoUser.id))
        .returning();

      const activeUser = updatedDemoUser ?? demoUser;
      await setSessionCookie(
        activeUser.id,
        activeUser.role,
        activeUser.tokenVersion
      );
      return NextResponse.json({ user: toPublicUser(activeUser) });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;

    const [found] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!found) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const ok = await bcrypt.compare(password, found.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (found.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "This account has been suspended. Please contact support." },
        { status: 403 }
      );
    }

    const [updatedUser] = await db
      .update(users)
      .set({ lastLoginAt: now, updatedAt: now })
      .where(eq(users.id, found.id))
      .returning();

    const activeUser = updatedUser ?? found;
    await setSessionCookie(
      activeUser.id,
      activeUser.role,
      activeUser.tokenVersion
    );
    return NextResponse.json({ user: toPublicUser(activeUser) });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
