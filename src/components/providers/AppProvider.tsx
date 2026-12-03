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
import type { PublicSettings } from "@/modules/settings/service";
import type { LeadPackId } from "@/modules/monetization/bd-model";
import { AuthDialog } from "@/components/auth/AuthDialog";

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  featured_boost_price_bdt: 5000,
  signature_boost_price_bdt: 15000,
  verification_audit_price_bdt: 12500,
  escrow_fee_pct: 1.5,
  flex_booking_fee_pct: 8.0,
  usd_exchange_rate: 121.5,
  lead_credit_price_bdt: 500,
  due_diligence_price_bdt: 18500,
  brokerage_lease_months: 1.0,
  brokerage_sale_fee_pct: 1.5,
  managed_flex_share_pct: 18.0,
  partner_referral_fee_pct: 4.0,
};

export type AuthModalMode = "login" | "signin" | "register" | "forgot" | "reset";

export interface AuthModalIntent {
  mode?: AuthModalMode;
  reason?: string;
  title?: string;
  description?: string;
  redirectTo?: string;
  pendingAction?: (user: PublicUser) => Promise<void> | void;
  onSuccess?: (user: PublicUser) => Promise<void> | void;
}

export interface AuthActionResult {
  ok: boolean;
  user?: PublicUser;
  error?: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: "BUYER" | "SELLER" | "BROKER";
  companyName?: string;
  tradeLicenseNo?: string;
}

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
    leadPackId?: LeadPackId;
  };
  onSuccess?: () => void;
  onDone?: () => void;
}

interface AppContextValue {
  user: PublicUser | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  loginDemo: (role: "BUYER" | "SELLER" | "BROKER") => Promise<boolean>;
  loginDemoAccount: (
    role: "BUYER" | "SELLER" | "BROKER"
  ) => Promise<AuthActionResult>;
  loginWithCredentials: (
    email: string,
    password: string
  ) => Promise<AuthActionResult>;
  registerAccount: (payload: RegisterPayload) => Promise<AuthActionResult>;
  logout: () => Promise<void>;

  platformSettings: PublicSettings;
  refreshPublicSettings: () => Promise<void>;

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

  authModalIntent: AuthModalIntent | null;
  openAuthModal: (intent?: AuthModalIntent) => void;
  closeAuthModal: () => void;

  checkoutIntent: CheckoutIntent | null;
  openCheckout: (intent: CheckoutIntent) => void;
  closeCheckout: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialUser,
  initialSavedIds,
}: {
  children: React.ReactNode;
  initialUser?: PublicUser | null;
  initialSavedIds?: string[];
}) {
  const hasInitialUser = initialUser !== undefined;
  const [user, setUser] = useState<PublicUser | null>(initialUser ?? null);
  const [authLoading, setAuthLoading] = useState(!hasInitialUser);
  const [savedIds, setSavedIds] = useState<string[]>(initialSavedIds ?? []);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PublicSettings>(
    DEFAULT_PUBLIC_SETTINGS
  );

  const [locale, setLocaleState] = useState<Locale>("en");
  const [currency, setCurrencyState] = useState<CurrencyMode>("BDT");
  const [areaUnit, setAreaUnitState] = useState<AreaUnit>("SQFT");
  const [theme, setThemeState] = useState<"dark" | "light">("light");

  const [commandOpen, setCommandOpen] = useState(false);
  const [authModalIntent, setAuthModalIntent] =
    useState<AuthModalIntent | null>(null);
  const [checkoutIntent, setCheckoutIntent] = useState<CheckoutIntent | null>(
    null
  );

  const applyTheme = useCallback((next: "dark" | "light") => {
    setThemeState(next);
    document.querySelectorAll('meta[name="color-scheme"]').forEach((meta) => {
      meta.setAttribute("content", next);
    });
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.style.colorScheme = next;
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

  const refreshPublicSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/public", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.settings) {
          setPlatformSettings({
            ...DEFAULT_PUBLIC_SETTINGS,
            ...data.settings,
          });
        }
      }
    } catch {
      // fallback to DEFAULT_PUBLIC_SETTINGS
    }
  }, []);

  useEffect(() => {
    if (!hasInitialUser) {
      refreshUser();
    }
    refreshPublicSettings();
    try {
      const storedTheme = localStorage.getItem("sys-theme-v2");
      if (storedTheme === "light" || storedTheme === "dark") {
        applyTheme(storedTheme);
      } else {
        applyTheme("light");
      }
      const storedLocale = localStorage.getItem("sys_locale");
      if (storedLocale === "en" || storedLocale === "bn") {
        setLocaleState(storedLocale);
        document.documentElement.lang = storedLocale;
      }
      const storedCurrency = localStorage.getItem("sys_currency");
      if (storedCurrency === "BDT" || storedCurrency === "USD") {
        setCurrencyState(storedCurrency);
      }
      const storedAreaUnit = localStorage.getItem("sys_area_unit");
      if (storedAreaUnit === "SQFT" || storedAreaUnit === "KATHA") {
        setAreaUnitState(storedAreaUnit);
      }
      const storedCompare = localStorage.getItem("sys_compare");
      if (storedCompare) setCompareIds(JSON.parse(storedCompare));
    } catch {
      // ignore
    }

    const onStorage = (e: StorageEvent) => {
      if (
        e.key === "sys-theme-v2" &&
        (e.newValue === "light" || e.newValue === "dark")
      ) {
        applyTheme(e.newValue);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    const w = window as Window & {
      __sysPreHydrationCmd?: (e: KeyboardEvent) => void;
      __sysPendingCmd?: boolean;
    };
    if (w.__sysPreHydrationCmd) {
      window.removeEventListener("keydown", w.__sysPreHydrationCmd);
      delete w.__sysPreHydrationCmd;
    }
    if (w.__sysPendingCmd) {
      w.__sysPendingCmd = false;
      setCommandOpen(true);
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [hasInitialUser, refreshUser, refreshPublicSettings, applyTheme]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    document.documentElement.lang = l;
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
    try {
      localStorage.setItem("sys_area_unit", u);
    } catch {}
  }, []);

  const openAuthModal = useCallback((intent?: AuthModalIntent) => {
    setAuthModalIntent(intent ?? { mode: "login" });
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalIntent(null);
  }, []);

  const loginDemoAccount = useCallback(
    async (
      role: "BUYER" | "SELLER" | "BROKER"
    ): Promise<AuthActionResult> => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ demoRole: role }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const error = data.error || "Sign in failed.";
          toast.error(error);
          return { ok: false, error };
        }
        setUser(data.user);
        setAuthLoading(false);
        void refreshUser();
        toast.success(`Signed in as ${data.user.name} (${data.user.role})`);
        return { ok: true, user: data.user };
      } catch {
        const error = "Unable to sign in right now.";
        toast.error(error);
        return { ok: false, error };
      }
    },
    [refreshUser]
  );

  const loginDemo = useCallback(
    async (role: "BUYER" | "SELLER" | "BROKER") => {
      const result = await loginDemoAccount(role);
      return result.ok;
    },
    [loginDemoAccount]
  );

  const loginWithCredentials = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const error = data.error || "Invalid email or password.";
          toast.error(error);
          return { ok: false, error };
        }
        setUser(data.user);
        setAuthLoading(false);
        void refreshUser();
        toast.success(`Welcome back, ${data.user.name}.`);
        return { ok: true, user: data.user };
      } catch {
        const error = "Unable to sign in right now.";
        toast.error(error);
        return { ok: false, error };
      }
    },
    [refreshUser]
  );

  const registerAccount = useCallback(
    async (payload: RegisterPayload): Promise<AuthActionResult> => {
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const error = data.error || "Registration failed.";
          toast.error(error);
          return { ok: false, error };
        }
        setUser(data.user);
        setAuthLoading(false);
        void refreshUser();
        toast.success(`Account created for ${data.user.name}.`);
        return { ok: true, user: data.user };
      } catch {
        const error = "Unable to create account right now.";
        toast.error(error);
        return { ok: false, error };
      }
    },
    [refreshUser]
  );

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // clear client state even if network call fails
    }
    setUser(null);
    setSavedIds([]);
    toast.success("Signed out.");
  }, []);

  const executeToggleSave = useCallback(
    async (spaceId: string) => {
      try {
        const res = await fetch("/api/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ spaceId }),
        });
        if (res.status === 401) {
          setUser(null);
          openAuthModal({
            mode: "login",
            reason: "Sign in to save spaces to your shortlist.",
            title: "Sign in to shortlist spaces",
            description:
              "Save verified commercial properties to your shortlist across devices.",
            pendingAction: async () => {
              await executeToggleSave(spaceId);
            },
          });
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(data.error || "Unable to update shortlist.");
          return;
        }
        setSavedIds((prev) =>
          data.saved
            ? Array.from(new Set([...prev, spaceId]))
            : prev.filter((id) => id !== spaceId)
        );
        toast.success(
          data.saved ? "Saved to your shortlist." : "Removed from shortlist."
        );
      } catch {
        toast.error("Network error while updating shortlist.");
      }
    },
    [openAuthModal]
  );

  const toggleSave = useCallback(
    async (spaceId: string) => {
      if (!user) {
        openAuthModal({
          mode: "login",
          reason: "Sign in to save spaces to your shortlist.",
          title: "Sign in to shortlist spaces",
          description:
            "Save verified commercial properties to your shortlist across devices.",
          pendingAction: async () => {
            await executeToggleSave(spaceId);
          },
        });
        return;
      }
      await executeToggleSave(spaceId);
    },
    [user, openAuthModal, executeToggleSave]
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

  const openCheckout = useCallback(
    (intent: CheckoutIntent) => {
      if (!user) {
        openAuthModal({
          mode: "login",
          title: `Sign in to continue`,
          description: `Sign in or create an account to complete: ${intent.title}.`,
          pendingAction: () => {
            setCheckoutIntent(intent);
          },
        });
        return;
      }
      setCheckoutIntent(intent);
    },
    [user, openAuthModal]
  );

  const closeCheckout = useCallback(() => {
    setCheckoutIntent(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      authLoading,
      refreshUser,
      loginDemo,
      loginDemoAccount,
      loginWithCredentials,
      registerAccount,
      logout,
      platformSettings,
      refreshPublicSettings,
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
      authModalIntent,
      openAuthModal,
      closeAuthModal,
      checkoutIntent,
      openCheckout,
      closeCheckout,
    }),
    [
      user,
      authLoading,
      refreshUser,
      loginDemo,
      loginDemoAccount,
      loginWithCredentials,
      registerAccount,
      logout,
      platformSettings,
      refreshPublicSettings,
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
      authModalIntent,
      openAuthModal,
      closeAuthModal,
      checkoutIntent,
      openCheckout,
      closeCheckout,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <AuthDialog />
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
