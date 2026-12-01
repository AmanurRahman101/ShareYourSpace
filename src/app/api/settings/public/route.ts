import { NextResponse } from "next/server";
import { getPublicSettings } from "@/modules/settings/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getPublicSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    console.error("GET /api/settings/public error:", err);
    return NextResponse.json(
      { error: "Failed to load platform settings." },
      { status: 500 }
    );
  }
}
