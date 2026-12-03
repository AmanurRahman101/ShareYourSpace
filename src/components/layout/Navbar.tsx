"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  MagnifyingGlass,
  MapTrifold,
  ShieldCheck,
  Sun,
  Moon,
  SignOut,
  List,
  X,
  Scales,
  UserCircle,
  SquaresFour,
} from "@phosphor-icons/react";
import { useApp } from "@/components/providers/AppProvider";
import { DICT, getAvatarTextColor } from "@/modules/i18n/format";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    logout,
    locale,
    setLocale,
    currency,
    setCurrency,
    theme,
    toggleTheme,
    compareIds,
    setCommandOpen,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [currentSearch, setCurrentSearch] = useState("");

  const t = DICT[locale].nav;
  const isHome = pathname === "/";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    if (typeof window !== "undefined") {
      setCurrentSearch(window.location.search);
    }
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const isShareExplore = pathname === "/explore" && currentSearch.includes("tx=SHARE");

  const links = [
    { href: "/explore", label: t.explore, active: pathname === "/explore" && !isShareExplore },
    { href: "/map", label: t.map, active: pathname === "/map" },
    { href: "/explore?tx=SHARE", label: t.share, active: isShareExplore },
    { href: "/pricing", label: t.pricing, active: pathname === "/pricing" },
    { href: "/how-it-works", label: t.how, active: pathname === "/how-it-works" },
  ];

  const atTopHome = isHome && !scrolled && !mobileOpen;

  return (
    <header
      className={cn(
        "sticky top-0 z-50 h-[68px] w-full bg-[var(--bg)] text-[var(--fg)] transition-[background-color,border-color] duration-200 no-print sm:backdrop-blur-xl",
        atTopHome
          ? "border-b border-transparent sm:bg-[color-mix(in_srgb,var(--bg)_86%,transparent)]"
          : "border-b border-[var(--border)] sm:bg-[color-mix(in_srgb,var(--bg)_92%,transparent)]"
      )}
    >
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-3.5 sm:px-6 xl:gap-4 lg:px-8">
        {/* Left: Minimal Brand Mark + Primary Nav */}
        <div className="flex min-w-0 items-center gap-3 xl:gap-5">
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-1.5 sm:gap-2 text-[var(--fg)] focus-visible:rounded-full"
          >
            <span className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[var(--fg)] text-[var(--bg)] transition-transform duration-300 ease-out [@media(hover:hover)]:group-hover:rotate-45">
              <Compass size={16} weight="bold" />
            </span>
            <span className="font-[family-name:var(--font-display)] text-[14.5px] sm:text-[16px] font-medium tracking-[-0.03em] whitespace-nowrap xl:text-[17px]">
              {DICT[locale].brand}
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  if (item.href === "/explore?tx=SHARE") setCurrentSearch("?tx=SHARE");
                  else setCurrentSearch("");
                }}
                className={cn(
                  "pressable shrink-0 rounded-full px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap xl:px-3",
                  item.active
                    ? "bg-[var(--bg-subtle)] text-[var(--fg)]"
                    : "text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)]"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Center: Cosmos Floating Search Pill Trigger (non-clipping label) */}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          aria-label="Quick search and commands"
          className="pressable hidden min-w-[190px] max-w-[260px] flex-1 items-center justify-between gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-[13px] text-[var(--fg-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--fg)] md:flex xl:max-w-[290px]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <MagnifyingGlass size={14} className="shrink-0" />
            <span className="whitespace-nowrap">{t.searchPlaceholder}</span>
          </span>
          <kbd className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-[family-name:var(--font-mono)] text-xs font-medium text-[var(--fg-muted)]">
            Ctrl K
          </kbd>
        </button>

        {/* Right: Compact Switchers & Jet-Black Pill CTA */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="hidden shrink-0 items-center rounded-full bg-[var(--bg-subtle)] p-0.5 sm:flex">
            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "bn" : "en")}
              className="pressable shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
              title="Switch English / বাংলা"
            >
              {locale === "en" ? "বাংলা" : "EN"}
            </button>
            <span className="h-3 w-px shrink-0 bg-[var(--border-strong)]" />
            <button
              type="button"
              onClick={() => setCurrency(currency === "BDT" ? "USD" : "BDT")}
              className="pressable shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 font-[family-name:var(--font-mono)] text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
              title="Toggle BDT / USD"
            >
              {currency === "BDT" ? "৳ BDT" : "$ USD"}
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to daylight mode" : "Switch to dark mode"}
            className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)] sm:h-8 sm:w-8"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {compareIds.length > 0 && (
            <Link
              href="/compare"
              aria-label={`Compare ${compareIds.length} spaces`}
              className="pressable flex h-9 shrink-0 items-center gap-1 rounded-full border border-[var(--emerald)]/35 bg-[var(--emerald-soft)] px-2 text-xs font-semibold text-[var(--emerald)] sm:h-8 sm:gap-1.5 sm:px-2.5"
            >
              <Scales size={14} weight="bold" />
              <span className="tabular">{compareIds.length}</span>
            </Link>
          )}

          {user ? (
            <div className="hidden shrink-0 items-center gap-1.5 md:flex">
              <Link
                href={user.role === "ADMIN" ? "/admin" : "/dashboard"}
                prefetch={false}
                className="pressable flex h-8 items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] pl-1.5 pr-2.5 text-xs font-medium text-[var(--fg)] hover:bg-[var(--border-strong)]"
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: user.avatarColor,
                    color: getAvatarTextColor(user.avatarColor),
                  }}
                >
                  {user.name.charAt(0)}
                </span>
                <span className="max-w-[74px] truncate whitespace-nowrap">{user.name.split(" ")[0]}</span>
                {user.role === "ADMIN" && (
                  <ShieldCheck size={13} weight="fill" className="shrink-0 text-[var(--emerald)]" />
                )}
              </Link>
              <Link
                href="/profile"
                prefetch={false}
                aria-label="Account profile and KYC"
                title="Profile & KYC"
                className="pressable hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)] xl:flex"
              >
                <UserCircle size={15} />
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
                aria-label="Sign out"
                className="pressable flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--danger)]"
              >
                <SignOut size={14} />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="pressable hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--bg-subtle)] px-3.5 text-[13px] font-medium text-[var(--fg)] hover:bg-[var(--border-strong)] md:inline-flex"
            >
              <span>{t.signIn}</span>
            </Link>
          )}

          <Link
            href="/list"
            className="btn-pill-primary h-9 shrink-0 px-3 text-xs whitespace-nowrap sm:h-8 sm:px-3.5 xl:px-4 xl:text-[13px]"
          >
            {t.listSpace}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-sheet"
            className="pressable flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg)] lg:hidden"
          >
            {mobileOpen ? <X size={17} /> : <List size={17} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Sheet */}
      {mobileOpen && (
        <div
          id="mobile-nav-sheet"
          className="border-b border-[var(--border)] bg-[var(--bg-elevated)] px-4 pb-5 pt-3 shadow-xl lg:hidden"
        >
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setCommandOpen(true);
              }}
              className="pressable mb-2 flex items-center justify-between gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm text-[var(--fg-muted)] md:hidden"
            >
              <span className="flex items-center gap-2">
                <MagnifyingGlass size={15} />
                <span>{t.searchPlaceholder}</span>
              </span>
            </button>
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "pressable flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-[15px] font-medium",
                  item.active
                    ? "bg-[var(--bg-subtle)] text-[var(--fg)]"
                    : "text-[var(--fg)] hover:bg-[var(--bg-subtle)]"
                )}
              >
                <span>{item.label}</span>
                {item.href === "/map" && <MapTrifold size={17} className="text-[var(--emerald)]" />}
              </Link>
            ))}
            <div className="my-2 h-px bg-[var(--border)]" />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLocale(locale === "en" ? "bn" : "en")}
                className="pressable rounded-full bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--fg)]"
              >
                {locale === "en" ? "Switch to বাংলা" : "Switch to English"}
              </button>
              <button
                type="button"
                onClick={() => setCurrency(currency === "BDT" ? "USD" : "BDT")}
                className="pressable rounded-full bg-[var(--bg-subtle)] px-4 py-2 font-[family-name:var(--font-mono)] text-xs font-semibold text-[var(--fg)]"
              >
                {currency === "BDT" ? "৳ BDT" : "$ USD"}
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              {user ? (
                <>
                  <Link
                    href={user.role === "ADMIN" ? "/admin" : "/dashboard"}
                    onClick={() => setMobileOpen(false)}
                    className="pressable flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--bg-subtle)] py-2.5 text-sm font-semibold text-[var(--fg)]"
                  >
                    <SquaresFour size={16} />
                    {user.role === "ADMIN" ? t.admin : t.dashboard}
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="pressable flex items-center justify-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-sm font-semibold text-[var(--fg)]"
                  >
                    <UserCircle size={16} />
                    Profile
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      setMobileOpen(false);
                    }}
                    className="pressable rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-sm font-semibold text-[var(--danger)]"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <Link
                  href="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="pressable flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--bg-subtle)] py-2.5 text-sm font-semibold text-[var(--fg)]"
                >
                  <UserCircle size={17} />
                  {t.signIn}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
