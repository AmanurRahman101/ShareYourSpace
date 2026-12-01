"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Buildings,
  UserCircle,
  Briefcase,
  ShieldCheck,
  ArrowRight,
  WarningCircle,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { cn } from "@/lib/utils";

const DEMO_PERSONAS = [
  {
    role: "BUYER" as const,
    name: "Farhan Mahmud",
    title: "Corporate Tenant / Buyer",
    org: "Pathway FinTech Bangladesh",
    email: "buyer@shareyourspace.bd",
    dest: "/dashboard",
    icon: UserCircle,
  },
  {
    role: "SELLER" as const,
    name: "Nadia Chowdhury",
    title: "Institutional Landlord",
    org: "Chowdhury Commercial Holdings",
    email: "landlord@shareyourspace.bd",
    dest: "/dashboard",
    icon: Buildings,
  },
  {
    role: "BROKER" as const,
    name: "Tanvir Siddiqui",
    title: "Commercial Broker Pro",
    org: "Meridian CRE Advisory Dhaka",
    email: "broker@shareyourspace.bd",
    dest: "/dashboard",
    icon: Briefcase,
  },
  {
    role: "ADMIN" as const,
    name: "Rafiqul Islam",
    title: "Platform Super Admin",
    org: "ShareYourSpace Compliance & Ops",
    email: "admin@shareyourspace.bd",
    dest: "/admin",
    icon: ShieldCheck,
  },
];

export default function AuthPage() {
  const router = useRouter();
  const { loginDemo, refreshUser } = useApp();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+880 17");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"BUYER" | "SELLER" | "BROKER">("BUYER");
  const [companyName, setCompanyName] = useState("");
  const [tradeLicenseNo, setTradeLicenseNo] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const endpoint = mode === "signin" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "signin"
          ? { email, password }
          : { name, email, phone, password, role, companyName, tradeLicenseNo };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Authentication failed.");
        return;
      }
      await refreshUser();
      toast.success(
        mode === "signin" ? `Welcome back, ${data.user.name}.` : `Account created for ${data.user.name}.`
      );
      router.push(data.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-12 lg:py-16">
      <div className="mx-auto grid max-w-[1160px] grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left: Instant 1-Click Demo Personas */}
        <div className="lg:col-span-6">
          <h1 className="text-3xl font-normal tracking-[-0.036em] text-[var(--fg)] sm:text-4xl">
            Full-control access across every commercial role.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
            Test the entire ShareYourSpace lifecycle immediately with one-click verified Bangladesh personas, or register your own account.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {DEMO_PERSONAS.map((p) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.role}
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const ok = await loginDemo(p.role);
                    setBusy(false);
                    if (ok) router.push(p.dest);
                  }}
                  className="pressable hover-lift group flex flex-col items-start rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-4 text-left"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--fg)]">
                      <Icon size={19} weight="duotone" />
                    </span>
                    <ArrowRight
                      size={16}
                      className="text-[var(--fg-subtle)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--fg)]"
                    />
                  </div>
                  <div className="mt-3 text-sm font-medium text-[var(--fg)]">{p.title}</div>
                  <div className="mt-0.5 text-xs text-[var(--fg-muted)]">
                    {p.name} &bull; {p.org}
                  </div>
                  <div className="tabular mt-2 text-[11px] text-[var(--fg-subtle)]">
                    {p.email}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-[var(--fg-subtle)]">
            Password for all seeded demo accounts if signing in manually: <code className="tabular font-semibold text-[var(--fg)]">Demo@2026</code>
          </p>
        </div>

        {/* Right: Standard Email / Password Auth Card */}
        <div className="lg:col-span-6">
          <div className="rounded-[28px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)] sm:p-8">
            <div className="mb-6 flex rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] p-1">
              <button
                type="button"
                onClick={() => setMode("signin")}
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
                onClick={() => setMode("register")}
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

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <>
                  <div>
                    <label htmlFor="auth-name" className="mb-1 block text-sm font-medium text-[var(--fg)]">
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
                      <WarningCircle size={14} /> Enter your full name (min 2 characters).
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="auth-phone" className="mb-1 block text-sm font-medium text-[var(--fg)]">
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
                        <WarningCircle size={14} /> Enter a valid mobile number.
                      </div>
                    </div>

                    <div>
                      <label htmlFor="auth-role" className="mb-1 block text-sm font-medium text-[var(--fg)]">
                        Account Role
                      </label>
                      <span className="mb-1 block text-[11px] text-[var(--fg-subtle)]">
                        Buyers &amp; sellers can both list
                      </span>
                      <select
                        id="auth-role"
                        value={role}
                        onChange={(e) => setRole(e.target.value as "BUYER" | "SELLER" | "BROKER")}
                        className="field-input"
                      >
                        <option value="BUYER">Corporate Buyer / Tenant</option>
                        <option value="SELLER">Property Owner / Landlord</option>
                        <option value="BROKER">Commercial Broker / Developer</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="auth-company" className="mb-1 block text-sm font-medium text-[var(--fg)]">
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
                      <label htmlFor="auth-trade" className="mb-1 block text-sm font-medium text-[var(--fg)]">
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
                <label htmlFor="auth-email" className="mb-1 block text-sm font-medium text-[var(--fg)]">
                  Work Email
                </label>
                <span className="mb-1 block text-[11px] text-[var(--fg-subtle)]">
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
                <label htmlFor="auth-password" className="mb-1 block text-sm font-medium text-[var(--fg)]">
                  Password
                </label>
                <span className="mb-1 block text-[11px] text-[var(--fg-subtle)]">
                  At least 6 characters
                </span>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="field-input"
                />
                <div className="field-error">
                  <WarningCircle size={14} /> Password must be at least 6 characters.
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="btn-pill-primary mt-2 w-full py-3 text-sm disabled:opacity-60"
              >
                {busy
                  ? "Authenticating..."
                  : mode === "signin"
                  ? "Sign In"
                  : "Create Account & Enter"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
