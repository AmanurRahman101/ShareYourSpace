import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { eq } from "drizzle-orm";
import { Toaster } from "sonner";
import { db } from "@/db";
import { savedSpaces } from "@/db/schema";
import { AuthConfigError } from "@/modules/auth/jwt";
import { getCurrentUser, type PublicUser } from "@/modules/auth/session";
import { AppProvider } from "@/components/providers/AppProvider";
import { SmoothScrollProvider } from "@/components/motion/SmoothScrollProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { PaymentCheckoutDialog } from "@/components/payments/PaymentCheckoutDialog";
import "./globals.css";

const jakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-jakarta",
  display: "swap",
});

const geist = localFont({
  src: "./fonts/geist-latin.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-geist",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-geist-mono",
  display: "swap",
});

const bengali = localFont({
  src: "./fonts/noto-sans-bengali.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-bengali",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "ShareYourSpace | Commercial Real Estate & Shared Space Exchange, Bangladesh",
  description:
    "Discover, share, lease, or acquire RAJUK-verified commercial offices, flagship retail, LEED warehouses, and development plots across Bangladesh with live 3D mapping and escrow deal rooms.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0b0a" },
  ],
};

async function getInitialAuth(): Promise<{
  user: PublicUser | null | undefined;
  savedIds: string[];
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { user: null, savedIds: [] };
    }
    const saved = await db
      .select({ spaceId: savedSpaces.spaceId })
      .from(savedSpaces)
      .where(eq(savedSpaces.userId, user.id));
    return { user, savedIds: saved.map((s) => s.spaceId) };
  } catch (err) {
    if (err instanceof AuthConfigError) {
      throw err;
    }
    return { user: undefined, savedIds: [] };
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialAuth = await getInitialAuth();
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${geist.variable} ${geistMono.variable} ${bengali.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light dark" suppressHydrationWarning />
        {/* Inline FOUC prevention + early Ctrl/Cmd+K buffer prior to React hydration */}
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `try{var s=localStorage.getItem("sys-theme-v2")||"light";var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=s;document.documentElement.setAttribute("data-theme",s);}catch(e){}try{window.__sysPreHydrationCmd=function(e){if((e.metaKey||e.ctrlKey)&&e.key&&e.key.toLowerCase()==="k"){e.preventDefault();window.__sysPendingCmd=!window.__sysPendingCmd;}};window.addEventListener("keydown",window.__sysPreHydrationCmd);}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-[100dvh] flex flex-col">
        <a
          href="#main-content"
          className="visually-hidden focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[var(--cta)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--cta-fg)]"
        >
          Skip to main content
        </a>
        <AppProvider
          initialUser={initialAuth.user}
          initialSavedIds={initialAuth.savedIds}
        >
          <SmoothScrollProvider>
            <Navbar />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer />
            <CommandPalette />
            <PaymentCheckoutDialog />
          </SmoothScrollProvider>
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: "var(--bg-elevated)",
                color: "var(--fg)",
                border: "1px solid var(--border-strong)",
              },
            }}
          />
        </AppProvider>
      </body>
    </html>
  );
}
