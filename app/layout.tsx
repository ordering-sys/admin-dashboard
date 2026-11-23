import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { PAGE_SCALE_BOOT_SCRIPT } from "@/lib/page-scale";

export const metadata: Metadata = {
  title: "Shop Management",
  description: "Manage your menu, tables, kitchen, and team.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        {/* Scales the whole dashboard uniformly on screens wider than 1440px, before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: PAGE_SCALE_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
