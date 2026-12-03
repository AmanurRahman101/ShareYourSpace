"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle,
  FileLock,
  FilePdf,
  Handshake,
  PaperPlaneRight,
  PaintBrushBroad,
  Vault,
  SealCheck,
  Receipt,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import {
  formatArea,
  formatMoney,
  formatPaymentMethod,
  formatStatusLabel,
} from "@/modules/i18n/format";
import {
  computeDealBrokerageEconomics,
  PARTNER_SERVICE_CATALOG,
  type PartnerServiceType,
} from "@/modules/monetization/bd-model";
import { cn, formatShortDate } from "@/lib/utils";

const PIPELINE = [
  { key: "INQUIRY", label: "Inquiry" },
  { key: "VIEWING_SCHEDULED", label: "Viewing" },
  { key: "NDA_SIGNED", label: "NDA Vault" },
  { key: "LOI_SUBMITTED", label: "LOI / Counter" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "ESCROW_FUNDED", label: "Escrow" },
  { key: "CLOSED_WON", label: "Closed" },
];

interface DealRoomData {
  deal: {
    id: string;
    dealCode: string;
    spaceId: string;
    buyerId: string;
    sellerId: string;
    stage: string;
    requestedSqft: number;
    selectedUnitLabel: string | null;
    offeredPriceBdt: number;
    offeredAdvanceMonths: number;
    proposedTermMonths: number;
    rentFreeFitoutDays: number;
    viewingDate: string | null;
    viewingType: string | null;
    ndaSignedAt: string | null;
    ndaSignerName: string | null;
    escrowAmountBdt: number;
    platformFeeBdt: number;
    mandateType?: string;
    brokerageFeeBdt?: number;
    vatAmountBdt?: number;
    commissionStatus?: string;
  };
  space: {
    id: string;
    slug: string;
    title: string;
    zone: string;
    city: string;
    heroImage: string;
    transactionType: string;
    priceUnit: string;
    status: string;
    ndaRequiredForDocs: boolean;
    documents: { name: string; size: string; type: string }[];
  } | null;
  buyer: { id: string; name: string; companyName: string | null; phone: string } | null;
  seller: { id: string; name: string; companyName: string | null; phone: string } | null;
  messages: {
    id: string;
    senderId: string;
    senderRole: string;
    messageType: string;
    body: string;
    createdAt: string;
  }[];
  payments: {
    id: string;
    referenceCode: string;
    method: string;
    amountBdt: number;
    status: string;
    createdAt: string;
  }[];
}

export default function DealRoomPage() {
  const params = useParams();
  const dealId = String(params.id || "");
  const { user, authLoading, currency, locale, areaUnit, openCheckout, platformSettings } = useApp();

  const [data, setData] = useState<DealRoomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [chatText, setChatText] = useState("");
  const [loiPrice, setLoiPrice] = useState(0);
  const [loiAdvance, setLoiAdvance] = useState(6);
  const [loiTerm, setLoiTerm] = useState(36);
  const [loiFitout, setLoiFitout] = useState(30);
  const [referralService, setReferralService] = useState<PartnerServiceType>("INTERIOR_FITOUT");
  const [referralNote, setReferralNote] = useState("");
  const [referralBusy, setReferralBusy] = useState(false);
  const [referralSubmitted, setReferralSubmitted] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ name: string; size: string; type: string } | null>(
    null
  );
  const usdRate = platformSettings.usd_exchange_rate;

  const loadDeal = useCallback(async () => {
    try {
      const res = await fetch(`/api/deals/${dealId}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Unable to open deal room.");
        return;
      }
      setData(json);
      setLoiPrice(json.deal.offeredPriceBdt);
      setLoiAdvance(json.deal.offeredAdvanceMonths);
      setLoiTerm(json.deal.proposedTermMonths);
      setLoiFitout(json.deal.rentFreeFitoutDays);
      setError(null);
    } catch {
      setError("Network error while opening Deal Room.");
    } finally {
      setLoading(false);
    }
  }, [dealId]);

  useEffect(() => {
    if (!authLoading && !user) {
      const target = `${window.location.pathname}${window.location.search}`;
      window.location.replace(`/auth?next=${encodeURIComponent(target)}`);
    }
  }, [authLoading, user]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    loadDeal();
  }, [authLoading, user, loadDeal]);

  async function runAction(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/deals/${dealId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Action could not be completed.");
        return;
      }
      toast.success(okMsg);
      await loadDeal();
    } catch {
      toast.error("Network error while executing deal action.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-[var(--fg-muted)]">
        Opening encrypted Deal Room...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[var(--fg)]">{error || "Deal Room unavailable"}</h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          Sign in as either the Buyer, Landlord, or Super Admin associated with this deal to access the room.
        </p>
        <Link
          href="/auth"
          className="pressable mt-6 inline-flex rounded-xl bg-[var(--emerald)] px-5 py-2.5 text-sm font-semibold text-[var(--emerald-fg)]"
        >
          Go to Sign In / Demo Switcher
        </Link>
      </div>
    );
  }

  const { deal, space, buyer, seller, messages, payments } = data;
  const isBuyer = user?.id === deal.buyerId;
  const isSellerOrAdmin = user?.id === deal.sellerId || user?.role === "ADMIN";
  const stageIdx = PIPELINE.findIndex(
    (s) => s.key === (deal.stage === "COUNTERED" ? "LOI_SUBMITTED" : deal.stage)
  );
  const ndaUnlocked = Boolean(deal.ndaSignedAt) || !space?.ndaRequiredForDocs;

  // Compute suggested escrow holding token (e.g. 100k BDT or 1 month flex booking)
  const escrowTokenBdt =
    space?.transactionType === "SHARE"
      ? Math.max(50000, deal.offeredPriceBdt)
      : 150000;

  const brokerageEcon = computeDealBrokerageEconomics({
    transactionType: space?.transactionType || "LEASE",
    priceUnit: space?.priceUnit || "PER_SQFT_MO",
    offeredPriceBdt: deal.offeredPriceBdt,
    requestedSqft: deal.requestedSqft,
    mandateType: deal.mandateType || "OPEN",
    brokerageLeaseMonths: platformSettings.brokerage_lease_months,
    brokerageSaleFeePct: platformSettings.brokerage_sale_fee_pct,
    managedFlexSharePct: platformSettings.managed_flex_share_pct,
    partnerReferralFeePct: platformSettings.partner_referral_fee_pct,
  });

  async function submitPartnerReferral(e: React.FormEvent) {
    e.preventDefault();
    setReferralBusy(true);
    try {
      const selectedMeta =
        PARTNER_SERVICE_CATALOG.find((s) => s.id === referralService) ??
        PARTNER_SERVICE_CATALOG[0];
      const estimatedBudgetBdt =
        referralService === "INTERIOR_FITOUT"
          ? brokerageEcon.estimatedFitoutBudgetBdt
          : selectedMeta.defaultBudgetBdt;
      const res = await fetch("/api/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dealId: deal.id,
          spaceId: deal.spaceId,
          serviceType: referralService,
          estimatedBudgetBdt,
          notes:
            referralNote.trim() ||
            `Requested ${selectedMeta.title} quote for ${deal.requestedSqft.toLocaleString()} sqft (${deal.dealCode}).`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Unable to submit partner request.");
        return;
      }
      setReferralSubmitted(true);
      setReferralNote("");
      toast.success("Vetted Dhaka partner match requested. Desk will share 3 quotes within 24h.");
    } catch {
      toast.error("Network error while submitting partner request.");
    } finally {
      setReferralBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] pb-16 pt-8">
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              <ArrowLeft size={14} />
              Back to Deal Rooms
            </Link>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-normal tracking-[-0.03em] text-[var(--fg)] sm:text-3xl">
                Deal Room <span className="tabular font-medium text-[var(--emerald)]">{deal.dealCode}</span>
              </h1>
              <span className="rounded-full bg-[var(--emerald-soft)] px-3 py-1 text-xs font-medium text-[var(--emerald)]">
                {formatStatusLabel(deal.stage)}
              </span>
            </div>
          </div>

          {space && (
            <Link
              href={`/spaces/${space.slug}`}
              className="btn-pill-secondary px-5 py-2 text-xs"
            >
              View Property Dossier
            </Link>
          )}
        </div>

        {/* Visual Deal Lifecycle Stepper */}
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-7">
          {PIPELINE.map((st, idx) => {
            const done = idx < stageIdx || deal.stage === "CLOSED_WON";
            const active = idx === stageIdx && deal.stage !== "CLOSED_WON";
            return (
              <div
                key={st.key}
                className={cn(
                  "rounded-full border px-3 py-2 text-center text-xs font-medium",
                  active
                    ? "border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-fg)]"
                    : done
                    ? "border-[var(--emerald)]/35 bg-[var(--emerald-soft)] text-[var(--emerald)]"
                    : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--fg-muted)]"
                )}
              >
                {st.label}
              </div>
            );
          })}
        </div>

        <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Left 7 Cols: Live Negotiation Timeline & Chat */}
          <div className="flex flex-col rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
              <div>
                <div className="text-sm font-bold text-[var(--fg)]">
                  {space?.title.replace(/\s*—\s*/g, ", ")}
                </div>
                <div className="tabular mt-0.5 text-xs text-[var(--fg-muted)]">
                  {deal.selectedUnitLabel?.replace(/\s*—\s*/g, ": ")} &bull; {formatArea(deal.requestedSqft, areaUnit, locale)} &bull; Buyer: {buyer?.name} &bull; Seller: {seller?.name}
                </div>
              </div>
            </div>

            {/* Messages Stream */}
            <div className="flex-1 space-y-3 overflow-y-auto p-6 max-h-[520px]">
              {messages.map((m) => {
                const isMine = m.senderId === user?.id;
                const isEvent = m.messageType !== "CHAT";
                return (
                  <div
                    key={m.id}
                    className={cn(
                      "rounded-2xl p-4 text-sm",
                      isEvent
                        ? "border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] text-[var(--fg)]"
                        : isMine
                        ? "ml-auto max-w-[85%] bg-[var(--cta)] text-[var(--cta-fg)]"
                        : "mr-auto max-w-[85%] border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg)]"
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between gap-3 text-xs opacity-85">
                      <span className="font-bold">
                        {isEvent ? formatStatusLabel(m.messageType) : formatStatusLabel(m.senderRole)}
                      </span>
                      <span className="tabular">{formatShortDate(m.createdAt)}</span>
                    </div>
                    <p className="leading-relaxed">{m.body}</p>
                  </div>
                );
              })}
            </div>

            {/* Send Chat Box */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatText.trim()) return;
                runAction({ action: "SEND_MESSAGE", message: chatText }, "Message sent.");
                setChatText("");
              }}
              className="flex items-center gap-2 border-t border-[var(--border)] p-4"
            >
              <input
                type="text"
                aria-label="Message to counterparty"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Write a message to counterparty..."
                className="field-input min-w-0 flex-1"
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-pill-primary flex h-11 shrink-0 items-center gap-1.5 px-5 text-sm"
              >
                <PaperPlaneRight size={17} weight="bold" />
                Send
              </button>
            </form>
          </div>

          {/* Right 5 Cols: NDA Vault, Structured LOI & Escrow Controls */}
          <div className="space-y-5 lg:col-span-5">
            {/* 1. Digital NDA & Legal Vault */}
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-6">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-medium text-[var(--fg)]">
                  <FileLock size={19} className="text-[var(--champagne)]" />
                  RAJUK &amp; Legal Document Vault
                </h2>
                {ndaUnlocked && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--emerald)]">
                    <SealCheck size={15} weight="fill" /> Unlocked
                  </span>
                )}
              </div>

              {!ndaUnlocked ? (
                <div className="mt-4 space-y-3">
                  <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                    Sign our standardized Bangladesh Mutual Confidentiality Agreement to inspect Khatian mutation chains, RAJUK occupancy certificates, and CAD drawings.
                  </p>
                  <details className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--fg-muted)]">
                    <summary className="cursor-pointer font-medium text-[var(--fg)]">
                      Preview Mutual Confidentiality Summary
                    </summary>
                    <p className="mt-2 leading-relaxed">
                      Under Bangladesh Contract Act 1872, executing this digital NDA binds {buyer?.name || "Buyer"} and {seller?.name || "Landlord"} to hold Khatian mutation schedules, RAJUK plan approvals, and fire safety drawings confidential solely for evaluating {space?.title || deal.dealCode}.
                    </p>
                  </details>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction({ action: "SIGN_NDA" }, "Digital NDA executed. Document Vault unlocked.")}
                    className="btn-pill-primary w-full py-2.5 text-sm"
                  >
                    Sign 1-Click Digital NDA
                  </button>
                </div>
              ) : (
                <div className="mt-4 space-y-2">
                  {space?.documents.map((doc) => (
                    <button
                      key={doc.name}
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="pressable flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-left text-xs hover:border-[var(--border-strong)]"
                    >
                      <span className="flex items-center gap-2 font-medium text-[var(--fg)]">
                        <FilePdf size={16} className="text-[var(--emerald)]" />
                        {doc.name}
                      </span>
                      <span className="tabular font-semibold text-[var(--emerald)]">Inspect {doc.type}</span>
                    </button>
                  ))}
                  {previewDoc && (
                    <div className="rounded-xl border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] p-3 text-xs text-[var(--fg)]">
                      <div className="flex items-center justify-between gap-2 font-semibold">
                        <span>{previewDoc.name}</span>
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(null)}
                          className="text-[var(--fg-muted)] hover:text-[var(--fg)]"
                        >
                          Close
                        </button>
                      </div>
                      <p className="mt-1 text-[var(--fg-muted)]">
                        Verified SHA-sealed {previewDoc.type} ({previewDoc.size}) cleared for NDA signer {deal.ndaSignerName || user?.name}. Print this Deal Room (Ctrl+P) to archive compliance dossier logs.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. Structured Digital LOI & Counter-Offer Terms */}
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-6">
              <h2 className="flex items-center gap-2 text-base font-medium text-[var(--fg)]">
                <Handshake size={19} className="text-[var(--emerald)]" />
                Digital Letter of Intent (LOI) Terms
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="loi-price" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                    Proposed {space?.priceUnit === "PER_SQFT_MO" ? "Rate (BDT/sqft)" : space?.priceUnit === "PER_DESK_MO" ? "Rate (BDT/desk)" : "Price (BDT)"}
                  </label>
                  <input
                    id="loi-price"
                    type="number"
                    min={1}
                    value={loiPrice}
                    onChange={(e) => setLoiPrice(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>
                <div>
                  <label htmlFor="loi-advance" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                    Advance (Months)
                  </label>
                  <input
                    id="loi-advance"
                    type="number"
                    min={0}
                    max={36}
                    value={loiAdvance}
                    onChange={(e) => setLoiAdvance(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>
                <div>
                  <label htmlFor="loi-term" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                    Lease Term (Months)
                  </label>
                  <input
                    id="loi-term"
                    type="number"
                    min={1}
                    max={240}
                    value={loiTerm}
                    onChange={(e) => setLoiTerm(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>
                <div>
                  <label htmlFor="loi-fitout" className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">
                    Rent-Free Fit-Out (Days)
                  </label>
                  <input
                    id="loi-fitout"
                    type="number"
                    min={0}
                    max={180}
                    value={loiFitout}
                    onChange={(e) => setLoiFitout(Number(e.target.value))}
                    className="field-input tabular"
                  />
                </div>
              </div>

              {deal.stage !== "CLOSED_WON" && deal.stage !== "CANCELLED" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {isBuyer && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          {
                            action: "SUBMIT_LOI",
                            offeredPriceBdt: loiPrice,
                            offeredAdvanceMonths: loiAdvance,
                            proposedTermMonths: loiTerm,
                            rentFreeFitoutDays: loiFitout,
                          },
                          "Formal Digital LOI submitted to landlord."
                        )
                      }
                      className="btn-pill-primary flex-1 py-2.5 text-xs"
                    >
                      Submit / Update LOI
                    </button>
                  )}

                  {isSellerOrAdmin && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            {
                              action: "COUNTER_OFFER",
                              offeredPriceBdt: loiPrice,
                              offeredAdvanceMonths: loiAdvance,
                              rentFreeFitoutDays: loiFitout,
                            },
                            "Counter-offer sent to buyer."
                          )
                        }
                        className="btn-pill-secondary flex-1 py-2.5 text-xs"
                      >
                        Send Counter-Offer
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction({ action: "ACCEPT_OFFER" }, "Commercial terms accepted! Ready for Escrow.")
                        }
                        className="btn-pill-primary flex-1 py-2.5 text-xs"
                      >
                        Accept Terms
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* 3. Escrow Settlement & Deal Closing */}
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-6">
              <h2 className="flex items-center gap-2 text-base font-medium text-[var(--fg)]">
                <Vault size={19} className="text-[var(--emerald)]" />
                Escrow Token &amp; Final Closing
              </h2>

              {deal.stage === "CLOSED_WON" ? (
                <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[var(--emerald)]/40 bg-[var(--emerald-soft)] p-4">
                  <CheckCircle size={28} weight="fill" className="shrink-0 text-[var(--emerald)]" />
                  <div>
                    <div className="text-sm font-medium text-[var(--fg)]">Deal Successfully Closed</div>
                    <div className="text-xs text-[var(--fg-muted)]">
                      Space inventory updated automatically ({formatStatusLabel(space?.status)}).
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                    Lock exclusivity with a refundable {formatMoney(escrowTokenBdt, currency, locale, false, usdRate)} holding deposit via bKash, Nagad, SSLCommerz, or Bank RTGS.
                  </p>

                  {deal.stage !== "ESCROW_FUNDED" && (
                    <button
                      type="button"
                      onClick={() =>
                        openCheckout({
                          title: `Fund Refundable Escrow Token (${deal.dealCode})`,
                          description: `Locks commercial space exclusivity while final deed / license executes.`,
                          amountBdt: escrowTokenBdt,
                          paymentType:
                            space?.transactionType === "SHARE" ? "FLEX_BOOKING" : "ESCROW_TOKEN",
                          spaceId: deal.spaceId,
                          dealId: deal.id,
                          onSuccess: () => loadDeal(),
                        })
                      }
                      className="btn-pill-primary flex w-full items-center justify-center gap-2 py-3 text-sm"
                    >
                      <Vault size={17} weight="bold" />
                      Fund Escrow Token ({formatMoney(escrowTokenBdt, currency, locale, true, usdRate)})
                    </button>
                  )}

                  {(deal.stage === "ESCROW_FUNDED" || deal.stage === "ACCEPTED") && isSellerOrAdmin && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          { action: "CLOSE_DEAL" },
                          "Deal marked CLOSED WON and inventory updated."
                        )
                      }
                      className="btn-pill-secondary flex w-full items-center justify-center gap-2 border-[var(--emerald)] bg-[var(--emerald-soft)] py-3 text-sm font-medium text-[var(--emerald)]"
                    >
                      <CheckCircle size={17} weight="bold" />
                      Execute Handover &amp; Close Deal
                    </button>
                  )}
                </div>
              )}

              {payments.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-4">
                  <div className="text-xs font-semibold text-[var(--fg-muted)]">Escrow &amp; Settlement Receipts</div>
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                    >
                      <span className="tabular flex items-center gap-1.5 font-semibold text-[var(--fg)]">
                        <Receipt size={14} className="text-[var(--emerald)]" />
                        {p.referenceCode} ({formatPaymentMethod(p.method)})
                      </span>
                      <span className="tabular font-bold text-[var(--emerald)]">
                        {formatMoney(p.amountBdt, currency, locale, false, usdRate)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Bangladesh Corporate Brokerage Settlement & Mushak-6.3 VAT */}
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-medium text-[var(--fg)]">
                  <Receipt size={19} className="text-[var(--emerald)]" />
                  Brokerage &amp; Mushak-6.3 VAT
                </h2>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    deal.commissionStatus === "COLLECTED"
                      ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                      : "bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
                  )}
                >
                  {formatStatusLabel(deal.commissionStatus || "PENDING")}
                </span>
              </div>

              <p className="mt-1.5 text-xs text-[var(--fg-muted)]">
                {brokerageEcon.feeBasisLabel}
              </p>

              <div className="mt-3.5 space-y-1.5 rounded-2xl bg-[var(--bg-elevated)] p-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--fg-muted)]">Mandate Fee</span>
                  <span className="tabular font-semibold text-[var(--fg)]">
                    {formatMoney(brokerageEcon.brokerageFeeBdt, currency, locale, false, usdRate)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--fg-muted)]">Bangladesh VAT (15%)</span>
                  <span className="tabular font-medium text-[var(--fg-muted)]">
                    {formatMoney(brokerageEcon.vatAmountBdt, currency, locale, false, usdRate)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[var(--border)] pt-1.5">
                  <span className="font-semibold text-[var(--fg)]">Total Corporate Invoice</span>
                  <span className="tabular font-bold text-[var(--emerald)]">
                    {formatMoney(brokerageEcon.totalPayableWithVatBdt, currency, locale, false, usdRate)}
                  </span>
                </div>
              </div>

              {["ACCEPTED", "ESCROW_FUNDED", "CLOSED_WON"].includes(deal.stage) &&
                deal.commissionStatus !== "COLLECTED" && (
                  <button
                    type="button"
                    onClick={() =>
                      openCheckout({
                        title: `Settle Corporate Brokerage Fee (${deal.dealCode})`,
                        description: `Mushak-6.3 VAT-inclusive brokerage settlement for ${space?.title || deal.dealCode}.`,
                        amountBdt: brokerageEcon.totalPayableWithVatBdt,
                        paymentType: "BROKERAGE_COMMISSION",
                        spaceId: deal.spaceId,
                        dealId: deal.id,
                        onSuccess: () => loadDeal(),
                      })
                    }
                    className="btn-pill-secondary mt-3.5 w-full py-2.5 text-xs"
                  >
                    Settle Brokerage Invoice ({formatMoney(brokerageEcon.totalPayableWithVatBdt, currency, locale, true, usdRate)})
                  </button>
                )}
            </div>

            {/* 5. Turnkey Fit-Out & Compliance Partner Referral Desk (stage-gated disclosure) */}
            <details
              open={["ACCEPTED", "ESCROW_FUNDED", "CLOSED_WON"].includes(deal.stage)}
              className="rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-6"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-base font-medium text-[var(--fg)]">
                <span className="flex items-center gap-2">
                  <PaintBrushBroad size={19} className="text-[var(--champagne)]" />
                  Fit-Out &amp; Compliance Partner Desk
                </span>
                <span className="text-xs font-medium text-[var(--fg-muted)]">3 Free Quotes</span>
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                Get 3 vetted Dhaka quotes for office fit-out (est.{" "}
                <span className="tabular font-medium text-[var(--fg)]">
                  {formatMoney(brokerageEcon.estimatedFitoutBudgetBdt, currency, locale, true, usdRate)}
                </span>
                ), Fire NOC, or legal deed drafting.
              </p>

              {referralSubmitted ? (
                <div className="mt-3 rounded-2xl border border-[var(--emerald)]/35 bg-[var(--emerald-soft)] p-3 text-xs text-[var(--emerald)]">
                  Partner request logged! Our commercial vendor desk will share vetted quotations inside your Dashboard.
                </div>
              ) : (
                <form onSubmit={submitPartnerReferral} className="mt-3.5 space-y-2.5">
                  <select
                    aria-label="Partner service type"
                    value={referralService}
                    onChange={(e) => setReferralService(e.target.value as PartnerServiceType)}
                    className="field-input py-2 text-xs"
                  >
                    {PARTNER_SERVICE_CATALOG.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title} ({item.typicalBudgetRange})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    aria-label="Fit-out timeline or seating count"
                    value={referralNote}
                    onChange={(e) => setReferralNote(e.target.value)}
                    placeholder="Optional fit-out timeline or seating count..."
                    className="field-input py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={referralBusy}
                    className="btn-pill-secondary w-full py-2.5 text-xs disabled:opacity-60"
                  >
                    {referralBusy ? "Submitting..." : "Request 3 Vetted Partner Quotes (Free)"}
                  </button>
                </form>
              )}
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}
