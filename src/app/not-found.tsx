import React from "react";
import Link from "next/link";
import { ArrowLeft, Buildings } from "@phosphor-icons/react/dist/ssr";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center bg-[var(--bg)] px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg)]">
        <Buildings size={26} weight="duotone" />
      </div>
      <h1 className="mt-5 text-3xl font-normal tracking-[-0.036em] text-[var(--fg)]">
        Space or route not found.
      </h1>
      <p className="mt-2 max-w-md text-sm text-[var(--fg-muted)]">
        This commercial listing may have been leased, sold, or archived. Explore active verified inventory across Bangladesh.
      </p>
      <Link
        href="/explore"
        className="btn-pill-primary mt-6 px-5 py-2.5 text-sm"
      >
        <ArrowLeft size={15} />
        Return to Commercial Explorer
      </Link>
    </div>
  );
}
