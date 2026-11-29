"use client";

import { SessionProvider } from "next-auth/react";
import { PageScaleSync } from "@/components/PageScaleSync";
import { LanguageProvider } from "@/components/LanguageProvider";
import type { Lang } from "@/lib/i18n";

export function Providers({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <SessionProvider><LanguageProvider initialLang={lang}><PageScaleSync />{children}</LanguageProvider></SessionProvider>;
}
