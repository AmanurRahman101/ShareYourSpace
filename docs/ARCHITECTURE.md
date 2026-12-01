# ShareYourSpace — Architectural Audit & Production-Readiness Note

## 1. System Stack & Layout
- **Runtime & UI**: Next.js 15.3.1 (App Router), React 19, TypeScript 5.8 (`strict: true`), Tailwind CSS v4.
- **Database**: Drizzle ORM (`drizzle-orm/libsql`) over `@libsql/client` supporting both bundled/local SQLite (`file:./data/shareyourspace.db` with `os.tmpdir()` copy fallback for read-only serverless filesystems) and remote libSQL (`DATABASE_URL` + `DATABASE_AUTH_TOKEN`).
- **Key Modules**:
  - `src/db/`: `schema.ts` (9 tables), `migrate.ts` (`ensureSchema()`), `index.ts` (lazy-guarded client proxy), `seed.ts`.
  - `src/modules/auth/`: `jwt.ts` (Edge-safe HS256 JWT primitives), `session.ts` (`PublicUser`, cookie lifecycle, DB `status`/`tokenVersion` validation), `guards.ts` (`requireUser`, `requireRole`, `requireAdmin`, `assertOwnership`, `parseBody`, `jsonError`).
  - `src/middleware.ts`: Edge Runtime route gate for `/admin`, `/dashboard`, `/deals/*`, `/profile`, and `/onboarding`.
  - `src/modules/settings/service.ts`: Authoritative reader & bounded validator for `platform_settings`.
  - `src/modules/deals/engine.ts`: Transactional deal room creation and party/stage state machine.
  - `src/modules/payments/gateway.ts`: Transactional payment processing with server-authoritative SKU & fee computation.

---

## 2. Security & RBAC Remediations
| Finding | Remediation Implemented |
|---|---|
| **1-click Admin demo backdoor** (`DEMO_EMAILS.ADMIN`, `loginDemo("ADMIN")`) | Removed `ADMIN` from `DEMO_EMAILS`, `DEMO_PERSONAS`, `CommandPalette`, and `/admin`; `POST /api/auth/login` explicitly rejects `demoRole: "ADMIN"` with `403`. |
| **Hardcoded production JWT secret fallback** | Extracted `getSessionSecret()` in `src/modules/auth/jwt.ts`. Lazily requires `process.env.AUTH_SECRET` when `NODE_ENV === "production"` (so `next build` succeeds without `.env`, while production runtime fails fast if unset). |
| **No session revocation or suspension enforcement** | Added `users.status` (`ACTIVE`/`SUSPENDED`) and `users.tokenVersion` (default `1`). Embedded `tokenVersion` in JWT claims; `getCurrentUser()` and `POST /api/auth/login` reject suspended accounts and stale tokens. `toPublicUser()` strips both `passwordHash` and `tokenVersion`. |
| **Unprotected UI routes** | Added Edge `src/middleware.ts` verifying `sys_session` via `verifySessionJwt()` and redirecting unauthenticated or non-admin `/admin` traffic to `/auth?next=...`. |
| **Inconsistent `401` vs `403` and unvalidated mutations** | Added `guards.ts`; `/api/saved`, `/api/deals`, `/api/payments`, and `/api/admin/overview` return `401` when unauthenticated and `403` on role/ownership violations. Added Zod validation on all mutation payloads. |
| **Public data leaks** (`ARCHIVED` spaces & owner `email`) | `GET /api/spaces?includeAll=true` restricts `ARCHIVED` records to `ADMIN` or `ownerId`; `GET /api/spaces/[id]` omits `owner.email` and hides `ARCHIVED` listings from unauthorized callers; `PATCH /api/spaces/[id]` returns `403` if non-admins pass verification/boost fields. |

---

## 3. Dual-Database & Idempotent Schema Strategy
- **Dual-DB Resolution (`src/db/index.ts`)**: Uses `DATABASE_URL` (+ `DATABASE_AUTH_TOKEN`) when provided; otherwise probes `./data` for writability and falls back to copying `data/shareyourspace.db` into `os.tmpdir()` on read-only hosts.
- **Idempotent Migration (`src/db/migrate.ts`)**: `ensureSchema(client)` creates all 9 tables (`CREATE TABLE IF NOT EXISTS`) and indexes (`password_reset_tokens(user_id)`, `admin_audit_logs(created_at)`), inspects `PRAGMA table_info(...)` on `users`, `spaces`, `deals`, and `payments`, executes `ALTER TABLE ... ADD COLUMN ...` for any missing columns without wiping data, and backfills legacy `escrow_status`, `payout_status`, and `kyc_status` rows.
- **One-Time Guarded Proxy**: `src/db/index.ts` caches a single `schemaReadyPromise` per client instance and wraps `rawClient` in a `Proxy` that awaits `ensureDbReady()` before `execute`, `batch`, `migrate`, `transaction`, `executeMultiple`, and `sync`. `src/db/seed.ts` uses `ensureDbReady()` and backfills seeded demo accounts non-destructively.

---

## 4. Deal State Machine & Payment Gateway Integrity
- **Deal State Machine (`src/modules/deals/engine.ts`)**:
  - Executes `createOrOpenDeal` and `transitionDeal` inside `db.transaction` using `tx` exclusively.
  - Enforces counterparty identities (`isBuyer = actor.id === deal.buyerId`, `isSeller = actor.id === deal.sellerId`, `isAdmin = actor.role === "ADMIN"` — avoiding role collisions when `BROKER` accounts act as either seller or buyer).
  - Locks terminal stages (`CANCELLED`, `CLOSED_WON`) and validates per-action source stages (`LOI_SUBMITTED` accepted by seller/admin, `COUNTERED` accepted by buyer/admin, `CLOSE_DEAL` restricted to seller/admin from `ACCEPTED`/`ESCROW_FUNDED`, `CANCEL_DEAL` on `ESCROW_FUNDED` restricted to `ADMIN`).
- **Transactional Payments (`src/modules/payments/gateway.ts`)**:
  - Executes inside `db.transaction`, reading dynamic rates from `getPublicSettings(tx)`.
  - Verifies resource ownership (`LISTING_BOOST`, `VERIFICATION_AUDIT`) and buyer party + `ACCEPTED` stage (`ESCROW_TOKEN`, `FLEX_BOOKING`), ignoring client-tampered amounts and computing authoritative prices, platform fees (`escrow_fee_pct`, `flex_booking_fee_pct`), `payoutStatus`, `payoutAmountBdt`, and `deals.escrowStatus` server-side.
- **Admin Audit Trail (`src/app/api/admin/overview/route.ts`)**:
  - Enforces `requireAdmin()`, prevents admin self-demotion/self-suspension (`403`), validates settings via `upsertPlatformSettings()`, increments `tokenVersion` on role/status changes, and appends immutable records to `admin_audit_logs`.

---

## 5. Production Deployment & Verification Checklist
1. Set `AUTH_SECRET` (high-entropy 32+ byte secret) in production environment variables before starting the server.
2. Optionally set `DATABASE_URL` and `DATABASE_AUTH_TOKEN` for remote libSQL/Turso; otherwise ensure writable `./data` or ephemeral `os.tmpdir()`.
3. Run `npm run typecheck` (`tsc --noEmit`) and `npm run build` (`tsx src/db/seed.ts && next build`).
4. Rotate or disable seeded demo accounts before public launch if deploying with live customer data.
