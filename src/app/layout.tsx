import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Newsreader, Instrument_Sans, Mukta, Tiro_Devanagari_Hindi } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AppHeader } from "@/components/shell/app-header";
import { AppFooter } from "@/components/shell/app-footer";
import { TabBar } from "@/components/shell/tab-bar";
import { ClientBoot } from "@/components/shell/client-boot";
import { RouteGate } from "@/components/shell/route-gate";
import { getT, getTimeContext } from "@/lib/i18n/server";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
});

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const tiro = Tiro_Devanagari_Hindi({
  variable: "--font-tiro",
  subsets: ["devanagari"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Temple of Healing — Return to yourself",
    template: "%s · Temple of Healing",
  },
  description:
    "A sanctuary for wellbeing: guided practices, honest knowledge of India's healing traditions, private journaling, an AI guide with safety built in, and verified experts.",
  metadataBase: new URL(process.env.AUTH_URL ?? "http://localhost:3000"),
  applicationName: "Temple of Healing",
  appleWebApp: { capable: true, title: "Temple", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3eee4" },
    { media: "(prefers-color-scheme: dark)", color: "#151e19" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [{ t, lang }, time] = await Promise.all([getT(), getTimeContext()]);
  return (
    <html
      lang={lang}
      className={`${newsreader.variable} ${instrument.variable} ${mukta.variable} ${tiro.variable} h-full`}
     
    >
      <body data-atmosphere={time.atmosphere} className="grain relative flex min-h-full flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Providers>
          <ClientBoot />
          <AppHeader />
          <main id="main-content" className="has-tabbar relative z-10 flex-1">
            {children}
          </main>
          <RouteGate hideOn={["/guide", "/practice", "/bookings/room"]}>
            <AppFooter />
          </RouteGate>
          <TabBar labels={{ today: t("nav.today"), sanctuary: t("nav.sanctuary"), guide: t("nav.guide"), discover: t("nav.discover"), you: t("nav.you") }} />
        </Providers>
      </body>
    </html>
  );
}
