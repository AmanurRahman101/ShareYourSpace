import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users, spaces, deals, payments, platformSettings } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin privileges required." }, { status: 403 });
  }

  const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
  const allSpaces = await db.select().from(spaces).orderBy(desc(spaces.createdAt));
  const allDeals = await db.select().from(deals).orderBy(desc(deals.updatedAt));
  const allPayments = await db.select().from(payments).orderBy(desc(payments.createdAt));
  const settings = await db.select().from(platformSettings);

  const totalRevenueBdt = allPayments.reduce((acc, p) => acc + p.platformFeeBdt, 0);
  const totalEscrowHeldBdt = allDeals
    .filter((d) => d.stage === "ESCROW_FUNDED")
    .reduce((acc, d) => acc + d.escrowAmountBdt, 0);

  return NextResponse.json({
    metrics: {
      totalUsers: allUsers.length,
      totalSpaces: allSpaces.length,
      verifiedSpaces: allSpaces.filter((s) => s.verificationStatus === "VERIFIED").length,
      pendingAudits: allSpaces.filter((s) => s.verificationStatus === "PENDING_AUDIT").length,
      activeDeals: allDeals.filter((d) => !["CLOSED_WON", "CANCELLED"].includes(d.stage)).length,
      closedDeals: allDeals.filter((d) => d.stage === "CLOSED_WON").length,
      totalRevenueBdt,
      totalEscrowHeldBdt,
    },
    users: allUsers.map(({ passwordHash: _omit, ...u }) => u),
    spaces: allSpaces,
    deals: allDeals,
    payments: allPayments,
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
  });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin privileges required." }, { status: 403 });
  }

  const body = await request.json();
  const now = new Date().toISOString();

  if (body.target === "SPACE" && body.id) {
    const patch: Record<string, unknown> = { updatedAt: now };
    if (body.verificationStatus) patch.verificationStatus = body.verificationStatus;
    if (body.verificationNotes !== undefined) patch.verificationNotes = body.verificationNotes;
    if (body.status) patch.status = body.status;
    if (body.boostTier) patch.boostTier = body.boostTier;
    if (body.fireNocVerified !== undefined) patch.fireNocVerified = body.fireNocVerified;
    await db.update(spaces).set(patch).where(eq(spaces.id, body.id));
    return NextResponse.json({ ok: true });
  }

  if (body.target === "USER" && body.id) {
    const patch: Record<string, unknown> = {};
    if (body.nidVerified !== undefined) patch.nidVerified = body.nidVerified;
    if (body.subscriptionTier) patch.subscriptionTier = body.subscriptionTier;
    if (body.role) patch.role = body.role;
    await db.update(users).set(patch).where(eq(users.id, body.id));
    return NextResponse.json({ ok: true });
  }

  if (body.target === "SETTING" && body.key && body.value !== undefined) {
    await db
      .insert(platformSettings)
      .values({ key: body.key, value: String(body.value), updatedAt: now })
      .onConflictDoUpdate({
        target: platformSettings.key,
        set: { value: String(body.value), updatedAt: now },
      });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown admin target." }, { status: 400 });
}
