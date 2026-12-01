"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Buildings,
  Gauge,
  IdentificationCard,
  MagnifyingGlass,
  MapPin,
  PlusCircle,
  ShieldCheck,
  SignIn,
  UserSwitch,
  X,
} from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { COMMERCIAL_CORRIDORS } from "@/modules/catalog/finance";

export function CommandPalette() {
  const router = useRouter();
  const { user, commandOpen, setCommandOpen, loginDemo } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (commandOpen && !dlg.open) {
      dlg.showModal();
      setQuery("");
      inputRef.current?.focus();
    } else if (!commandOpen && dlg.open) {
      dlg.close();
    }
  }, [commandOpen]);

  // Light-dismiss outside click fallback when closedby is absent (modern-web-guidance: dialog)
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    const onClose = () => {
      dlg.returnValue = "";
      setCommandOpen(false);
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
  }, [setCommandOpen]);

  const actions = useMemo(() => {
    const accountActions = user
      ? [
          {
            group: "Workspace",
            label: "My Command Dashboard",
            hint: "/dashboard",
            icon: Gauge,
            run: () => router.push("/dashboard"),
          },
          {
            group: "Workspace",
            label: "Profile, KYC & Password Security",
            hint: "/profile",
            icon: IdentificationCard,
            run: () => router.push("/profile"),
          },
          ...(!user.onboardingCompleted && user.role !== "ADMIN"
            ? [
                {
                  group: "Workspace",
                  label: "Complete Role Onboarding",
                  hint: "/onboarding",
                  icon: UserSwitch,
                  run: () => router.push("/onboarding"),
                },
              ]
            : []),
          ...(user.role === "ADMIN"
            ? [
                {
                  group: "Workspace",
                  label: "Admin Operations Console",
                  hint: "/admin",
                  icon: ShieldCheck,
                  run: () => router.push("/admin"),
                },
              ]
            : []),
        ]
      : [
          {
            group: "Workspace",
            label: "Sign In or Create Account",
            hint: "/auth",
            icon: SignIn,
            run: () => router.push("/auth"),
          },
        ];

    const base = [
      ...accountActions,
      {
        group: "Navigate",
        label: "Explore All Verified Commercial Spaces",
        hint: "/explore",
        icon: Buildings,
        run: () => router.push("/explore"),
      },
      {
        group: "Navigate",
        label: "Open Live 3D Dhaka & Bangladesh Map",
        hint: "/map",
        icon: MapPin,
        run: () => router.push("/map"),
      },
      {
        group: "Navigate",
        label: "List a Commercial or Shared Space (3-Min Wizard)",
        hint: "/list",
        icon: PlusCircle,
        run: () => router.push("/list"),
      },
      {
        group: "Navigate",
        label: "ShareYourSpace Verified Compliance & Pricing",
        hint: "/pricing",
        icon: ShieldCheck,
        run: () => router.push("/pricing"),
      },
      ...COMMERCIAL_CORRIDORS.map((c) => ({
        group: "Commercial Corridors",
        label: `${c.name} (${c.city})`,
        hint: `Avg ৳${c.avgRentSqftBdt}/sqft`,
        icon: MapPin,
        run: () => router.push(`/explore?zone=${encodeURIComponent(c.zoneQuery)}`),
      })),
      {
        group: "Sample Accounts (Non-Admin Only)",
        label: "Try Buyer Sample (Farhan Mahmud)",
        hint: "BUYER",
        icon: UserSwitch,
        run: async () => {
          if (await loginDemo("BUYER")) window.location.assign("/dashboard");
        },
      },
      {
        group: "Sample Accounts (Non-Admin Only)",
        label: "Try Landlord Sample (Nadia Chowdhury)",
        hint: "SELLER",
        icon: UserSwitch,
        run: async () => {
          if (await loginDemo("SELLER")) window.location.assign("/dashboard");
        },
      },
      {
        group: "Sample Accounts (Non-Admin Only)",
        label: "Try Broker Sample (Tanvir Siddiqui)",
        hint: "BROKER",
        icon: UserSwitch,
        run: async () => {
          if (await loginDemo("BROKER")) window.location.assign("/dashboard");
        },
      },
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        a.hint.toLowerCase().includes(q)
    );
  }, [query, router, loginDemo, user]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cmd-title"
      {...({ closedby: "any" } as Record<string, string>)}
      className="w-[min(640px,94vw)] rounded-[24px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-2xl"
    >
      <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5">
        <MagnifyingGlass size={18} className="shrink-0 text-[var(--fg)]" />
        <h2 id="cmd-title" className="visually-hidden">
          Quick Search and Commands
        </h2>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && query.trim()) {
              setCommandOpen(false);
              router.push(`/explore?q=${encodeURIComponent(query.trim())}`);
            }
          }}
          placeholder="Search Gulshan, Motijheel MRT, warehouses, or navigate..."
          className="w-full bg-transparent text-[15px] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setCommandOpen(false)}
          aria-label="Close quick search"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
        >
          <X size={14} />
        </button>
      </div>

      <div className="max-h-[60vh] overflow-y-auto p-2">
        {query.trim() && (
          <button
            type="button"
            onClick={() => {
              setCommandOpen(false);
              router.push(`/explore?q=${encodeURIComponent(query.trim())}`);
            }}
            className="mb-1 flex w-full items-center justify-between rounded-xl bg-[var(--emerald-soft)] px-3.5 py-2.5 text-left text-sm font-semibold text-[var(--emerald)]"
          >
            <span>Search all spaces for &ldquo;{query.trim()}&rdquo;</span>
            <ArrowRight size={15} />
          </button>
        )}

        {actions.map((item, idx) => {
          const Icon = item.icon;
          const prevGroup = idx > 0 ? actions[idx - 1].group : null;
          return (
            <React.Fragment key={`${item.group}-${item.label}`}>
              {prevGroup !== item.group && (
                <div className="px-3 pb-1 pt-2.5 text-[11px] font-semibold text-[var(--fg-subtle)]">
                  {item.group}
                </div>
              )}
              <button
                type="button"
                onClick={async () => {
                  setCommandOpen(false);
                  await item.run();
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[var(--fg)] hover:bg-[var(--bg-subtle)]"
              >
                <span className="flex items-center gap-2.5">
                  <Icon size={17} className="shrink-0 text-[var(--fg-muted)]" />
                  <span>{item.label}</span>
                </span>
                <span className="tabular text-[12px] text-[var(--fg-subtle)]">
                  {item.hint}
                </span>
              </button>
            </React.Fragment>
          );
        })}

        {actions.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-[var(--fg-muted)]">
            Press Enter to search the full Bangladesh catalog for &ldquo;{query}
            &rdquo;.
          </div>
        )}
      </div>
    </dialog>
  );
}
