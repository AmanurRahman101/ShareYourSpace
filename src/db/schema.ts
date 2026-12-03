import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["BUYER", "SELLER", "BROKER", "ADMIN"] })
    .notNull()
    .default("BUYER"),
  status: text("status", { enum: ["ACTIVE", "SUSPENDED"] })
    .notNull()
    .default("ACTIVE"),
  companyName: text("company_name"),
  tradeLicenseNo: text("trade_license_no"),
  nidNumber: text("nid_number"),
  nidVerified: integer("nid_verified", { mode: "boolean" }).notNull().default(false),
  kycStatus: text("kyc_status", {
    enum: ["UNSUBMITTED", "PENDING", "VERIFIED", "REJECTED"],
  })
    .notNull()
    .default("UNSUBMITTED"),
  kycNotes: text("kyc_notes"),
  onboardingCompleted: integer("onboarding_completed", { mode: "boolean" })
    .notNull()
    .default(false),
  tokenVersion: integer("token_version").notNull().default(1),
  subscriptionTier: text("subscription_tier", {
    enum: ["FREE", "GROWTH_BROKER", "DEVELOPER_PRO"],
  })
    .notNull()
    .default("FREE"),
  leadCredits: integer("lead_credits").notNull().default(0),
  avatarColor: text("avatar_color").notNull().default("#059669"),
  bio: text("bio"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at"),
  lastLoginAt: text("last_login_at"),
});

export const passwordResetTokens = sqliteTable("password_reset_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: text("expires_at").notNull(),
  usedAt: text("used_at"),
  createdAt: text("created_at").notNull(),
});

export const spaces = sqliteTable("spaces", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => users.id),
  title: text("title").notNull(),
  titleBn: text("title_bn").notNull(),
  summary: text("summary").notNull(),
  description: text("description").notNull(),
  transactionType: text("transaction_type", {
    enum: ["BUY", "LEASE", "RENT", "SHARE", "JV"],
  }).notNull(),
  category: text("category", {
    enum: ["OFFICE", "RETAIL", "WAREHOUSE", "INDUSTRIAL", "COWORKING", "LAND"],
  }).notNull(),
  countryCode: text("country_code").notNull().default("BD"),
  city: text("city").notNull(),
  zone: text("zone").notNull(),
  address: text("address").notNull(),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  nearestMrtStation: text("nearest_mrt_station"),
  mrtDistanceMeters: integer("mrt_distance_meters"),

  totalAreaSqft: integer("total_area_sqft").notNull(),
  availableAreaSqft: integer("available_area_sqft").notNull(),
  minDivisibleSqft: integer("min_divisible_sqft"),
  floorNumber: text("floor_number").notNull(),
  totalFloors: integer("total_floors").notNull().default(1),
  buildingGrade: text("building_grade", { enum: ["A+", "A", "B", "C"] })
    .notNull()
    .default("A"),
  powerLoadKva: integer("power_load_kva").notNull().default(250),
  generatorBackupPct: integer("generator_backup_pct").notNull().default(100),
  parkingSlots: integer("parking_slots").notNull().default(0),
  approachRoadWidthFt: integer("approach_road_width_ft").notNull().default(60),
  ceilingHeightFt: real("ceiling_height_ft").notNull().default(11.5),
  liftsCount: integer("lifts_count").notNull().default(2),

  amenitiesJson: text("amenities_json").notNull().default("[]"),
  floorUnitsJson: text("floor_units_json").notNull().default("[]"),
  heroImage: text("hero_image").notNull(),
  galleryJson: text("gallery_json").notNull().default("[]"),

  priceAmountBdt: real("price_amount_bdt").notNull(),
  priceUnit: text("price_unit", {
    enum: ["TOTAL", "PER_SQFT_MO", "PER_MONTH", "PER_DESK_MO", "PER_DAY"],
  }).notNull(),
  advanceMonths: integer("advance_months").notNull().default(6),
  salamiAmountBdt: real("salami_amount_bdt").notNull().default(0),
  serviceChargePerSqftBdt: real("service_charge_per_sqft_bdt").notNull().default(18),
  annualEscalationPct: real("annual_escalation_pct").notNull().default(5),
  minLeaseMonths: integer("min_lease_months").notNull().default(24),
  negotiable: integer("negotiable", { mode: "boolean" }).notNull().default(true),
  estimatedCapRatePct: real("estimated_cap_rate_pct").notNull().default(7.2),

  zoningAuthority: text("zoning_authority", {
    enum: ["RAJUK", "CDA", "KDA", "BEPZA", "CITY_CORP", "SCC"],
  })
    .notNull()
    .default("RAJUK"),
  fireNocVerified: integer("fire_noc_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  difeCompliant: integer("dife_compliant", { mode: "boolean" })
    .notNull()
    .default(false),
  leedCertified: text("leed_certified"),
  tradeLicenseEligible: integer("trade_license_eligible", { mode: "boolean" })
    .notNull()
    .default(true),
  verificationStatus: text("verification_status", {
    enum: ["UNVERIFIED", "PENDING_AUDIT", "VERIFIED", "REJECTED"],
  })
    .notNull()
    .default("UNVERIFIED"),
  verificationNotes: text("verification_notes"),
  verifiedBy: text("verified_by").references(() => users.id),
  verifiedAt: text("verified_at"),
  boostTier: text("boost_tier", {
    enum: ["STANDARD", "FEATURED", "SIGNATURE"],
  })
    .notNull()
    .default("STANDARD"),
  mandateType: text("mandate_type", {
    enum: ["OPEN", "MANAGED_BROKERAGE", "MANAGED_FLEX"],
  })
    .notNull()
    .default("OPEN"),
  boostExpiresAt: text("boost_expires_at"),
  ndaRequiredForDocs: integer("nda_required_for_docs", { mode: "boolean" })
    .notNull()
    .default(true),
  documentsJson: text("documents_json").notNull().default("[]"),

  viewsCount: integer("views_count").notNull().default(0),
  inquiriesCount: integer("inquiries_count").notNull().default(0),
  status: text("status", {
    enum: ["ACTIVE", "UNDER_OFFER", "LEASED", "SOLD", "ARCHIVED"],
  })
    .notNull()
    .default("ACTIVE"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const savedSpaces = sqliteTable("saved_spaces", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  spaceId: text("space_id")
    .notNull()
    .references(() => spaces.id),
  createdAt: text("created_at").notNull(),
});

export const deals = sqliteTable("deals", {
  id: text("id").primaryKey(),
  dealCode: text("deal_code").notNull().unique(),
  spaceId: text("space_id")
    .notNull()
    .references(() => spaces.id),
  buyerId: text("buyer_id")
    .notNull()
    .references(() => users.id),
  sellerId: text("seller_id")
    .notNull()
    .references(() => users.id),
  stage: text("stage", {
    enum: [
      "INQUIRY",
      "VIEWING_SCHEDULED",
      "NDA_SIGNED",
      "LOI_SUBMITTED",
      "COUNTERED",
      "ACCEPTED",
      "ESCROW_FUNDED",
      "CLOSED_WON",
      "CANCELLED",
    ],
  })
    .notNull()
    .default("INQUIRY"),
  requestedSqft: integer("requested_sqft").notNull(),
  selectedUnitLabel: text("selected_unit_label"),
  offeredPriceBdt: real("offered_price_bdt").notNull(),
  offeredAdvanceMonths: integer("offered_advance_months").notNull().default(6),
  proposedTermMonths: integer("proposed_term_months").notNull().default(36),
  rentFreeFitoutDays: integer("rent_free_fitout_days").notNull().default(30),
  viewingDate: text("viewing_date"),
  viewingType: text("viewing_type", { enum: ["IN_PERSON", "VIRTUAL_360"] }),
  ndaSignedAt: text("nda_signed_at"),
  ndaSignerName: text("nda_signer_name"),
  escrowAmountBdt: real("escrow_amount_bdt").notNull().default(0),
  platformFeeBdt: real("platform_fee_bdt").notNull().default(0),
  mandateType: text("mandate_type", {
    enum: ["OPEN", "MANAGED_BROKERAGE", "MANAGED_FLEX"],
  })
    .notNull()
    .default("OPEN"),
  brokerageFeeBdt: real("brokerage_fee_bdt").notNull().default(0),
  vatAmountBdt: real("vat_amount_bdt").notNull().default(0),
  commissionStatus: text("commission_status", {
    enum: ["PENDING", "INVOICED", "COLLECTED", "WAIVED"],
  })
    .notNull()
    .default("PENDING"),
  escrowStatus: text("escrow_status", {
    enum: ["NONE", "HELD", "RELEASED", "REFUNDED"],
  })
    .notNull()
    .default("NONE"),
  escrowReleasedAt: text("escrow_released_at"),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const dealMessages = sqliteTable("deal_messages", {
  id: text("id").primaryKey(),
  dealId: text("deal_id")
    .notNull()
    .references(() => deals.id),
  senderId: text("sender_id")
    .notNull()
    .references(() => users.id),
  senderRole: text("sender_role").notNull(),
  messageType: text("message_type", {
    enum: ["CHAT", "SYSTEM", "LOI", "COUNTER", "NDA", "ESCROW"],
  })
    .notNull()
    .default("CHAT"),
  body: text("body").notNull(),
  metadataJson: text("metadata_json"),
  createdAt: text("created_at").notNull(),
});

export const payments = sqliteTable("payments", {
  id: text("id").primaryKey(),
  referenceCode: text("reference_code").notNull().unique(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  spaceId: text("space_id").references(() => spaces.id),
  dealId: text("deal_id").references(() => deals.id),
  paymentType: text("payment_type", {
    enum: [
      "LISTING_BOOST",
      "VERIFICATION_AUDIT",
      "SUBSCRIPTION",
      "ESCROW_TOKEN",
      "FLEX_BOOKING",
      "LEAD_CREDIT_PACK",
      "DUE_DILIGENCE_REPORT",
      "BROKERAGE_COMMISSION",
    ],
  }).notNull(),
  method: text("method", {
    enum: ["BKASH", "NAGAD", "SSLCOMMERZ_CARD", "BANK_RTGS"],
  }).notNull(),
  amountBdt: real("amount_bdt").notNull(),
  platformFeeBdt: real("platform_fee_bdt").notNull().default(0),
  status: text("status", { enum: ["PENDING", "COMPLETED", "REFUNDED"] })
    .notNull()
    .default("COMPLETED"),
  payoutStatus: text("payout_status", {
    enum: ["NA", "HELD", "RELEASED", "REFUNDED"],
  })
    .notNull()
    .default("NA"),
  payoutAmountBdt: integer("payout_amount_bdt").notNull().default(0),
  payoutUpdatedAt: text("payout_updated_at"),
  payerPhoneOrAccount: text("payer_phone_or_account").notNull(),
  description: text("description").notNull(),
  createdAt: text("created_at").notNull(),
});

export const adminAuditLogs = sqliteTable("admin_audit_logs", {
  id: text("id").primaryKey(),
  adminId: text("admin_id")
    .notNull()
    .references(() => users.id),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  detailsJson: text("details_json"),
  createdAt: text("created_at").notNull(),
});

export const platformSettings = sqliteTable("platform_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const leadUnlocks = sqliteTable("lead_unlocks", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  spaceId: text("space_id")
    .notNull()
    .references(() => spaces.id, { onDelete: "cascade" }),
  creditsSpent: integer("credits_spent").notNull().default(1),
  createdAt: text("created_at").notNull(),
});

export const dueDiligenceOrders = sqliteTable("due_diligence_orders", {
  id: text("id").primaryKey(),
  spaceId: text("space_id")
    .notNull()
    .references(() => spaces.id, { onDelete: "cascade" }),
  buyerId: text("buyer_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  paymentId: text("payment_id").references(() => payments.id),
  status: text("status", {
    enum: ["ORDERED", "IN_REVIEW", "DELIVERED"],
  })
    .notNull()
    .default("ORDERED"),
  amountBdt: real("amount_bdt").notNull(),
  reportSummary: text("report_summary"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const partnerReferrals = sqliteTable("partner_referrals", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  spaceId: text("space_id").references(() => spaces.id),
  dealId: text("deal_id").references(() => deals.id),
  serviceType: text("service_type", {
    enum: [
      "INTERIOR_FITOUT",
      "FIRE_NOC_COMPLIANCE",
      "LEGAL_DEED_DRAFTING",
      "COMMERCIAL_MOVING",
    ],
  }).notNull(),
  estimatedBudgetBdt: real("estimated_budget_bdt").notNull(),
  referralFeePct: real("referral_fee_pct").notNull().default(4.0),
  estimatedCommissionBdt: real("estimated_commission_bdt").notNull(),
  status: text("status", {
    enum: ["NEW", "QUALIFIED", "CONTRACTED", "COMMISSION_PAID"],
  })
    .notNull()
    .default("NEW"),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type UserRecord = typeof users.$inferSelect;
export type PasswordResetTokenRecord = typeof passwordResetTokens.$inferSelect;
export type SpaceRecord = typeof spaces.$inferSelect;
export type SavedSpaceRecord = typeof savedSpaces.$inferSelect;
export type DealRecord = typeof deals.$inferSelect;
export type DealMessageRecord = typeof dealMessages.$inferSelect;
export type PaymentRecord = typeof payments.$inferSelect;
export type AdminAuditLogRecord = typeof adminAuditLogs.$inferSelect;
export type PlatformSettingRecord = typeof platformSettings.$inferSelect;
export type LeadUnlockRecord = typeof leadUnlocks.$inferSelect;
export type DueDiligenceOrderRecord = typeof dueDiligenceOrders.$inferSelect;
export type PartnerReferralRecord = typeof partnerReferrals.$inferSelect;
