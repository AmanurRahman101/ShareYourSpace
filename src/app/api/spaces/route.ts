import { NextResponse } from "next/server";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { spaces, users } from "@/db/schema";
import { getCurrentUser } from "@/modules/auth/session";
import { generateId, safeJsonParse, slugify } from "@/lib/utils";
import { getNormalizedMonthlyRentBdt } from "@/modules/catalog/finance";

const createSpaceSchema = z.object({
  title: z.string().min(6, "Title should be at least 6 characters."),
  titleBn: z.string().optional(),
  summary: z.string().min(10, "Add a concise highlight summary."),
  description: z.string().min(20, "Provide clear space details."),
  transactionType: z.enum(["BUY", "LEASE", "RENT", "SHARE", "JV"]),
  category: z.enum(["OFFICE", "RETAIL", "WAREHOUSE", "INDUSTRIAL", "COWORKING", "LAND"]),
  city: z.string().min(2),
  zone: z.string().min(2),
  address: z.string().min(5),
  lat: z.number(),
  lng: z.number(),
  nearestMrtStation: z.string().optional(),
  mrtDistanceMeters: z.number().optional(),
  totalAreaSqft: z.number().positive(),
  minDivisibleSqft: z.number().optional(),
  floorNumber: z.string().min(1),
  totalFloors: z.number().int().min(0).default(1),
  buildingGrade: z.enum(["A+", "A", "B", "C"]).default("A"),
  powerLoadKva: z.number().min(0).default(250),
  generatorBackupPct: z.number().min(0).max(100).default(100),
  parkingSlots: z.number().min(0).default(2),
  approachRoadWidthFt: z.number().min(10).default(60),
  ceilingHeightFt: z.number().min(0).default(11.5),
  liftsCount: z.number().min(0).default(2),
  amenities: z.array(z.string()).default([]),
  heroImage: z.string().min(1),
  priceAmountBdt: z.number().positive(),
  priceUnit: z.enum(["TOTAL", "PER_SQFT_MO", "PER_MONTH", "PER_DESK_MO", "PER_DAY"]),
  advanceMonths: z.number().min(0).default(6),
  salamiAmountBdt: z.number().min(0).default(0),
  serviceChargePerSqftBdt: z.number().min(0).default(15),
  annualEscalationPct: z.number().min(0).default(5),
  minLeaseMonths: z.number().min(0).default(24),
  negotiable: z.boolean().default(true),
  zoningAuthority: z.enum(["RAJUK", "CDA", "KDA", "BEPZA", "CITY_CORP", "SCC"]).default("RAJUK"),
  fireNocVerified: z.boolean().default(false),
  difeCompliant: z.boolean().default(false),
  leedCertified: z.string().nullable().optional(),
  tradeLicenseEligible: z.boolean().default(true),
  ndaRequiredForDocs: z.boolean().default(false),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const tx = searchParams.get("tx") || "ALL";
    const category = searchParams.get("category") || "ALL";
    const city = searchParams.get("city") || "ALL";
    const zone = (searchParams.get("zone") || "").trim().toLowerCase();
    const verifiedOnly = searchParams.get("verified") === "true";
    const fireOnly = searchParams.get("fireNoc") === "true";
    const nearMrt = searchParams.get("nearMrt") === "true";
    const minSqft = Number(searchParams.get("minSqft") || 0);
    const maxSqft = Number(searchParams.get("maxSqft") || 0);
    const minKva = Number(searchParams.get("minKva") || 0);
    const ownerId = searchParams.get("ownerId") || "";
    const includeAll = searchParams.get("includeAll") === "true";
    const sort = searchParams.get("sort") || "featured";

    const rows = await db
      .select({
        space: spaces,
        owner: {
          id: users.id,
          name: users.name,
          companyName: users.companyName,
          role: users.role,
          phone: users.phone,
          nidVerified: users.nidVerified,
          avatarColor: users.avatarColor,
          subscriptionTier: users.subscriptionTier,
        },
      })
      .from(spaces)
      .leftJoin(users, eq(spaces.ownerId, users.id))
      .orderBy(desc(spaces.createdAt));

    let items = rows.map(({ space, owner }) => ({
      ...space,
      amenities: safeJsonParse<string[]>(space.amenitiesJson, []),
      floorUnits: safeJsonParse(space.floorUnitsJson, []),
      gallery: safeJsonParse<string[]>(space.galleryJson, [space.heroImage]),
      documents: safeJsonParse(space.documentsJson, []),
      owner,
    }));

    if (!includeAll) {
      items = items.filter((s) => s.status !== "ARCHIVED");
    }
    if (ownerId) {
      items = items.filter((s) => s.ownerId === ownerId);
    }
    if (tx && tx !== "ALL") {
      items = items.filter((s) => s.transactionType === tx);
    }
    if (category && category !== "ALL") {
      items = items.filter((s) => s.category === category);
    }
    if (city && city !== "ALL") {
      items = items.filter((s) => s.city.toLowerCase() === city.toLowerCase());
    }
    if (zone) {
      items = items.filter(
        (s) =>
          s.zone.toLowerCase().includes(zone) ||
          s.city.toLowerCase().includes(zone) ||
          s.address.toLowerCase().includes(zone)
      );
    }
    if (q) {
      items = items.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.titleBn.toLowerCase().includes(q) ||
          s.zone.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          s.address.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q)
      );
    }
    if (verifiedOnly) {
      items = items.filter((s) => s.verificationStatus === "VERIFIED");
    }
    if (fireOnly) {
      items = items.filter((s) => s.fireNocVerified);
    }
    if (nearMrt) {
      items = items.filter((s) => (s.mrtDistanceMeters ?? 99999) <= 1000);
    }
    if (minSqft > 0) {
      items = items.filter((s) => s.availableAreaSqft >= minSqft);
    }
    if (maxSqft > 0) {
      items = items.filter((s) => s.availableAreaSqft <= maxSqft);
    }
    if (minKva > 0) {
      items = items.filter((s) => s.powerLoadKva >= minKva);
    }

    const boostRank: Record<string, number> = { SIGNATURE: 3, FEATURED: 2, STANDARD: 1 };

    items.sort((a, b) => {
      if (sort === "price_asc") {
        return getNormalizedMonthlyRentBdt(a) - getNormalizedMonthlyRentBdt(b);
      }
      if (sort === "price_desc") {
        return getNormalizedMonthlyRentBdt(b) - getNormalizedMonthlyRentBdt(a);
      }
      if (sort === "area_desc") {
        return b.availableAreaSqft - a.availableAreaSqft;
      }
      if (sort === "yield_desc") {
        return b.estimatedCapRatePct - a.estimatedCapRatePct;
      }
      // Default: Signature > Featured > Verified > Popularity
      const boostDiff = (boostRank[b.boostTier] ?? 1) - (boostRank[a.boostTier] ?? 1);
      if (boostDiff !== 0) return boostDiff;
      const verDiff = (b.verificationStatus === "VERIFIED" ? 1 : 0) - (a.verificationStatus === "VERIFIED" ? 1 : 0);
      if (verDiff !== 0) return verDiff;
      return b.viewsCount - a.viewsCount;
    });

    return NextResponse.json({ spaces: items, total: items.length });
  } catch (err) {
    console.error("GET /api/spaces error:", err);
    return NextResponse.json({ error: "Failed to load spaces." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to publish a commercial space." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createSpaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please check required fields." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const id = generateId("spc");
    const slug = `${slugify(d.zone)}-${slugify(d.title)}-${id.slice(-4)}`;
    const now = new Date().toISOString();

    const defaultUnits =
      d.transactionType === "SHARE" && d.minDivisibleSqft && d.minDivisibleSqft < d.totalAreaSqft
        ? [
            {
              label: `${d.floorNumber} — Wing A`,
              sqft: Math.round(d.totalAreaSqft / 2),
              status: "AVAILABLE",
              monthlyBdt:
                d.priceUnit === "PER_SQFT_MO"
                  ? Math.round((d.totalAreaSqft / 2) * d.priceAmountBdt)
                  : Math.round(d.priceAmountBdt / 2),
            },
            {
              label: `${d.floorNumber} — Wing B`,
              sqft: d.totalAreaSqft - Math.round(d.totalAreaSqft / 2),
              status: "AVAILABLE",
              monthlyBdt:
                d.priceUnit === "PER_SQFT_MO"
                  ? Math.round((d.totalAreaSqft - Math.round(d.totalAreaSqft / 2)) * d.priceAmountBdt)
                  : Math.round(d.priceAmountBdt / 2),
            },
          ]
        : [
            {
              label: `${d.floorNumber} — Full Allocation`,
              sqft: d.totalAreaSqft,
              status: "AVAILABLE",
              monthlyBdt:
                d.priceUnit === "PER_SQFT_MO"
                  ? Math.round(d.totalAreaSqft * d.priceAmountBdt)
                  : d.priceAmountBdt,
            },
          ];

    const record = {
      id,
      slug,
      ownerId: user.id,
      title: d.title.trim(),
      titleBn: (d.titleBn || d.title).trim(),
      summary: d.summary.trim(),
      description: d.description.trim(),
      transactionType: d.transactionType,
      category: d.category,
      countryCode: "BD",
      city: d.city.trim(),
      zone: d.zone.trim(),
      address: d.address.trim(),
      lat: d.lat,
      lng: d.lng,
      nearestMrtStation: d.nearestMrtStation?.trim() || null,
      mrtDistanceMeters: d.mrtDistanceMeters ?? null,
      totalAreaSqft: Math.round(d.totalAreaSqft),
      availableAreaSqft: Math.round(d.totalAreaSqft),
      minDivisibleSqft: d.minDivisibleSqft ? Math.round(d.minDivisibleSqft) : Math.round(d.totalAreaSqft),
      floorNumber: d.floorNumber.trim(),
      totalFloors: d.totalFloors,
      buildingGrade: d.buildingGrade,
      powerLoadKva: Math.round(d.powerLoadKva),
      generatorBackupPct: Math.round(d.generatorBackupPct),
      parkingSlots: Math.round(d.parkingSlots),
      approachRoadWidthFt: Math.round(d.approachRoadWidthFt),
      ceilingHeightFt: d.ceilingHeightFt,
      liftsCount: Math.round(d.liftsCount),
      amenitiesJson: JSON.stringify(d.amenities),
      floorUnitsJson: JSON.stringify(defaultUnits),
      heroImage: d.heroImage,
      galleryJson: JSON.stringify([d.heroImage]),
      priceAmountBdt: d.priceAmountBdt,
      priceUnit: d.priceUnit,
      advanceMonths: Math.round(d.advanceMonths),
      salamiAmountBdt: d.salamiAmountBdt,
      serviceChargePerSqftBdt: d.serviceChargePerSqftBdt,
      annualEscalationPct: d.annualEscalationPct,
      minLeaseMonths: Math.round(d.minLeaseMonths),
      negotiable: d.negotiable,
      estimatedCapRatePct: 8.2,
      zoningAuthority: d.zoningAuthority,
      fireNocVerified: d.fireNocVerified,
      difeCompliant: d.difeCompliant,
      leedCertified: d.leedCertified || null,
      tradeLicenseEligible: d.tradeLicenseEligible,
      verificationStatus: "UNVERIFIED" as const,
      verificationNotes: "Newly listed by owner. Eligible for ShareYourSpace Verified physical & legal audit.",
      boostTier: "STANDARD" as const,
      boostExpiresAt: null,
      ndaRequiredForDocs: d.ndaRequiredForDocs,
      documentsJson: JSON.stringify([
        { name: `${d.zoningAuthority} Commercial Eligibility Summary.pdf`, size: "1.1 MB", type: "ZONING" },
      ]),
      viewsCount: 1,
      inquiriesCount: 0,
      status: "ACTIVE" as const,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(spaces).values(record);

    return NextResponse.json({ space: record }, { status: 201 });
  } catch (err) {
    console.error("POST /api/spaces error:", err);
    return NextResponse.json({ error: "Failed to publish listing." }, { status: 500 });
  }
}
