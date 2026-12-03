import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { jsonError, parseBody, requireUser } from "@/modules/auth/guards";
import { bangladeshPaymentGateway } from "@/modules/payments/gateway";

const createPaymentSchema = z.object({
  paymentType: z.enum([
    "LISTING_BOOST",
    "VERIFICATION_AUDIT",
    "SUBSCRIPTION",
    "ESCROW_TOKEN",
    "FLEX_BOOKING",
    "LEAD_CREDIT_PACK",
    "DUE_DILIGENCE_REPORT",
    "BROKERAGE_COMMISSION",
  ]),
  method: z.enum(["BKASH", "NAGAD", "SSLCOMMERZ_CARD", "BANK_RTGS"]),
  spaceId: z.string().trim().min(1).nullable().optional(),
  dealId: z.string().trim().min(1).nullable().optional(),
  amountBdt: z.number().finite().positive().optional(),
  payerPhoneOrAccount: z
    .string()
    .trim()
    .min(
      6,
      "Please enter a valid bKash/Nagad wallet number, card, or bank account reference."
    ),
  description: z.string().trim().max(500).optional(),
  metadata: z
    .object({
      boostTier: z.enum(["FEATURED", "SIGNATURE"]).optional(),
      subscriptionTier: z
        .enum(["GROWTH_BROKER", "DEVELOPER_PRO"])
        .optional(),
      leadPackId: z.enum(["STARTER_5", "DESK_15", "AGENCY_40"]).optional(),
    })
    .optional(),
});

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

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
    const auth = await requireUser();
    if (auth.error) return auth.error;
    const user = auth.user;

    const parsed = await parseBody(request, createPaymentSchema);
    if (parsed.error) return parsed.error;

    const d = parsed.data;
    const receipt = await bangladeshPaymentGateway.charge({
      actor: user,
      userId: user.id,
      spaceId: d.spaceId ?? null,
      dealId: d.dealId ?? null,
      paymentType: d.paymentType,
      method: d.method,
      amountBdt: d.amountBdt,
      payerPhoneOrAccount: d.payerPhoneOrAccount,
      description: d.description || "ShareYourSpace Transaction",
      metadata: d.metadata,
    });

    return NextResponse.json({ receipt }, { status: 201 });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonError(err.message, err.status);
    }
    const msg = err instanceof Error ? err.message : "Payment failed.";
    return jsonError(msg, 400);
  }
}
