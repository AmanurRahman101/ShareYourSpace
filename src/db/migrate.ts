import type { Client } from "@libsql/client";

async function ensureColumns(
  targetClient: Client,
  table: "users" | "spaces" | "deals" | "payments",
  columns: Array<{ name: string; ddl: string }>
): Promise<void> {
  const info = await targetClient.execute(`PRAGMA table_info(${table})`);
  const existing = new Set(info.rows.map((row) => String(row.name)));

  for (const col of columns) {
    if (!existing.has(col.name)) {
      await targetClient.execute(`ALTER TABLE ${table} ADD COLUMN ${col.ddl}`);
    }
  }
}

export async function ensureSchema(targetClient: Client): Promise<void> {
  await targetClient.executeMultiple(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'BUYER',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      company_name TEXT,
      trade_license_no TEXT,
      nid_number TEXT,
      nid_verified INTEGER NOT NULL DEFAULT 0,
      kyc_status TEXT NOT NULL DEFAULT 'UNSUBMITTED',
      kyc_notes TEXT,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      token_version INTEGER NOT NULL DEFAULT 1,
      subscription_tier TEXT NOT NULL DEFAULT 'FREE',
      lead_credits INTEGER NOT NULL DEFAULT 0,
      avatar_color TEXT NOT NULL DEFAULT '#059669',
      bio TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS spaces (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      owner_id TEXT NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      title_bn TEXT NOT NULL,
      summary TEXT NOT NULL,
      description TEXT NOT NULL,
      transaction_type TEXT NOT NULL,
      category TEXT NOT NULL,
      country_code TEXT NOT NULL DEFAULT 'BD',
      city TEXT NOT NULL,
      zone TEXT NOT NULL,
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      nearest_mrt_station TEXT,
      mrt_distance_meters INTEGER,
      total_area_sqft INTEGER NOT NULL,
      available_area_sqft INTEGER NOT NULL,
      min_divisible_sqft INTEGER,
      floor_number TEXT NOT NULL,
      total_floors INTEGER NOT NULL DEFAULT 1,
      building_grade TEXT NOT NULL DEFAULT 'A',
      power_load_kva INTEGER NOT NULL DEFAULT 250,
      generator_backup_pct INTEGER NOT NULL DEFAULT 100,
      parking_slots INTEGER NOT NULL DEFAULT 0,
      approach_road_width_ft INTEGER NOT NULL DEFAULT 60,
      ceiling_height_ft REAL NOT NULL DEFAULT 11.5,
      lifts_count INTEGER NOT NULL DEFAULT 2,
      amenities_json TEXT NOT NULL DEFAULT '[]',
      floor_units_json TEXT NOT NULL DEFAULT '[]',
      hero_image TEXT NOT NULL,
      gallery_json TEXT NOT NULL DEFAULT '[]',
      price_amount_bdt REAL NOT NULL,
      price_unit TEXT NOT NULL,
      advance_months INTEGER NOT NULL DEFAULT 6,
      salami_amount_bdt REAL NOT NULL DEFAULT 0,
      service_charge_per_sqft_bdt REAL NOT NULL DEFAULT 18,
      annual_escalation_pct REAL NOT NULL DEFAULT 5,
      min_lease_months INTEGER NOT NULL DEFAULT 24,
      negotiable INTEGER NOT NULL DEFAULT 1,
      estimated_cap_rate_pct REAL NOT NULL DEFAULT 7.2,
      zoning_authority TEXT NOT NULL DEFAULT 'RAJUK',
      fire_noc_verified INTEGER NOT NULL DEFAULT 0,
      dife_compliant INTEGER NOT NULL DEFAULT 0,
      leed_certified TEXT,
      trade_license_eligible INTEGER NOT NULL DEFAULT 1,
      verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
      verification_notes TEXT,
      verified_by TEXT REFERENCES users(id),
      verified_at TEXT,
      boost_tier TEXT NOT NULL DEFAULT 'STANDARD',
      mandate_type TEXT NOT NULL DEFAULT 'OPEN',
      boost_expires_at TEXT,
      nda_required_for_docs INTEGER NOT NULL DEFAULT 1,
      documents_json TEXT NOT NULL DEFAULT '[]',
      views_count INTEGER NOT NULL DEFAULT 0,
      inquiries_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_spaces (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      space_id TEXT NOT NULL REFERENCES spaces(id),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      deal_code TEXT NOT NULL UNIQUE,
      space_id TEXT NOT NULL REFERENCES spaces(id),
      buyer_id TEXT NOT NULL REFERENCES users(id),
      seller_id TEXT NOT NULL REFERENCES users(id),
      stage TEXT NOT NULL DEFAULT 'INQUIRY',
      requested_sqft INTEGER NOT NULL,
      selected_unit_label TEXT,
      offered_price_bdt REAL NOT NULL,
      offered_advance_months INTEGER NOT NULL DEFAULT 6,
      proposed_term_months INTEGER NOT NULL DEFAULT 36,
      rent_free_fitout_days INTEGER NOT NULL DEFAULT 30,
      viewing_date TEXT,
      viewing_type TEXT,
      nda_signed_at TEXT,
      nda_signer_name TEXT,
      escrow_amount_bdt REAL NOT NULL DEFAULT 0,
      platform_fee_bdt REAL NOT NULL DEFAULT 0,
      mandate_type TEXT NOT NULL DEFAULT 'OPEN',
      brokerage_fee_bdt REAL NOT NULL DEFAULT 0,
      vat_amount_bdt REAL NOT NULL DEFAULT 0,
      commission_status TEXT NOT NULL DEFAULT 'PENDING',
      escrow_status TEXT NOT NULL DEFAULT 'NONE',
      escrow_released_at TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deal_messages (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL REFERENCES deals(id),
      sender_id TEXT NOT NULL REFERENCES users(id),
      sender_role TEXT NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'CHAT',
      body TEXT NOT NULL,
      metadata_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      reference_code TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id),
      space_id TEXT REFERENCES spaces(id),
      deal_id TEXT REFERENCES deals(id),
      payment_type TEXT NOT NULL,
      method TEXT NOT NULL,
      amount_bdt REAL NOT NULL,
      platform_fee_bdt REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'COMPLETED',
      payout_status TEXT NOT NULL DEFAULT 'NA',
      payout_amount_bdt INTEGER NOT NULL DEFAULT 0,
      payout_updated_at TEXT,
      payer_phone_or_account TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL REFERENCES users(id),
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lead_unlocks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
      credits_spent INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, space_id)
    );

    CREATE TABLE IF NOT EXISTS due_diligence_orders (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
      buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      payment_id TEXT REFERENCES payments(id),
      status TEXT NOT NULL DEFAULT 'ORDERED',
      amount_bdt REAL NOT NULL,
      report_summary TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS partner_referrals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      space_id TEXT REFERENCES spaces(id),
      deal_id TEXT REFERENCES deals(id),
      service_type TEXT NOT NULL,
      estimated_budget_bdt REAL NOT NULL,
      referral_fee_pct REAL NOT NULL DEFAULT 4.0,
      estimated_commission_bdt REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'NEW',
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id
      ON password_reset_tokens(user_id);

    CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
      ON admin_audit_logs(created_at);

    CREATE INDEX IF NOT EXISTS idx_lead_unlocks_user_space
      ON lead_unlocks(user_id, space_id);

    CREATE INDEX IF NOT EXISTS idx_due_diligence_orders_space
      ON due_diligence_orders(space_id);

    CREATE INDEX IF NOT EXISTS idx_partner_referrals_status
      ON partner_referrals(status);
  `);

  await ensureColumns(targetClient, "users", [
    { name: "status", ddl: "status TEXT NOT NULL DEFAULT 'ACTIVE'" },
    { name: "kyc_status", ddl: "kyc_status TEXT NOT NULL DEFAULT 'UNSUBMITTED'" },
    { name: "kyc_notes", ddl: "kyc_notes TEXT" },
    { name: "nid_number", ddl: "nid_number TEXT" },
    { name: "onboarding_completed", ddl: "onboarding_completed INTEGER NOT NULL DEFAULT 0" },
    { name: "token_version", ddl: "token_version INTEGER NOT NULL DEFAULT 1" },
    { name: "lead_credits", ddl: "lead_credits INTEGER NOT NULL DEFAULT 0" },
    { name: "updated_at", ddl: "updated_at TEXT" },
    { name: "last_login_at", ddl: "last_login_at TEXT" },
  ]);

  await ensureColumns(targetClient, "spaces", [
    { name: "verified_by", ddl: "verified_by TEXT REFERENCES users(id)" },
    { name: "verified_at", ddl: "verified_at TEXT" },
    { name: "mandate_type", ddl: "mandate_type TEXT NOT NULL DEFAULT 'OPEN'" },
  ]);

  await ensureColumns(targetClient, "deals", [
    { name: "escrow_status", ddl: "escrow_status TEXT NOT NULL DEFAULT 'NONE'" },
    { name: "escrow_released_at", ddl: "escrow_released_at TEXT" },
    { name: "mandate_type", ddl: "mandate_type TEXT NOT NULL DEFAULT 'OPEN'" },
    { name: "brokerage_fee_bdt", ddl: "brokerage_fee_bdt REAL NOT NULL DEFAULT 0" },
    { name: "vat_amount_bdt", ddl: "vat_amount_bdt REAL NOT NULL DEFAULT 0" },
    { name: "commission_status", ddl: "commission_status TEXT NOT NULL DEFAULT 'PENDING'" },
  ]);

  await ensureColumns(targetClient, "payments", [
    { name: "payout_status", ddl: "payout_status TEXT NOT NULL DEFAULT 'NA'" },
    { name: "payout_amount_bdt", ddl: "payout_amount_bdt INTEGER NOT NULL DEFAULT 0" },
    { name: "payout_updated_at", ddl: "payout_updated_at TEXT" },
  ]);

  await targetClient.executeMultiple(`
    UPDATE deals
    SET escrow_status = 'HELD'
    WHERE stage = 'ESCROW_FUNDED' AND escrow_status = 'NONE';

    UPDATE payments
    SET payout_status = 'HELD',
        payout_amount_bdt = CAST(ROUND(MAX(0, amount_bdt - platform_fee_bdt)) AS INTEGER)
    WHERE payment_type IN ('ESCROW_TOKEN', 'FLEX_BOOKING') AND payout_status = 'NA';

    UPDATE users
    SET kyc_status = 'VERIFIED'
    WHERE nid_verified = 1 AND kyc_status = 'UNSUBMITTED';
  `);
}
