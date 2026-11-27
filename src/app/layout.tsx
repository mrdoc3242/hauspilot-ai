import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import { Toaster } from "sonner";
import { I18nProvider } from "@/i18n/client";
import { getI18n } from "@/i18n/server";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"], display: "swap" });
const serif = Instrument_Serif({ variable: "--font-display-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "HausPilot AI – Immobilienverwaltung mit KI", template: "%s · HausPilot AI" },
  description:
    "HausPilot AI automatisiert Ihre Immobilienverwaltung – von Mietzahlungen und Reparaturen bis hin zu Dokumenten und Mieterkommunikation.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = { themeColor: "#fbfbfc", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getI18n();
  return (
    <html lang={locale} className={`${inter.variable} ${serif.variable}`}>
      <body className="min-h-dvh font-sans">
        <I18nProvider locale={locale} t={t}>
          {children}
        </I18nProvider>
        <Toaster position="bottom-right" toastOptions={{ classNames: { toast: "!rounded-xl !border !shadow-elevated !font-sans" } }} />
      </body>
    </html>
  );
}
