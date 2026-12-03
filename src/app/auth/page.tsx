"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Buildings,
  CheckCircle,
  EnvelopeSimple,
  Key,
  ShieldWarning,
  SignOut,
  UserCircle,
  WarningCircle,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import type { PublicUser } from "@/modules/auth/session";
import { cn } from "@/lib/utils";

type AuthMode = "signin" | "register" | "forgot" | "reset";

const SAMPLE_ACCOUNTS = [
  {
    role: "BUYER" as const,
    name: "Farhan Mahmud",
    title: "Corporate Tenant / Buyer",
    org: "Pathway FinTech Bangladesh",
    email: "buyer@shareyourspace.bd",
    icon: UserCircle,
  },
  {
    role: "SELLER" as const,
    name: "Nadia Chowdhury",
    title: "Institutional Landlord",
    org: "Chowdhury Commercial Holdings",
    email: "landlord@shareyourspace.bd",
    icon: Buildings,
  },
  {
    role: "BROKER" as const,
    name: "Tanvir Siddiqui",
    title: "Commercial Broker Pro",
    org: "Meridian CRE Advisory Dhaka",
    email: "broker@shareyourspace.bd",
    icon: Briefcase,
  },
];

function sanitizeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (
    trimmed === "/auth" ||
    trimmed.startsWith("/auth?") ||
    trimmed.startsWith("/auth/")
  ) {
    return null;
  }
  return trimmed;
}

function isAdminRoute(path: string | null): boolean {
  return Boolean(path && (path === "/admin" || path.startsWith("/admin/")));
}

function resolvePostAuthRoute(
  loggedUser: PublicUser,
  nextPath: string | null
): string {
  if (loggedUser.role === "ADMIN") {
    return nextPath || "/admin";
  }
  const safeNext = isAdminRoute(nextPath) ? "/dashboard" : nextPath || "/dashboard";
  if (!loggedUser.onboardingCompleted) {
    return `/onboarding?next=${encodeURIComponent(safeNext)}`;
  }
  return safeNext;
}

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    authLoading,
    loginDemoAccount,
    loginWithCredentials,
    registerAccount,
    logout,
  } = useApp();

  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const urlMode = searchParams.get("mode");
  const urlToken = searchParams.get("token") || "";

  const [mode, setMode] = useState<AuthMode>(() => {
    if (urlMode === "register") return "register";
    if (urlMode === "forgot") return "forgot";
    if (urlMode === "reset") return "reset";
    return "signin";
  });

  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+880 17");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"BUYER" | "SELLER" | "BROKER">("BUYER");
  const [companyName, setCompanyName] = useState("");
  const [tradeLicenseNo, setTradeLicenseNo] = useState("");

  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [sandboxToken, setSandboxToken] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    const emailEl = document.getElementById("auth-email") as HTMLInputElement | null;
    const pwEl = document.getElementById("auth-password") as HTMLInputElement | null;
    const nameEl = document.getElementById("auth-name") as HTMLInputElement | null;
    if (emailEl?.value) setEmail(emailEl.value);
    if (pwEl?.value) setPassword(pwEl.value);
    if (nameEl?.value) setName(nameEl.value);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (urlMode === "register") setMode("register");
    else if (urlMode === "forgot") setMode("forgot");
    else if (urlMode === "reset") setMode("reset");
  }, [urlMode]);

  useEffect(() => {
    if (urlToken) setResetToken(urlToken);
  }, [urlToken]);

  const adminGuardConflict = Boolean(
    !authLoading && user && isAdminRoute(nextPath) && user.role !== "ADMIN"
  );

  async function handleSignInOrRegister(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const result =
        mode === "signin"
          ? await loginWithCredentials(email, password)
          : await registerAccount({
              name,
              email,
              phone,
              password,
              role,
              companyName: companyName.trim() || undefined,
              tradeLicenseNo: tradeLicenseNo.trim() || undefined,
            });

      if (!result.ok || !result.user) {
        setErrorMsg(result.error || "Authentication failed.");
        return;
      }

      if (isAdminRoute(nextPath) && result.user.role !== "ADMIN") {
        toast.error("Admin credentials required for /admin.");
        return;
      }

      router.replace(resolvePostAuthRoute(result.user, nextPath));
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setForgotMessage(null);
    setSandboxToken(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to issue reset instructions.");
        return;
      }
      setForgotMessage(
        data.message ||
          "If an active account exists for that email, reset instructions have been issued."
      );
      if (data.devResetToken) {
        setSandboxToken(data.devResetToken);
        setResetToken(data.devResetToken);
        setMode("reset");
      }
    } catch {
      setErrorMsg("Network error while requesting password reset.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (confirmPassword && newPassword !== confirmPassword) {
      setErrorMsg("New password and confirmation do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Invalid or expired password reset token.");
        return;
      }
      toast.success("Password updated. Please sign in with your new password.");
      setResetToken("");
      setNewPassword("");
      setConfirmPassword("");
      setSandboxToken(null);
      setForgotMessage(null);
      setPassword("");
      setMode("signin");
    } catch {
      setErrorMsg("Network error while resetting password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12 lg:py-16">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        {adminGuardConflict && user && (
          <div
            role="alert"
            className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-5"
          >
            <div className="flex items-start gap-3">
              <ShieldWarning
                size={22}
                weight="fill"
                className="mt-0.5 shrink-0 text-[var(--danger)]"
              />
              <div>
                <h2 className="text-base font-medium text-[var(--fg)]">
                  Admin credentials required for /admin
                </h2>
                <p className="mt-0.5 text-sm text-[var(--fg-muted)]">
                  You are currently signed in as {user.name} ({user.role}). Sign out
                  and sign in with an administrator account to access the Admin
                  Operations Console.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/dashboard" prefetch={false} className="btn-pill-secondary px-4 py-2 text-xs">
                Go to Dashboard
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="btn-pill-primary px-4 py-2 text-xs"
              >
                <SignOut size={14} weight="bold" />
                Sign out &amp; switch account
              </button>
            </div>
          </div>
        )}

        {!authLoading && user && !adminGuardConflict && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-5">
            <div>
              <div className="text-sm font-medium text-[var(--fg)]">
                Signed in as {user.name} ({user.role})
              </div>
              <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                {user.email} &bull;{" "}
                {user.onboardingCompleted
                  ? "Account ready"
                  : "Role onboarding pending"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href={resolvePostAuthRoute(user, nextPath)}
                prefetch={false}
                className="btn-pill-primary px-4 py-2 text-xs"
              >
                Continue to Workspace
                <ArrowRight size={14} weight="bold" />
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="btn-pill-secondary px-4 py-2 text-xs"
              >
                <SignOut size={14} weight="bold" />
                Sign Out
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Optional Non-Admin Sample Accounts */}
          <div className="lg:col-span-6">
            <h1 className="text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-4xl">
              Seamless commercial real estate access across Bangladesh.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
              Sign in with your email and password, create a new tenant, landlord,
              or broker account, or test the workflow immediately using an optional
              non-admin sample account below.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3">
              {SAMPLE_ACCOUNTS.map((p) => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.role}
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setErrorMsg(null);
                      setBusy(true);
                      const result = await loginDemoAccount(p.role);
                      setBusy(false);
                      if (result.ok && result.user) {
                        if (isAdminRoute(nextPath)) {
                          toast.info(
                            "Sample accounts are non-admin only; redirected to Dashboard."
                          );
                          router.replace("/dashboard");
                        } else {
                          router.replace(
                            resolvePostAuthRoute(result.user, nextPath)
                          );
                        }
                      }
                    }}
                    className="pressable hover-lift group flex items-center justify-between gap-4 rounded-[20px] border border-[var(--border)] bg-[var(--bg-card)] p-4 text-left disabled:opacity-60"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--fg)]">
                        <Icon size={20} weight="duotone" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--fg)]">
                          {p.title}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[var(--fg-muted)]">
                          {p.name} &bull; {p.org}
                        </div>
                        <div className="tabular mt-1 truncate text-xs text-[var(--fg-subtle)]">
                          {p.email}
                        </div>
                      </div>
                    </div>
                    <ArrowRight
                      size={16}
                      className="shrink-0 text-[var(--fg-subtle)] transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5 [@media(hover:hover)]:group-hover:text-[var(--fg)]"
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-xs text-[var(--fg-muted)]">
              Sample accounts cover non-admin roles only (Buyer, Landlord, Broker).
              Administrators must sign in manually using their account credentials.
            </p>
          </div>

          {/* Right: Standard Email / Password / Reset Auth Card */}
          <div className="lg:col-span-6">
            <div className="rounded-[28px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)] sm:p-8">
              {mode === "signin" || mode === "register" ? (
                <div className="mb-6 flex rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMsg(null);
                    }}
                    className={cn(
                      "pressable flex-1 rounded-full py-2 text-sm font-medium",
                      mode === "signin"
                        ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                        : "text-[var(--fg-muted)]"
                    )}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setErrorMsg(null);
                    }}
                    className={cn(
                      "pressable flex-1 rounded-full py-2 text-sm font-medium",
                      mode === "register"
                        ? "bg-[var(--cta)] text-[var(--cta-fg)]"
                        : "text-[var(--fg-muted)]"
                    )}
                  >
                    Create Account
                  </button>
                </div>
              ) : (
                <div className="mb-6 flex items-center justify-between border-b border-[var(--border)] pb-4">
                  <h2 className="text-lg font-medium text-[var(--fg)]">
                    {mode === "forgot"
                      ? "Reset Your Password"
                      : "Set a New Password"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMsg(null);
                    }}
                    className="btn-pill-secondary px-3.5 py-1.5 text-xs"
                  >
                    Back to Sign In
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
                >
                  <WarningCircle size={18} className="mt-0.5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {(mode === "signin" || mode === "register") && (
                <form onSubmit={handleSignInOrRegister} className="space-y-4">
                  {mode === "register" && (
                    <>
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="mb-1 block text-sm font-medium text-[var(--fg)]"
                        >
                          Full Name
                        </label>
                        <input
                          id="auth-name"
                          type="text"
                          required
                          minLength={2}
                          autoComplete="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Mahmudul Hasan"
                          className="field-input"
                        />
                        <div className="field-error">
                          <WarningCircle size={14} /> Enter your full name (min 2
                          characters).
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="auth-phone"
                            className="mb-1 block text-sm font-medium text-[var(--fg)]"
                          >
                            Mobile Number
                          </label>
                          <span className="mb-1 block text-[11px] text-[var(--fg-subtle)]">
                            Format: +880 17XX-XXXXXX
                          </span>
                          <input
                            id="auth-phone"
                            type="tel"
                            required
                            minLength={8}
                            autoComplete="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="field-input"
                          />
                          <div className="field-error">
                            <WarningCircle size={14} /> Enter a valid mobile
                            number.
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="auth-role"
                            className="mb-1 block text-sm font-medium text-[var(--fg)]"
                          >
                            Account Role
                          </label>
                          <span className="mb-1 block text-[11px] text-[var(--fg-subtle)]">
                            Tailors your onboarding &amp; workspace
                          </span>
                          <select
                            id="auth-role"
                            value={role}
                            onChange={(e) =>
                              setRole(
                                e.target.value as "BUYER" | "SELLER" | "BROKER"
                              )
                            }
                            className="field-input"
                          >
                            <option value="BUYER">Corporate Buyer / Tenant</option>
                            <option value="SELLER">
                              Property Owner / Landlord
                            </option>
                            <option value="BROKER">
                              Commercial Broker / Advisor
                            </option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="auth-company"
                            className="mb-1 block text-sm font-medium text-[var(--fg)]"
                          >
                            Company / Organization
                          </label>
                          <input
                            id="auth-company"
                            type="text"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder="Optional company name"
                            className="field-input"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="auth-trade"
                            className="mb-1 block text-sm font-medium text-[var(--fg)]"
                          >
                            Trade License / RJSC No.
                          </label>
                          <input
                            id="auth-trade"
                            type="text"
                            value={tradeLicenseNo}
                            onChange={(e) => setTradeLicenseNo(e.target.value)}
                            placeholder="Optional for KYC fast-track"
                            className="field-input"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="mb-1 block text-sm font-medium text-[var(--fg)]"
                    >
                      Work Email
                    </label>
                    <span className="mb-1 block text-xs text-[var(--fg-subtle)]">
                      Format: name@company.com
                    </span>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="field-input"
                    />
                    <div className="field-error">
                      <WarningCircle size={14} /> Enter a valid email address.
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label
                        htmlFor="auth-password"
                        className="block text-sm font-medium text-[var(--fg)]"
                      >
                        Password
                      </label>
                      {mode === "signin" && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode("forgot");
                            setErrorMsg(null);
                          }}
                          className="text-xs font-medium text-[var(--emerald)] hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <span className="mb-1 block text-xs text-[var(--fg-subtle)]">
                      At least 6 characters
                    </span>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete={
                        mode === "signin" ? "current-password" : "new-password"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="field-input"
                    />
                    <div className="field-error">
                      <WarningCircle size={14} /> Password must be at least 6
                      characters.
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    aria-busy={busy || !hydrated}
                    className="btn-pill-primary mt-2 w-full py-3 text-sm disabled:opacity-60"
                  >
                    {busy
                      ? "Authenticating..."
                      : mode === "signin"
                        ? "Sign In"
                        : "Create Account & Continue"}
                  </button>
                </form>
              )}

              {mode === "forgot" && (
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <p className="text-sm text-[var(--fg-muted)]">
                    Enter the email associated with your ShareYourSpace account to
                    issue a 30-minute single-use password reset token.
                  </p>
                  <div>
                    <label
                      htmlFor="forgot-email"
                      className="mb-1 block text-sm font-medium text-[var(--fg)]"
                    >
                      Work Email
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="field-input"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-pill-primary w-full py-3 text-sm disabled:opacity-60"
                  >
                    <EnvelopeSimple size={16} weight="bold" />
                    {busy ? "Issuing Reset Token..." : "Send Reset Token"}
                  </button>

                  {forgotMessage && (
                    <div className="space-y-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 text-sm text-[var(--fg-muted)]">
                      <div className="flex items-start gap-2 text-[var(--fg)]">
                        <CheckCircle
                          size={18}
                          weight="fill"
                          className="mt-0.5 shrink-0 text-[var(--emerald)]"
                        />
                        <span>{forgotMessage}</span>
                      </div>
                      {sandboxToken && (
                        <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-3.5">
                          <div className="text-xs font-semibold uppercase tracking-wide text-[var(--emerald)]">
                            Local Sandbox Mail Outbox (no SMTP configured)
                          </div>
                          <code className="tabular block break-all rounded-lg bg-[var(--bg-subtle)] p-2.5 text-xs text-[var(--fg)]">
                            {sandboxToken}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              setResetToken(sandboxToken);
                              setMode("reset");
                              setErrorMsg(null);
                            }}
                            className="btn-pill-secondary w-full py-2 text-xs"
                          >
                            <Key size={15} weight="bold" />
                            Continue to Reset Password
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </form>
              )}

              {mode === "reset" && (
                <form onSubmit={handleResetSubmit} className="space-y-4">
                  {forgotMessage && (
                    <div className="space-y-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5 text-xs text-[var(--fg-muted)]">
                      <div className="flex items-start gap-2 text-[var(--fg)]">
                        <CheckCircle
                          size={16}
                          weight="fill"
                          className="mt-0.5 shrink-0 text-[var(--emerald)]"
                        />
                        <span>{forgotMessage}</span>
                      </div>
                      {sandboxToken && (
                        <div className="text-[11px] text-[var(--emerald)]">
                          Sandbox reset token pre-filled below.
                        </div>
                      )}
                    </div>
                  )}
                  <div>
                    <label
                      htmlFor="reset-token"
                      className="mb-1 block text-sm font-medium text-[var(--fg)]"
                    >
                      Reset Token
                    </label>
                    <input
                      id="reset-token"
                      type="text"
                      required
                      minLength={16}
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste your password reset token"
                      className="field-input tabular text-xs"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reset-new-password"
                      className="mb-1 block text-sm font-medium text-[var(--fg)]"
                    >
                      New Password
                    </label>
                    <input
                      id="reset-new-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reset-confirm-password"
                      className="mb-1 block text-sm font-medium text-[var(--fg)]"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="reset-confirm-password"
                      type="password"
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Optional confirmation"
                      className="field-input"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-pill-primary w-full py-3 text-sm disabled:opacity-60"
                  >
                    {busy ? "Resetting Password..." : "Reset Password"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-16">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
            <div className="h-96 animate-pulse rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)]" />
          </div>
        </div>
      }
    >
      <AuthPageContent />
    </Suspense>
  );
}
