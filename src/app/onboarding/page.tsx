"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Buildings,
  CheckCircle,
  ShieldCheck,
  UserCircle,
  WarningCircle,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { cn } from "@/lib/utils";

type OnboardingRole = "BUYER" | "SELLER" | "BROKER";

const ROLE_OPTIONS: Array<{
  role: OnboardingRole;
  title: string;
  subtitle: string;
  bioLabel: string;
  bioPlaceholder: string;
  companyLabel: string;
  companyPlaceholder: string;
  icon: React.ComponentType<{ size?: number; weight?: "duotone" | "regular" }>;
}> = [
  {
    role: "BUYER",
    title: "Corporate Buyer / Tenant",
    subtitle: "Shortlist verified floors, sign NDAs, and execute escrow deals.",
    bioLabel: "Target Corridor & Space Brief",
    bioPlaceholder:
      "e.g. Seeking 10,000–18,000 sqft Grade-A office near Gulshan-2 or Banani MRT with 100% backup power.",
    companyLabel: "Organization / Company Name",
    companyPlaceholder: "e.g. Pathway FinTech Bangladesh",
    icon: UserCircle,
  },
  {
    role: "SELLER",
    title: "Property Owner / Landlord",
    subtitle: "Publish commercial assets, manage RAJUK audits, and review LOIs.",
    bioLabel: "Portfolio Summary",
    bioPlaceholder:
      "e.g. Commercial floors and mixed-use towers across Gulshan, Banani, and Uttara.",
    companyLabel: "Company / Holding Entity",
    companyPlaceholder: "e.g. Chowdhury Commercial Holdings",
    icon: Buildings,
  },
  {
    role: "BROKER",
    title: "Commercial Broker / Advisor",
    subtitle: "Represent corporate mandates and institutional asset owners.",
    bioLabel: "Advisory Focus & Mandates",
    bioPlaceholder:
      "e.g. Representing multinational office relocations and LEED warehouse mandates in Dhaka & Chattogram.",
    companyLabel: "Brokerage Company / Advisory Firm",
    companyPlaceholder: "e.g. Meridian CRE Advisory Dhaka",
    icon: Briefcase,
  },
];

function sanitizeNextPath(raw: string | null): string {
  if (!raw) return "/dashboard";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/dashboard";
  if (
    trimmed === "/auth" ||
    trimmed.startsWith("/auth?") ||
    trimmed.startsWith("/onboarding")
  ) {
    return "/dashboard";
  }
  return trimmed;
}

function OnboardingContent() {
  const searchParams = useSearchParams();
  const { user, authLoading, refreshUser } = useApp();

  const nextPath = sanitizeNextPath(searchParams.get("next"));

  useEffect(() => {
    if (!authLoading && !user) {
      const target = `${window.location.pathname}${window.location.search}`;
      window.location.replace(`/auth?next=${encodeURIComponent(target)}`);
    }
  }, [authLoading, user]);

  const [role, setRole] = useState<OnboardingRole>("BUYER");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [tradeLicenseNo, setTradeLicenseNo] = useState("");
  const [nidNumber, setNidNumber] = useState("");
  const [bio, setBio] = useState("");
  const [submitKyc, setSubmitKyc] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user || initialized) return;
    if (user.role === "BUYER" || user.role === "SELLER" || user.role === "BROKER") {
      setRole(user.role);
    }
    setCompanyName(user.companyName || "");
    setPhone(user.phone || "");
    setTradeLicenseNo(user.tradeLicenseNo || "");
    setNidNumber(user.nidNumber || "");
    setBio(user.bio || "");
    setInitialized(true);
  }, [user, initialized]);

  if (authLoading) {
    return (
      <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12">
        <div className="mx-auto max-w-[880px] px-4 sm:px-6">
          <div className="h-96 animate-pulse rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)]" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-normal tracking-[-0.036em] text-[var(--fg)]">
          Sign in to complete onboarding
        </h1>
        <p className="mt-3 text-sm text-[var(--fg-muted)]">
          Your session is missing or expired. Sign in to configure your
          commercial role and workspace preferences.
        </p>
        <Link
          href="/auth?next=/onboarding"
          className="btn-pill-primary mt-6 px-6 py-3 text-sm"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  if (user.role === "ADMIN") {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--emerald-soft)] px-3 py-1 text-xs font-medium text-[var(--emerald)]">
          <ShieldCheck size={15} weight="fill" />
          Administrator Account
        </span>
        <h1 className="mt-4 text-3xl font-normal tracking-[-0.036em] text-[var(--fg)]">
          Administrator Workspace Ready
        </h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          Admin accounts proceed directly to the Operations Console or Dashboard.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/admin" prefetch={false} className="btn-pill-primary px-6 py-3 text-sm">
            Open Admin Console
          </Link>
          <Link href="/dashboard" prefetch={false} className="btn-pill-secondary px-6 py-3 text-sm">
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const activeConfig =
    ROLE_OPTIONS.find((item) => item.role === role) ?? ROLE_OPTIONS[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (submitKyc && !nidNumber.trim() && !tradeLicenseNo.trim()) {
      setErrorMsg(
        "Enter an NID number or Trade License number to submit KYC, or uncheck optional KYC submission."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/account/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          companyName: companyName.trim() || null,
          phone: phone.trim(),
          tradeLicenseNo: tradeLicenseNo.trim() || null,
          nidNumber: nidNumber.trim() || null,
          bio: bio.trim() || null,
          submitKyc,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to save onboarding details.");
        return;
      }
      await refreshUser();
      toast.success("Onboarding complete. Your workspace is ready.");
      window.location.assign(nextPath);
    } catch {
      setErrorMsg("Network error while saving onboarding profile.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12 lg:py-16">
      <div className="mx-auto max-w-[920px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--emerald-soft)] px-3 py-1 text-xs font-medium text-[var(--emerald)]">
              <CheckCircle size={14} weight="fill" />
              Role-Aware Account Setup
            </span>
            <h1 className="mt-3 text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-4xl">
              Tailor ShareYourSpace for {user.name}
            </h1>
            <p className="mt-2 text-sm text-[var(--fg-muted)]">
              Confirm your commercial role, organization details, and optional
              initial KYC credentials so your Deal Rooms and Dashboard fit your
              workflow.
            </p>
          </div>
          {user.onboardingCompleted && (
            <Link
              href={nextPath}
              prefetch={false}
              className="btn-pill-secondary px-4 py-2 text-xs"
            >
              Already configured &bull; Go to Dashboard
            </Link>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-8 space-y-6 rounded-[28px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)] sm:p-8"
        >
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
            >
              <WarningCircle size={18} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 1: Role selection */}
          <div>
            <div className="mb-3 text-sm font-medium text-[var(--fg)]">
              1. Select your primary commercial role
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {ROLE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = role === opt.role;
                return (
                  <button
                    key={opt.role}
                    type="button"
                    onClick={() => setRole(opt.role)}
                    className={cn(
                      "pressable flex flex-col items-start rounded-[22px] border p-4 text-left",
                      selected
                        ? "border-[var(--cta)] bg-[var(--bg-elevated)] ring-1 ring-[var(--cta)]"
                        : "border-[var(--border)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-strong)]"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-full",
                        selected
                          ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                          : "bg-[var(--bg-subtle)] text-[var(--fg)]"
                      )}
                    >
                      <Icon size={18} weight="duotone" />
                    </span>
                    <div className="mt-3 text-sm font-medium text-[var(--fg)]">
                      {opt.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--fg-muted)]">
                      {opt.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Role-tailored details */}
          <div className="border-t border-[var(--border)] pt-6">
            <div className="mb-3 text-sm font-medium text-[var(--fg)]">
              2. {activeConfig.title} profile
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="onb-company"
                  className="mb-1 block text-xs font-medium text-[var(--fg)]"
                >
                  {activeConfig.companyLabel}
                </label>
                <input
                  id="onb-company"
                  type="text"
                  maxLength={160}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder={activeConfig.companyPlaceholder}
                  className="field-input"
                />
              </div>

              <div>
                <label
                  htmlFor="onb-phone"
                  className="mb-1 block text-xs font-medium text-[var(--fg)]"
                >
                  Contact Phone
                </label>
                <input
                  id="onb-phone"
                  type="tel"
                  required
                  minLength={8}
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 17XX-XXXXXX"
                  className="field-input"
                />
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="onb-bio"
                className="mb-1 block text-xs font-medium text-[var(--fg)]"
              >
                {activeConfig.bioLabel}
              </label>
              <textarea
                id="onb-bio"
                rows={3}
                maxLength={500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={activeConfig.bioPlaceholder}
                className="field-input resize-y"
              />
            </div>
          </div>

          {/* Step 3: Optional Compliance / KYC Fast-Track */}
          <div className="border-t border-[var(--border)] pt-6">
            <div className="mb-1 text-sm font-medium text-[var(--fg)]">
              3. Optional identity &amp; KYC fast-track
            </div>
            <p className="mb-4 text-xs text-[var(--fg-muted)]">
              You can submit your NID or Trade License now for compliance review,
              or add them later in Profile &amp; KYC.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="onb-nid"
                  className="mb-1 block text-xs font-medium text-[var(--fg)]"
                >
                  National ID (NID) Number
                </label>
                <input
                  id="onb-nid"
                  type="text"
                  maxLength={24}
                  value={nidNumber}
                  onChange={(e) => setNidNumber(e.target.value)}
                  placeholder="10–17 digit NID (optional)"
                  className="field-input tabular"
                />
              </div>
              <div>
                <label
                  htmlFor="onb-trade"
                  className="mb-1 block text-xs font-medium text-[var(--fg)]"
                >
                  Trade License / RJSC Registration
                </label>
                <input
                  id="onb-trade"
                  type="text"
                  maxLength={80}
                  value={tradeLicenseNo}
                  onChange={(e) => setTradeLicenseNo(e.target.value)}
                  placeholder="e.g. TRAD/DNCC/014291/2024"
                  className="field-input tabular"
                />
              </div>
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-[var(--fg)]">
              <input
                type="checkbox"
                checked={submitKyc}
                onChange={(e) => setSubmitKyc(e.target.checked)}
                className="h-4 w-4 accent-[var(--emerald)]"
              />
              <span>
                Submit these identity details for KYC verification immediately
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
            <Link
              href={nextPath}
              prefetch={false}
              className="btn-pill-secondary px-5 py-2.5 text-sm"
            >
              Skip for now
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="btn-pill-primary px-6 py-3 text-sm disabled:opacity-60"
            >
              {submitting ? "Saving Setup..." : "Complete Onboarding"}
              <ArrowRight size={16} weight="bold" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12">
          <div className="mx-auto max-w-[920px] px-4 sm:px-6 lg:px-8">
            <div className="h-96 animate-pulse rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)]" />
          </div>
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
