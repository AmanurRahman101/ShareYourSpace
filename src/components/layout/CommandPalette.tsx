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
import { cn } from "@/lib/utils";

interface CommandAction {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  run: () => Promise<void> | void;
}

export function CommandPalette() {
  const router = useRouter();
  const { user, commandOpen, setCommandOpen, loginDemo } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (commandOpen && !dlg.open) {
      dlg.showModal();
      setQuery("");
      setActiveIndex(0);
      inputRef.current?.focus();
    } else if (!commandOpen && dlg.open) {
      dlg.close();
    }
  }, [commandOpen]);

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
    const accountActions: CommandAction[] = user
      ? [
          {
            id: "ws-dashboard",
            group: "Workspace",
            label: "My Command Dashboard",
            hint: "/dashboard",
            icon: Gauge,
            run: () => router.push("/dashboard"),
          },
          {
            id: "ws-profile",
            group: "Workspace",
            label: "Profile, KYC & Password Security",
            hint: "/profile",
            icon: IdentificationCard,
            run: () => router.push("/profile"),
          },
          ...(!user.onboardingCompleted && user.role !== "ADMIN"
            ? [
                {
                  id: "ws-onboarding",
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
                  id: "ws-admin",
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
            id: "ws-auth",
            group: "Workspace",
            label: "Sign In or Create Account",
            hint: "/auth",
            icon: SignIn,
            run: () => router.push("/auth"),
          },
        ];

    const base: CommandAction[] = [
      ...accountActions,
      {
        id: "nav-explore",
        group: "Navigate",
        label: "Explore All Verified Commercial Spaces",
        hint: "/explore",
        icon: Buildings,
        run: () => router.push("/explore"),
      },
      {
        id: "nav-map",
        group: "Navigate",
        label: "Open Live 3D Dhaka & Bangladesh Map",
        hint: "/map",
        icon: MapPin,
        run: () => router.push("/map"),
      },
      {
        id: "nav-list",
        group: "Navigate",
        label: "List a Commercial or Shared Space (3-Min Wizard)",
        hint: "/list",
        icon: PlusCircle,
        run: () => router.push("/list"),
      },
      {
        id: "nav-pricing",
        group: "Navigate",
        label: "ShareYourSpace Verified Compliance & Pricing",
        hint: "/pricing",
        icon: ShieldCheck,
        run: () => router.push("/pricing"),
      },
      ...COMMERCIAL_CORRIDORS.map((c) => ({
        id: `corridor-${c.id}`,
        group: "Commercial Corridors",
        label: `${c.name} (${c.city})`,
        hint: `Avg ৳${c.avgRentSqftBdt}/sqft`,
        icon: MapPin,
        run: () => router.push(`/explore?zone=${encodeURIComponent(c.zoneQuery)}`),
      })),
      {
        id: "sample-buyer",
        group: "Sample Accounts (Non-Admin Only)",
        label: "Try Buyer Sample (Farhan Mahmud)",
        hint: "BUYER",
        icon: UserSwitch,
        run: async () => {
          if (await loginDemo("BUYER")) window.location.assign("/dashboard");
        },
      },
      {
        id: "sample-seller",
        group: "Sample Accounts (Non-Admin Only)",
        label: "Try Landlord Sample (Nadia Chowdhury)",
        hint: "SELLER",
        icon: UserSwitch,
        run: async () => {
          if (await loginDemo("SELLER")) window.location.assign("/dashboard");
        },
      },
      {
        id: "sample-broker",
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
    const filtered = base.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        a.hint.toLowerCase().includes(q)
    );
    return [
      {
        id: "query-search",
        group: "Search Catalog",
        label: `Search all spaces for "${query.trim()}"`,
        hint: "Enter",
        icon: ArrowRight,
        run: () => router.push(`/explore?q=${encodeURIComponent(query.trim())}`),
      },
      ...filtered,
    ];
  }, [query, router, loginDemo, user]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, actions.length]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex]);

  const activeItemId = actions[activeIndex] ? `cmd-opt-${actions[activeIndex].id}` : undefined;

  async function executeItem(item: CommandAction | undefined) {
    if (!item) return;
    setCommandOpen(false);
    await item.run();
  }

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
          role="combobox"
          aria-expanded="true"
          aria-controls="cmd-listbox"
          aria-activedescendant={activeItemId}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((prev) => (actions.length > 0 ? (prev + 1) % actions.length : 0));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((prev) =>
                actions.length > 0 ? (prev - 1 + actions.length) % actions.length : 0
              );
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (actions[activeIndex]) {
                void executeItem(actions[activeIndex]);
              } else if (query.trim()) {
                setCommandOpen(false);
                router.push(`/explore?q=${encodeURIComponent(query.trim())}`);
              }
            }
          }}
          placeholder="Search Gulshan, Motijheel MRT, warehouses, or navigate..."
          className="w-full bg-transparent text-[15px] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setCommandOpen(false)}
          aria-label="Close quick search"
          className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
        >
          <X size={15} />
        </button>
      </div>

      <div
        id="cmd-listbox"
        role="listbox"
        aria-label="Quick commands"
        className="max-h-[60vh] overflow-y-auto p-2"
      >
        {actions.map((item, idx) => {
          const Icon = item.icon;
          const prevGroup = idx > 0 ? actions[idx - 1].group : null;
          const isSelected = idx === activeIndex;
          return (
            <React.Fragment key={item.id}>
              {prevGroup !== item.group && (
                <div className="px-3 pb-1 pt-2.5 text-xs font-semibold text-[var(--fg-muted)]">
                  {item.group}
                </div>
              )}
              <button
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                id={`cmd-opt-${item.id}`}
                role="option"
                aria-selected={isSelected}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => void executeItem(item)}
                className={cn(
                  "pressable flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm",
                  isSelected
                    ? "bg-[var(--bg-subtle)] text-[var(--fg)]"
                    : "text-[var(--fg)] hover:bg-[var(--bg-subtle)]"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    size={17}
                    className={cn(
                      "shrink-0",
                      item.id === "query-search"
                        ? "text-[var(--emerald)]"
                        : "text-[var(--fg-muted)]"
                    )}
                  />
                  <span>{item.label}</span>
                </span>
                <span className="tabular text-xs text-[var(--fg-subtle)]">
                  {item.hint}
                </span>
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </dialog>
  );
}
