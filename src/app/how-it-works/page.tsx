import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  FireExtinguisher,
  FileText,
  Lightning,
  ArrowRight,
} from "@phosphor-icons/react/dist/ssr";

export default function HowItWorksPage() {
  const pillars = [
    {
      icon: FileText,
      title: "RAJUK, CDA & BEPZA Zoning Check",
      body: "Using residential flats illegally for commercial offices causes sudden municipal sealing. Our field audit confirms commercial or mixed-use occupancy permits and Trade License eligibility upfront.",
    },
    {
      icon: FireExtinguisher,
      title: "Fire Service NOC & Industrial Compliance",
      body: "Every audited office, retail complex, and factory discloses Fire Service & Civil Defence NOC status, BNBC stairwells, and DIFE / RSC / LEED certifications for RMG and logistics operators.",
    },
    {
      icon: Lightning,
      title: "Real Substation Load & Approach Road Audit",
      body: "No guesswork on power outages or daytime truck bans. Listings capture exact KVA capacity, 100% generator coverage, basement parking count, and container approach road width in feet.",
    },
    {
      icon: ShieldCheck,
      title: "Transparent Advance, Salami & Escrow Protection",
      body: "All Bangladesh financial realities including Security Deposits, Salami / Goodwill, Service Charges, and annual escalations are modeled transparently before a single taka enters escrow.",
    },
  ];

  return (
    <div className="min-h-[calc(100dvh-68px)] bg-[var(--bg)] py-16 lg:py-24">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-normal tracking-[-0.038em] text-[var(--fg)] sm:text-5xl">
            How ShareYourSpace eliminates commercial real estate risk in Bangladesh.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[var(--fg-muted)] sm:text-lg">
            We replace opaque broker chains and outdated classifieds with physically audited specifications, NDA document vaults, and escrow-backed closing rooms.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-7"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--emerald-soft)] text-[var(--emerald)]">
                  <Icon size={24} weight="duotone" />
                </div>
                <h2 className="mt-5 text-xl font-medium text-[var(--fg)]">{p.title}</h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--fg-muted)]">
                  {p.body}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-6 rounded-[28px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-medium text-[var(--fg)]">
              Ready to explore audited spaces or request verification?
            </h2>
            <p className="mt-2 text-sm text-[var(--fg-muted)]">
              Create an account or explore with a non-admin sample Buyer, Landlord, or Broker account to test live Deal Rooms and the Command Dashboard.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/explore"
              className="btn-pill-primary px-5 py-3 text-sm"
            >
              <span>Explore Verified Spaces</span>
              <ArrowRight size={15} weight="bold" />
            </Link>
            <Link
              href="/auth"
              className="btn-pill-secondary px-5 py-3 text-sm"
            >
              <span>Sign In or Try Sample Accounts</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
