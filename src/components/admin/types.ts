export interface AdminMetrics {
  totalUsers: number;
  pendingKycUsers: number;
  suspendedUsers: number;
  totalSpaces: number;
  verifiedSpaces: number;
  pendingAudits: number;
  rejectedSpaces: number;
  activeDeals: number;
  escrowFundedDeals: number;
  closedDeals: number;
  totalGrossBdt: number;
  totalRevenueBdt: number;
  platformRevenueBdt: number;
  totalEscrowHeldBdt: number;
  escrowHeldBdt: number;
  totalPayoutsReleasedBdt: number;
  brokeragePipelineBdt?: number;
  brokerageCollectedBdt?: number;
  pendingDueDiligence?: number;
  partnerReferralPipelineBdt?: number;
  leadUnlocksCount?: number;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "BUYER" | "SELLER" | "BROKER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  companyName: string | null;
  tradeLicenseNo: string | null;
  nidNumber: string | null;
  nidVerified: boolean;
  kycStatus: "UNSUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED";
  kycNotes: string | null;
  onboardingCompleted: boolean;
  subscriptionTier: "FREE" | "GROWTH_BROKER" | "DEVELOPER_PRO";
  avatarColor: string;
  createdAt: string;
}

export interface AdminSpaceRow {
  id: string;
  slug: string;
  title: string;
  zone: string;
  city: string;
  category: string;
  transactionType: string;
  buildingGrade: string;
  powerLoadKva: number;
  verificationStatus: "UNVERIFIED" | "PENDING_AUDIT" | "VERIFIED" | "REJECTED";
  verificationNotes: string | null;
  fireNocVerified: boolean;
  difeCompliant: boolean;
  boostTier: "STANDARD" | "FEATURED" | "SIGNATURE";
  status: "ACTIVE" | "UNDER_OFFER" | "LEASED" | "SOLD" | "ARCHIVED";
  createdAt: string;
}

export interface AdminDealRow {
  id: string;
  dealCode: string;
  spaceId: string;
  spaceTitle: string;
  spaceSlug: string;
  spaceZone: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  stage: string;
  requestedSqft: number;
  offeredPriceBdt: number;
  escrowAmountBdt: number;
  platformFeeBdt: number;
  escrowStatus: "NONE" | "HELD" | "RELEASED" | "REFUNDED";
  notes: string | null;
  updatedAt: string;
}

export interface AdminPaymentRow {
  id: string;
  referenceCode: string;
  userId: string;
  spaceId: string | null;
  dealId: string | null;
  paymentType: string;
  method: string;
  amountBdt: number;
  platformFeeBdt: number;
  status: "PENDING" | "COMPLETED" | "REFUNDED";
  payoutStatus: "NA" | "HELD" | "RELEASED" | "REFUNDED";
  payoutAmountBdt: number;
  payerPhoneOrAccount: string;
  description: string;
  createdAt: string;
}

export interface AdminPayoutRow {
  id: string;
  referenceCode: string;
  dealId: string | null;
  dealCode: string | null;
  spaceTitle: string | null;
  payerName: string;
  sellerName: string;
  paymentType: string;
  method: string;
  grossAmountBdt: number;
  platformFeeBdt: number;
  netPayoutBdt: number;
  status: string;
  payoutStatus: "NA" | "HELD" | "RELEASED" | "REFUNDED";
  payoutUpdatedAt: string;
  createdAt: string;
}

export interface AdminAuditLogRow {
  id: string;
  adminId: string;
  actorId: string;
  adminName: string;
  action: string;
  targetType: string;
  targetId: string;
  notes: string | null;
  detailsJson: string | null;
  createdAt: string;
}

export interface AdminDueDiligenceRow {
  id: string;
  spaceId: string;
  spaceTitle: string;
  spaceSlug: string;
  spaceZone: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  paymentId: string | null;
  status: "ORDERED" | "IN_REVIEW" | "DELIVERED";
  amountBdt: number;
  reportSummary: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPartnerReferralRow {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  spaceId: string | null;
  spaceTitle: string | null;
  dealId: string | null;
  dealCode: string | null;
  serviceType: string;
  estimatedBudgetBdt: number;
  referralFeePct: number;
  estimatedCommissionBdt: number;
  status: "NEW" | "QUALIFIED" | "CONTRACTED" | "COMMISSION_PAID";
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverviewData {
  metrics: AdminMetrics;
  users: AdminUserRow[];
  spaces: AdminSpaceRow[];
  deals: AdminDealRow[];
  payments: AdminPaymentRow[];
  payouts: AdminPayoutRow[];
  dueDiligenceOrders?: AdminDueDiligenceRow[];
  partnerReferrals?: AdminPartnerReferralRow[];
  auditLogs: AdminAuditLogRow[];
  settings: Record<string, string>;
}
