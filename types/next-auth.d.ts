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
    };
  }

  interface User {
    id: string;
    email: string;
    name: string;
    role: Role;
    pwd?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    pwd?: string;
  }
}
