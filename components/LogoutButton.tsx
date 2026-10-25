"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";

export function LogoutButton() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/auth/login" })}
      aria-label="Log out"
      title="Log out"
      className="admin-logout-button"
    >
      <LogOut size={18} aria-hidden="true" />
      <span>Log out</span>
    </button>
  );
}
