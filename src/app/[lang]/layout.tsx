import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Fraunces, Inter } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import { AppHeader } from "@/components/layout/AppHeader";
import { PendingInvite } from "@/components/pages/PendingInvite";
import { StoreProvider } from "@/stores/store";
import { I18nProvider } from "@/lib/i18n";
import { isLocale, LOCALES } from "@/lib/i18n/locales";
import { translate } from "@/lib/i18n/translate";
import "../globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

// Every page is built once per language. The proxy (proxy.ts) quietly serves
// /tr/... or /en/... behind the same addresses, from the reader's choice or browser.
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

// Shown in search results and link previews (WhatsApp, iMessage, Slack, X...).
// The preview image is opengraph-image.tsx next to this file.
export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const locale = isLocale(lang) ? lang : "en";
  const shareTitle = translate(locale, "Chapter Club: for book clubs that actually meet");
  const shareDescription = translate(locale, "Pick the next book, set the date and keep the talk spoiler-free. A calm home for your reading group.");
  return {
    metadataBase: new URL("https://www.chapterclub.app"),
    title: "Chapter Club",
    description: shareDescription,
    openGraph: {
      type: "website",
      siteName: "Chapter Club",
      title: shareTitle,
      description: shareDescription,
      locale: locale === "tr" ? "tr_TR" : "en_US",
    },
    twitter: { card: "summary_large_image", title: shareTitle, description: shareDescription },
    appleWebApp: { capable: true, title: "Chapter Club", statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  themeColor: "#faf6ef",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <html lang={lang} className={`${inter.variable} ${fraunces.variable} antialiased`}>
      <body>
        <div className="mx-auto min-h-dvh w-full max-w-md bg-paper shadow-[0_0_40px_rgba(0,0,0,0.06)] md:max-w-none md:shadow-none">
          <I18nProvider locale={lang}>
            <AuthProvider>
              <PendingInvite />
              <StoreProvider>
                <AppHeader />
                {children}
              </StoreProvider>
            </AuthProvider>
          </I18nProvider>
        </div>
      </body>
    </html>
  );
}
