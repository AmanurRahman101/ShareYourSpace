"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Buildings,
  Briefcase,
  CheckCircle,
  EnvelopeSimple,
  Key,
  UserCircle,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp, type AuthModalMode } from "@/components/providers/AppProvider";
import type { PublicUser } from "@/modules/auth/session";
import { cn } from "@/lib/utils";

type DialogMode = "signin" | "register" | "forgot" | "reset";

function normalizeMode(mode?: AuthModalMode): DialogMode {
  if (mode === "register") return "register";
  if (mode === "forgot") return "forgot";
  if (mode === "reset") return "reset";
  return "signin";
}

const SAMPLE_ROLES: Array<{
  role: "BUYER" | "SELLER" | "BROKER";
  label: string;
  subtitle: string;
  icon: React.ComponentType<{
    size?: number;
    weight?: "duotone" | "regular" | "bold";
    className?: string;
  }>;
}> = [
  { role: "BUYER", label: "Buyer", subtitle: "Tenant", icon: UserCircle },
  { role: "SELLER", label: "Landlord", subtitle: "Owner", icon: Buildings },
  { role: "BROKER", label: "Broker", subtitle: "Advisor", icon: Briefcase },
];

export function AuthDialog() {
  const router = useRouter();
  const {
    authModalIntent,
    closeAuthModal,
    loginWithCredentials,
    registerAccount,
    loginDemoAccount,
  } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [mode, setMode] = useState<DialogMode>("signin");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sign in / Register fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+880 17");
  const [role, setRole] = useState<"BUYER" | "SELLER" | "BROKER">("BUYER");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Forgot / Reset password fields
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [sandboxToken, setSandboxToken] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (authModalIntent && !dlg.open) {
      setMode(normalizeMode(authModalIntent.mode));
      setErrorMsg(null);
      setForgotMessage(null);
      setSandboxToken(null);
      setPassword("");
      setNewPassword("");
      setConfirmPassword("");
      dlg.showModal();
    } else if (!authModalIntent && dlg.open) {
      dlg.close();
    }
  }, [authModalIntent]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    const onClose = () => {
      dlg.returnValue = "";
      closeAuthModal();
    };
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dlg.close();
    };
    dlg.addEventListener("close", onClose);
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dlg.addEventListener("pointerdown", onDown);
      dlg.addEventListener("pointerup", onUp);
    }
    return () => {
      dlg.removeEventListener("close", onClose);
      dlg.removeEventListener("pointerdown", onDown);
      dlg.removeEventListener("pointerup", onUp);
    };
  }, [closeAuthModal]);

  async function completeAuth(loggedInUser: PublicUser) {
    const currentIntent = authModalIntent;
    closeAuthModal();
    const callback = currentIntent?.pendingAction ?? currentIntent?.onSuccess;
    if (callback) {
      await callback(loggedInUser);
      router.refresh();
      return;
    }
    if (currentIntent?.redirectTo) {
      router.replace(currentIntent.redirectTo);
    }
  }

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
            });

      if (!result.ok || !result.user) {
        setErrorMsg(result.error || "Authentication failed.");
        return;
      }
      await completeAuth(result.user);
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
        setErrorMsg(data.error || "Unable to issue reset token.");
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
      toast.success("Password reset complete. Please sign in with your new password.");
      setResetToken("");
      setNewPassword("");
      setConfirmPassword("");
      setSandboxToken(null);
      setForgotMessage(null);
      setMode("signin");
    } catch {
      setErrorMsg("Network error while resetting password.");
    } finally {
      setBusy(false);
    }
  }

  const defaultTitle =
    mode === "signin"
      ? "Sign in to ShareYourSpace"
      : mode === "register"
        ? "Create your account"
        : mode === "forgot"
          ? "Reset your password"
          : "Choose a new password";

  const headingTitle = authModalIntent?.title || defaultTitle;
  const subCopy =
    authModalIntent?.reason ||
    authModalIntent?.description ||
    "Continue right where you left off with verified commercial real estate access.";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="auth-dialog-title"
      {...({ closedby: "any" } as Record<string, string>)}
      className="w-[min(540px,94vw)] rounded-[28px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-2xl"
    >
      {authModalIntent && (
        <div className="max-h-[90dvh] overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
            <div className="min-w-0">
              <h2
                id="auth-dialog-title"
                className="text-xl font-medium tracking-[-0.028em] text-[var(--fg)]"
              >
                {headingTitle}
              </h2>
              <p className="mt-1 text-sm text-[var(--fg-muted)]">{subCopy}</p>
            </div>
            <button
              type="button"
              onClick={closeAuthModal}
              aria-label="Close sign in dialog"
              className="pressable flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              <X size={15} />
            </button>
          </div>

          {mode === "signin" || mode === "register" ? (
            <div className="mt-4 flex rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1">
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
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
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
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                )}
              >
                Create Account
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setErrorMsg(null);
              }}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              <ArrowLeft size={14} />
              Back to Sign In
            </button>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]"
            >
              <WarningCircle size={17} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {(mode === "signin" || mode === "register") && (
            <form onSubmit={handleSignInOrRegister} className="mt-4 space-y-3.5">
              {mode === "register" && (
                <>
                  <div>
                    <label
                      htmlFor="modal-auth-name"
                      className="mb-1 block text-xs font-medium text-[var(--fg)]"
                    >
                      Full Name
                    </label>
                    <input
                      id="modal-auth-name"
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
                      Enter your full name (at least 2 characters).
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="modal-auth-phone"
                        className="mb-1 block text-xs font-medium text-[var(--fg)]"
                      >
                        Mobile Number
                      </label>
                      <input
                        id="modal-auth-phone"
                        type="tel"
                        required
                        minLength={8}
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="field-input"
                      />
                      <div className="field-error">
                        Enter a valid Bangladesh phone number.
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="modal-auth-role"
                        className="mb-1 block text-xs font-medium text-[var(--fg)]"
                      >
                        Account Role
                      </label>
                      <select
                        id="modal-auth-role"
                        value={role}
                        onChange={(e) =>
                          setRole(e.target.value as "BUYER" | "SELLER" | "BROKER")
                        }
                        className="field-input"
                      >
                        <option value="BUYER">Corporate Buyer / Tenant</option>
                        <option value="SELLER">Property Owner / Landlord</option>
                        <option value="BROKER">Commercial Broker / Advisor</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="modal-auth-company"
                      className="mb-1 block text-xs font-medium text-[var(--fg)]"
                    >
                      Company / Organization (Optional)
                    </label>
                    <input
                      id="modal-auth-company"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Dhaka Logistics Ltd."
                      className="field-input"
                    />
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="modal-auth-email"
                  className="mb-1 block text-xs font-medium text-[var(--fg)]"
                >
                  Work Email
                </label>
                <input
                  id="modal-auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="field-input"
                />
                <div className="field-error">
                  Enter a valid email address.
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="modal-auth-password"
                    className="block text-xs font-medium text-[var(--fg)]"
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
                <input
                  id="modal-auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="field-input"
                />
                <div className="field-error">
                  Password must be at least 6 characters.
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="btn-pill-primary w-full py-3 text-sm disabled:opacity-60"
              >
                {busy
                  ? "Authenticating..."
                  : mode === "signin"
                    ? "Sign In & Continue"
                    : "Create Account & Continue"}
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgotSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="modal-forgot-email"
                  className="mb-1 block text-xs font-medium text-[var(--fg)]"
                >
                  Account Email
                </label>
                <input
                  id="modal-forgot-email"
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
                {busy ? "Issuing Reset Link..." : "Send Reset Token"}
              </button>

              {forgotMessage && (
                <div className="space-y-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-4 text-xs text-[var(--fg-muted)]">
                  <div className="flex items-start gap-2 text-[var(--fg)]">
                    <CheckCircle
                      size={16}
                      weight="fill"
                      className="mt-0.5 shrink-0 text-[var(--emerald)]"
                    />
                    <span>{forgotMessage}</span>
                  </div>
                  {sandboxToken && (
                    <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--emerald)]">
                        Local Sandbox Mail Outbox (no SMTP configured)
                      </div>
                      <code className="tabular block break-all rounded-lg bg-[var(--bg-subtle)] p-2 text-[11px] text-[var(--fg)]">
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
                        <Key size={14} weight="bold" />
                        Use Token to Reset Password
                      </button>
                    </div>
                  )}
                </div>
              )}
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleResetSubmit} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="modal-reset-token"
                  className="mb-1 block text-xs font-medium text-[var(--fg)]"
                >
                  Reset Token
                </label>
                <input
                  id="modal-reset-token"
                  type="text"
                  required
                  minLength={16}
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="field-input tabular text-xs"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-reset-password"
                  className="mb-1 block text-xs font-medium text-[var(--fg)]"
                >
                  New Password
                </label>
                <input
                  id="modal-reset-password"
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
                  htmlFor="modal-reset-confirm"
                  className="mb-1 block text-xs font-medium text-[var(--fg)]"
                >
                  Confirm Password
                </label>
                <input
                  id="modal-reset-confirm"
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
                {busy ? "Updating Password..." : "Reset Password"}
              </button>
            </form>
          )}

          {(mode === "signin" || mode === "register") && (
            <div className="mt-5 border-t border-[var(--border)] pt-4">
              <div className="mb-2.5 flex items-center justify-between text-xs text-[var(--fg-subtle)]">
                <span>Optional Sample Accounts (Non-Admin Only)</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SAMPLE_ROLES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.role}
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setErrorMsg(null);
                        setBusy(true);
                        const result = await loginDemoAccount(item.role);
                        setBusy(false);
                        if (result.ok && result.user) {
                          await completeAuth(result.user);
                        } else if (result.error) {
                          setErrorMsg(result.error);
                        }
                      }}
                      className="pressable flex flex-col items-start rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2.5 text-left hover:border-[var(--border-strong)] disabled:opacity-60"
                    >
                      <Icon
                        size={16}
                        weight="duotone"
                        className="text-[var(--emerald)]"
                      />
                      <span className="mt-1.5 text-xs font-medium text-[var(--fg)]">
                        {item.label}
                      </span>
                      <span className="text-xs text-[var(--fg-muted)]">
                        {item.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
