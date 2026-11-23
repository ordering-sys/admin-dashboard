"use client";

import { SessionProvider } from "next-auth/react";
import { PageScaleSync } from "@/components/PageScaleSync";

export function Providers({ children }: { children: React.ReactNode }) {
  return <SessionProvider><PageScaleSync />{children}</SessionProvider>;
}
