import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";
import { bangladeshPaymentGateway } from "@/modules/payments/gateway";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ payments: [] });

  const list =
    user.role === "ADMIN"
      ? await db.select().from(payments).orderBy(desc(payments.createdAt))
      : await db
          .select()
          .from(payments)
          .where(eq(payments.userId, user.id))
          .orderBy(desc(payments.createdAt));

  return NextResponse.json({ payments: list });
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to complete payment." }, { status: 401 });
    }

    const body = await request.json();
    const receipt = await bangladeshPaymentGateway.charge({
      userId: user.id,
      spaceId: body.spaceId ?? null,
      dealId: body.dealId ?? null,
      paymentType: body.paymentType,
      method: body.method,
      amountBdt: Number(body.amountBdt),
      payerPhoneOrAccount: String(body.payerPhoneOrAccount || ""),
      description: String(body.description || "ShareYourSpace Transaction"),
      metadata: body.metadata,
    });

    return NextResponse.json({ receipt }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Payment failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
