import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { setSessionCookie, toPublicUser } from "@/modules/auth/session";

const DEMO_EMAILS: Record<string, string> = {
  BUYER: "buyer@shareyourspace.bd",
  SELLER: "landlord@shareyourspace.bd",
  BROKER: "broker@shareyourspace.bd",
  ADMIN: "admin@shareyourspace.bd",
};

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // 1-Click Instant Demo Persona Login
    if (body.demoRole && DEMO_EMAILS[body.demoRole]) {
      const [demoUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, DEMO_EMAILS[body.demoRole]))
        .limit(1);

      if (!demoUser) {
        return NextResponse.json(
          { error: "Demo account not found. Please run database seed." },
          { status: 404 }
        );
      }
      await setSessionCookie(demoUser.id, demoUser.role);
      return NextResponse.json({ user: toPublicUser(demoUser) });
    }

    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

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

    await setSessionCookie(found.id, found.role);
    return NextResponse.json({ user: toPublicUser(found) });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}
