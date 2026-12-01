"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import type { PublicUser } from "@/modules/auth/session";
import type { AreaUnit, CurrencyMode, Locale } from "@/modules/i18n/format";
import type { PaymentType } from "@/modules/payments/gateway";

export interface CheckoutIntent {
  title: string;
  description: string;
  amountBdt: number;
  paymentType: PaymentType;
  spaceId?: string | null;
  dealId?: string | null;
  metadata?: {
    boostTier?: "FEATURED" | "SIGNATURE";
    subscriptionTier?: "GROWTH_BROKER" | "DEVELOPER_PRO";
  };
  onSuccess?: () => void;
}

interface AppContextValue {
  user: PublicUser | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  loginDemo: (role: "BUYER" | "SELLER" | "BROKER" | "ADMIN") => Promise<boolean>;
  logout: () => Promise<void>;

  locale: Locale;
  setLocale: (l: Locale) => void;
  currency: CurrencyMode;
  setCurrency: (c: CurrencyMode) => void;
  areaUnit: AreaUnit;
  setAreaUnit: (u: AreaUnit) => void;

  theme: "dark" | "light";
  toggleTheme: () => void;

  savedIds: string[];
  toggleSave: (spaceId: string) => Promise<void>;

  compareIds: string[];
  toggleCompare: (spaceId: string) => void;
  clearCompare: () => void;

  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;

  checkoutIntent: CheckoutIntent | null;
  openCheckout: (intent: CheckoutIntent) => void;
  closeCheckout: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const [locale, setLocaleState] = useState<Locale>("en");
  const [currency, setCurrencyState] = useState<CurrencyMode>("BDT");
  const [areaUnit, setAreaUnitState] = useState<AreaUnit>("SQFT");
  const [theme, setThemeState] = useState<"dark" | "light">("light");

  const [commandOpen, setCommandOpen] = useState(false);
  const [checkoutIntent, setCheckoutIntent] = useState<CheckoutIntent | null>(null);

  const applyTheme = useCallback((next: "dark" | "light") => {
    setThemeState(next);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("sys-theme-v2", next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    applyTheme(theme === "dark" ? "light" : "dark");
  }, [theme, applyTheme]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setSavedIds(Array.isArray(data.savedIds) ? data.savedIds : []);
      }
    } catch {
      // ignore
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    try {
      const storedTheme = localStorage.getItem("sys-theme-v2");
      if (storedTheme === "light" || storedTheme === "dark") {
        applyTheme(storedTheme);
      } else {
        applyTheme("light");
      }
      const storedLocale = localStorage.getItem("sys_locale");
      if (storedLocale === "en" || storedLocale === "bn") setLocaleState(storedLocale);
      const storedCurrency = localStorage.getItem("sys_currency");
      if (storedCurrency === "BDT" || storedCurrency === "USD") setCurrencyState(storedCurrency);
      const storedCompare = localStorage.getItem("sys_compare");
      if (storedCompare) setCompareIds(JSON.parse(storedCompare));
    } catch {
      // ignore
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === "sys-theme-v2" && (e.newValue === "light" || e.newValue === "dark")) {
        applyTheme(e.newValue);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [refreshUser, applyTheme]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem("sys_locale", l);
    } catch {}
  }, []);

  const setCurrency = useCallback((c: CurrencyMode) => {
    setCurrencyState(c);
    try {
      localStorage.setItem("sys_currency", c);
    } catch {}
  }, []);

  const setAreaUnit = useCallback((u: AreaUnit) => {
    setAreaUnitState(u);
  }, []);

  const loginDemo = useCallback(
    async (role: "BUYER" | "SELLER" | "BROKER" | "ADMIN") => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoRole: role }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sign in failed.");
        return false;
      }
      setUser(data.user);
      await refreshUser();
      toast.success(`Signed in as ${data.user.name} (${data.user.role})`);
      return true;
    },
    [refreshUser]
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setSavedIds([]);
    toast.success("Signed out.");
  }, []);

  const toggleSave = useCallback(
    async (spaceId: string) => {
      if (!user) {
        toast.info("Sign in to shortlist and sync spaces across devices.");
        return;
      }
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spaceId }),
      });
      if (res.ok) {
        const data = await res.json();
        setSavedIds((prev) =>
          data.saved ? Array.from(new Set([...prev, spaceId])) : prev.filter((id) => id !== spaceId)
        );
        toast.success(data.saved ? "Saved to your shortlist." : "Removed from shortlist.");
      }
    },
    [user]
  );

  const toggleCompare = useCallback((spaceId: string) => {
    setCompareIds((prev) => {
      let next: string[];
      if (prev.includes(spaceId)) {
        next = prev.filter((id) => id !== spaceId);
      } else {
        if (prev.length >= 4) {
          toast.info("Compare up to 4 commercial spaces side by side.");
          return prev;
        }
        next = [...prev, spaceId];
        toast.success("Added to comparison matrix.");
      }
      try {
        localStorage.setItem("sys_compare", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const clearCompare = useCallback(() => {
    setCompareIds([]);
    try {
      localStorage.removeItem("sys_compare");
    } catch {}
  }, []);

  const openCheckout = useCallback((intent: CheckoutIntent) => {
    setCheckoutIntent(intent);
  }, []);

  const closeCheckout = useCallback(() => {
    setCheckoutIntent(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      authLoading,
      refreshUser,
      loginDemo,
      logout,
      locale,
      setLocale,
      currency,
      setCurrency,
      areaUnit,
      setAreaUnit,
      theme,
      toggleTheme,
      savedIds,
      toggleSave,
      compareIds,
      toggleCompare,
      clearCompare,
      commandOpen,
      setCommandOpen,
      checkoutIntent,
      openCheckout,
      closeCheckout,
    }),
    [
      user,
      authLoading,
      refreshUser,
      loginDemo,
      logout,
      locale,
      setLocale,
      currency,
      setCurrency,
      areaUnit,
      setAreaUnit,
      theme,
      toggleTheme,
      savedIds,
      toggleSave,
      compareIds,
      toggleCompare,
      clearCompare,
      commandOpen,
      checkoutIntent,
      openCheckout,
      closeCheckout,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
