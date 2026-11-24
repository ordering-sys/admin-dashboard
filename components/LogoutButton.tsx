"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";

export function LogoutButton() {
  const { t } = useI18n();
  const label = t("Log out", "ចាកចេញ");
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/auth/login" })}
      aria-label={label}
      title={label}
      className="admin-logout-button"
    >
      <LogOut size={18} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
