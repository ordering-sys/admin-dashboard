"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { useConfirm } from "@/components/platform/PlatformUi";

/** Sidebar sign-out. Asks first, so a stray tap on a shared tablet doesn't end the shift's session. */
export function LogoutButton() {
  const { t } = useI18n();
  const [ask, confirmDialog] = useConfirm();
  const [leaving, setLeaving] = useState(false);
  const label = t("Log out", "ចាកចេញ");

  async function logOut() {
    const ok = await ask({
      icon: LogOut,
      title: t("Log out?", "ចាកចេញ?"),
      message: t(
        "You’ll need your email and password to sign in again. Nothing you saved is lost.",
        "អ្នកនឹងត្រូវការអ៊ីមែល និងពាក្យសម្ងាត់ ដើម្បីចូលម្តងទៀត។ អ្វីដែលអ្នកបានរក្សាទុកមិនបាត់ទេ។",
      ),
      confirmLabel: t("Log out", "ចាកចេញ"),
    });
    if (!ok) return;
    setLeaving(true);
    await signOut({ callbackUrl: "/auth/login" });
  }

  return (
    <>
      {confirmDialog}
      <button type="button" onClick={() => void logOut()} disabled={leaving} aria-label={label} title={label} className="admin-logout-button">
        <LogOut size={18} aria-hidden="true" />
        <span>{leaving ? t("Logging out…", "កំពុងចាកចេញ…") : label}</span>
      </button>
    </>
  );
}
