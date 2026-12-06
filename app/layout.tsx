import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { PAGE_SCALE_BOOT_SCRIPT } from "@/lib/page-scale";
import { ADMIN_BOOT_SCRIPT } from "@/lib/admin-boot";
import { getLang } from "@/lib/i18n-server";
import { createT } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = createT(await getLang());
  return {
    title: t("Shop Management", "ការគ្រប់គ្រងហាង"),
    description: t("Manage your menu, tables, kitchen, and team.", "គ្រប់គ្រងម៉ឺនុយ តុ ផ្ទះបាយ និងក្រុមការងាររបស់អ្នក។"),
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  return (
    <html
      lang={lang}
      className="h-full antialiased notranslate"
      translate="no"
      suppressHydrationWarning
    >
      <head>
        {/* The app is already in English and Khmer; browser translators rewrite the DOM and break hydration. */}
        <meta name="google" content="notranslate" />
        {/* Applies the saved theme and sidebar state before the first paint (no dark flash, no sidebar jump). Constant script, no user data. safe-anything:ignore */}
        <script dangerouslySetInnerHTML={{ __html: ADMIN_BOOT_SCRIPT }} />
        {/* Scales the whole dashboard uniformly on screens wider than 1440px, before the first paint. Constant script, no user data. safe-anything:ignore */}
        <script dangerouslySetInnerHTML={{ __html: PAGE_SCALE_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col notranslate" translate="no">
        <Providers lang={lang}>{children}</Providers>
      </body>
    </html>
  );
}
