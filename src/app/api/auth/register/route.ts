import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { parseBody } from "@/modules/auth/guards";
import { setSessionCookie, toPublicUser } from "@/modules/auth/session";
import { passwordSchema } from "@/modules/auth/validation";
import { generateId } from "@/lib/utils";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address."),
  phone: z
    .string()
    .trim()
    .min(8, "Please enter a valid Bangladesh or international mobile number."),
  password: passwordSchema,
  role: z.enum(["BUYER", "SELLER", "BROKER"]).default("BUYER"),
  companyName: z.string().trim().optional(),
  tradeLicenseNo: z.string().trim().optional(),
});

export async function POST(request: Request) {
  try {
    const parsed = await parseBody(request, registerSchema);
    if (parsed.error) return parsed.error;

    const email = parsed.data.email;
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const id = generateId("usr");
    const palette = ["#059669", "#0EA5E9", "#D4AF6A", "#0D9488", "#2563EB"];
    const avatarColor = palette[Math.floor(Math.random() * palette.length)];
    const now = new Date().toISOString();

    const newUser = {
      id,
      name: parsed.data.name,
      email,
      phone: parsed.data.phone,
      passwordHash,
      role: parsed.data.role,
      status: "ACTIVE" as const,
      companyName: parsed.data.companyName || null,
      tradeLicenseNo: parsed.data.tradeLicenseNo || null,
      nidNumber: null,
      nidVerified: false,
      kycStatus: "UNSUBMITTED" as const,
      kycNotes: null,
      onboardingCompleted: false,
      tokenVersion: 1,
      subscriptionTier: "FREE" as const,
      leadCredits: 0,
      avatarColor,
      bio: null,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    await db.insert(users).values(newUser);
    await setSessionCookie(newUser.id, newUser.role, newUser.tokenVersion);

    return NextResponse.json({ user: toPublicUser(newUser) }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
