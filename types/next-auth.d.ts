import "next-auth";
import type { Role } from "@/lib/roles";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: Role;
      /** Password fingerprint; a reset makes older sessions invalid. */
      pwd?: string;
      /** Sign-in time (ms); sessions older than a forced sign-out are refused. */
      since?: number;
      /** Signed in with an authenticator or backup code (super admins, lib/two-step.ts). */
      mfa?: boolean;
    };
  }

  interface User {
    id: string;
    email: string;
    name: string;
    role: Role;
    pwd?: string;
    mfa?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    pwd?: string;
    since?: number;
    mfa?: boolean;
  }
}
