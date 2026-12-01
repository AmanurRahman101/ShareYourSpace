"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  IdentificationCard,
  LockKey,
  SealCheck,
  SignOut,
  UserCircle,
  WarningCircle,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import type { PublicUser } from "@/modules/auth/session";
import { cn } from "@/lib/utils";

const AVATAR_SWATCHES = [
  "#059669",
  "#0EA5E9",
  "#D4AF6A",
  "#0D9488",
  "#2563EB",
  "#111111",
];

function kycStatusBadge(status: PublicUser["kycStatus"]) {
  switch (status) {
    case "VERIFIED":
      return "bg-[var(--emerald-soft)] text-[var(--emerald)]";
    case "PENDING":
      return "bg-[var(--champagne-soft)] text-[var(--champagne)]";
    case "REJECTED":
      return "bg-[var(--danger-soft)] text-[var(--danger)]";
    default:
      return "bg-[var(--bg-subtle)] text-[var(--fg-muted)]";
  }
}

export default function ProfilePage() {
  const { user, authLoading, refreshUser, logout } = useApp();

  const [profileUser, setProfileUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Card 1: Profile details
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarColor, setAvatarColor] = useState("#059669");
  const [savingProfile, setSavingProfile] = useState(false);

  // Card 2: KYC
  const [nidNumber, setNidNumber] = useState("");
  const [tradeLicenseNo, setTradeLicenseNo] = useState("");
  const [savingKyc, setSavingKyc] = useState(false);
  const [kycError, setKycError] = useState<string | null>(null);

  // Card 3: Password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const hydrateFromUser = useCallback((u: PublicUser) => {
    setProfileUser(u);
    setName(u.name);
    setPhone(u.phone);
    setCompanyName(u.companyName || "");
    setBio(u.bio || "");
    setAvatarColor(u.avatarColor || "#059669");
    setNidNumber(u.nidNumber || "");
    setTradeLicenseNo(u.tradeLicenseNo || "");
  }, []);

  const loadProfile = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/account/profile", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user) {
        setLoadError(data.error || "Unable to load profile details.");
        return;
      }
      hydrateFromUser(data.user);
    } catch {
      setLoadError("Network error while loading your profile.");
    } finally {
      setLoading(false);
    }
  }, [user, hydrateFromUser]);

  useEffect(() => {
    if (!authLoading && !user) {
      const target = `${window.location.pathname}${window.location.search}`;
      window.location.replace(`/auth?next=${encodeURIComponent(target)}`);
    }
  }, [authLoading, user]);

  useEffect(() => {
    if (!authLoading) loadProfile();
  }, [authLoading, loadProfile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          companyName: companyName.trim() || null,
          bio: bio.trim() || null,
          avatarColor,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to update profile.");
        return;
      }
      hydrateFromUser(data.user);
      await refreshUser();
      toast.success("Profile updated.");
    } catch {
      toast.error("Network error while saving profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSubmitKyc(e: React.FormEvent) {
    e.preventDefault();
    setKycError(null);
    if (!nidNumber.trim() && !tradeLicenseNo.trim()) {
      setKycError(
        "Provide your NID number or Trade License number before submitting KYC."
      );
      return;
    }
    setSavingKyc(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nidNumber: nidNumber.trim() || null,
          tradeLicenseNo: tradeLicenseNo.trim() || null,
          companyName: companyName.trim() || null,
          submitKyc: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setKycError(data.error || "Unable to submit KYC details.");
        return;
      }
      hydrateFromUser(data.user);
      await refreshUser();
      toast.success("KYC verification submitted for review.");
    } catch {
      setKycError("Network error while submitting KYC.");
    } finally {
      setSavingKyc(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    if (confirmPassword && newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPasswordError(data.error || "Unable to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await refreshUser();
      toast.success("Password updated. Other active sessions were invalidated.");
    } catch {
      setPasswordError("Network error while changing password.");
    } finally {
      setSavingPassword(false);
    }
  }

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-normal tracking-[-0.036em] text-[var(--fg)]">
          Sign in to manage your profile
        </h1>
        <p className="mt-3 text-sm text-[var(--fg-muted)]">
          Update your organization profile, submit KYC verification, or rotate
          your account password.
        </p>
        <Link
          href="/auth?next=/profile"
          className="btn-pill-primary mt-6 px-6 py-3 text-sm"
        >
          Sign In to Profile
        </Link>
      </div>
    );
  }

  const activeUser = profileUser ?? user;

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12">
      <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              <ArrowLeft size={14} />
              Back to Dashboard
            </Link>
            <h1 className="mt-2 text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-4xl">
              Profile, KYC &amp; Security
            </h1>
            <p className="mt-1 text-sm text-[var(--fg-muted)]">
              Manage your commercial identity, verification documents, and
              session security.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/dashboard"
              className="btn-pill-secondary px-4 py-2 text-xs"
            >
              Command Dashboard
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                window.location.assign("/");
              }}
              className="btn-pill-secondary px-4 py-2 text-xs"
            >
              <SignOut size={14} weight="bold" />
              Sign Out
            </button>
          </div>
        </div>

        {loadError && (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)]"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadProfile}
              className="btn-pill-secondary px-4 py-1.5 text-xs"
            >
              Retry
            </button>
          </div>
        )}

        {loading || !activeUser ? (
          <div className="mt-8 space-y-6">
            <div className="h-64 animate-pulse rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)]" />
            <div className="h-56 animate-pulse rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)]" />
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {/* Card 1: Profile Details */}
            <section className="rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
                <div className="flex items-center gap-3.5">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-semibold text-white"
                    style={{ backgroundColor: avatarColor }}
                  >
                    {(name || activeUser.name).slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <h2 className="flex items-center gap-2 text-xl font-medium text-[var(--fg)]">
                      <UserCircle size={20} className="text-[var(--emerald)]" />
                      Account &amp; Organization Profile
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
                      <span>{activeUser.email}</span>
                      <span className="rounded-full bg-[var(--emerald-soft)] px-2.5 py-0.5 font-medium text-[var(--emerald)]">
                        {activeUser.role}
                      </span>
                      <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-medium text-[var(--fg)]">
                        {activeUser.subscriptionTier.replace(/_/g, " ")}
                      </span>
                    </div>
                  </div>
                </div>
                <Link
                  href="/pricing"
                  className="btn-pill-secondary px-4 py-2 text-xs"
                >
                  Membership Plans
                </Link>
              </div>

              <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="prof-name"
                      className="mb-1 block text-xs font-medium text-[var(--fg)]"
                    >
                      Full Name
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prof-phone"
                      className="mb-1 block text-xs font-medium text-[var(--fg)]"
                    >
                      Mobile Number
                    </label>
                    <input
                      id="prof-phone"
                      type="tel"
                      required
                      minLength={8}
                      maxLength={30}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="prof-company"
                      className="mb-1 block text-xs font-medium text-[var(--fg)]"
                    >
                      Company / Organization
                    </label>
                    <input
                      id="prof-company"
                      type="text"
                      maxLength={160}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Optional organization name"
                      className="field-input"
                    />
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-[var(--fg)]">
                      Avatar Accent
                    </span>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {AVATAR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          aria-label={`Select avatar color ${swatch}`}
                          onClick={() => setAvatarColor(swatch)}
                          className={cn(
                            "h-7 w-7 rounded-full border-2 transition-transform",
                            avatarColor === swatch
                              ? "scale-110 border-[var(--fg)]"
                              : "border-transparent"
                          )}
                          style={{ backgroundColor: swatch }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="prof-bio"
                    className="mb-1 block text-xs font-medium text-[var(--fg)]"
                  >
                    Commercial Bio / Mandates
                  </label>
                  <textarea
                    id="prof-bio"
                    rows={3}
                    maxLength={500}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Describe your target corridors, portfolio, or advisory focus."
                    className="field-input resize-y"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="btn-pill-primary px-6 py-2.5 text-sm disabled:opacity-60"
                  >
                    {savingProfile ? "Saving Profile..." : "Save Profile Changes"}
                  </button>
                </div>
              </form>
            </section>

            {/* Card 2: Identity & KYC Verification */}
            <section
              id="kyc"
              className="rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-medium text-[var(--fg)]">
                    <IdentificationCard
                      size={20}
                      className="text-[var(--emerald)]"
                    />
                    Identity &amp; KYC Verification
                  </h2>
                  <p className="mt-1 text-xs text-[var(--fg-muted)]">
                    Verified NID or Trade License credentials accelerate NDA
                    sign-off and escrow settlement.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                      kycStatusBadge(activeUser.kycStatus)
                    )}
                  >
                    {activeUser.kycStatus === "VERIFIED" && (
                      <SealCheck size={14} weight="fill" />
                    )}
                    KYC: {activeUser.kycStatus}
                  </span>
                </div>
              </div>

              {activeUser.kycNotes && (
                <div
                  className={cn(
                    "mt-4 flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs",
                    activeUser.kycStatus === "REJECTED"
                      ? "border-[var(--danger)]/35 bg-[var(--danger-soft)] text-[var(--danger)]"
                      : "border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--fg-muted)]"
                  )}
                >
                  <WarningCircle size={16} className="mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold text-[var(--fg)]">
                      Reviewer Note:{" "}
                    </span>
                    <span>{activeUser.kycNotes}</span>
                  </div>
                </div>
              )}

              {kycError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
                >
                  <WarningCircle size={18} className="mt-0.5 shrink-0" />
                  <span>{kycError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitKyc} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="kyc-nid"
                      className="mb-1 block text-xs font-medium text-[var(--fg)]"
                    >
                      National ID (NID) Number
                    </label>
                    <input
                      id="kyc-nid"
                      type="text"
                      maxLength={24}
                      value={nidNumber}
                      onChange={(e) => setNidNumber(e.target.value)}
                      placeholder="10–17 digit Bangladesh NID"
                      className="field-input tabular"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="kyc-trade"
                      className="mb-1 block text-xs font-medium text-[var(--fg)]"
                    >
                      Trade License / RJSC No.
                    </label>
                    <input
                      id="kyc-trade"
                      type="text"
                      maxLength={80}
                      value={tradeLicenseNo}
                      onChange={(e) => setTradeLicenseNo(e.target.value)}
                      placeholder="e.g. TRAD/DNCC/014291/2024"
                      className="field-input tabular"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-xs text-[var(--fg-subtle)]">
                    <CheckCircle size={15} className="text-[var(--emerald)]" />
                    {activeUser.nidVerified
                      ? "NID verified by ShareYourSpace Compliance"
                      : "Submitting sets KYC status to PENDING for admin review"}
                  </span>
                  <button
                    type="submit"
                    disabled={savingKyc}
                    className="btn-pill-primary px-6 py-2.5 text-sm disabled:opacity-60"
                  >
                    {savingKyc
                      ? "Submitting KYC..."
                      : activeUser.kycStatus === "REJECTED"
                        ? "Resubmit KYC"
                        : "Submit KYC"}
                  </button>
                </div>
              </form>
            </section>

            {/* Card 3: Security / Change Password */}
            <section className="rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-6 sm:p-8">
              <div className="border-b border-[var(--border)] pb-4">
                <h2 className="flex items-center gap-2 text-xl font-medium text-[var(--fg)]">
                  <LockKey size={20} className="text-[var(--emerald)]" />
                  Security &amp; Password
                </h2>
                <p className="mt-1 text-xs text-[var(--fg-muted)]">
                  Changing your password automatically rotates your session token
                  and invalidates all older sessions on other devices.
                </p>
              </div>

              {passwordError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
                >
                  <WarningCircle size={18} className="mt-0.5 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="sec-current-pw"
                    className="mb-1 block text-xs font-medium text-[var(--fg)]"
                  >
                    Current Password
                  </label>
                  <input
                    id="sec-current-pw"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="field-input"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sec-new-pw"
                      className="mb-1 block text-xs font-medium text-[var(--fg)]"
                    >
                      New Password
                    </label>
                    <input
                      id="sec-new-pw"
                      type="password"
                      required
                      minLength={6}
                      maxLength={128}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sec-confirm-pw"
                      className="mb-1 block text-xs font-medium text-[var(--fg)]"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="sec-confirm-pw"
                      type="password"
                      minLength={6}
                      maxLength={128}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Optional confirmation"
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="btn-pill-primary px-6 py-2.5 text-sm disabled:opacity-60"
                  >
                    {savingPassword ? "Updating Password..." : "Update Password"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
