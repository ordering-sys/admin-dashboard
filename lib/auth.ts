import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
import { normalizeRole } from "@/lib/roles";
import { passwordStamp } from "@/lib/password-stamp";
import { requestHost, restaurantForAdminHost } from "@/lib/admin-domains";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        // Query admin user from Supabase
        const { data: user, error } = await supabase
          .from("admin_users")
          .select("*")
          .eq("email", credentials.email.trim().toLowerCase())
          .single();

        if (error || !user) {
          return null;
        }

        const role = normalizeRole(user.role);
        if (!role) {
          return null;
        }

        // Verify password
        const isValid = await bcrypt.compare(credentials.password, user.password_hash);
        
        if (!isValid) {
          return null;
        }

        // Report account restrictions only after verifying the password.
        if (user.active === false) {
          // Tell the owner why, using the reason the platform owner gave when disabling the account.
          const { data: log } = await supabase.from('platform_audit_logs').select('reason').eq('entity', 'accounts').eq('record_id', user.id)
            .eq('after_data->>active', 'false').order('created_at', { ascending: false }).limit(1).maybeSingle();
          const reason = typeof log?.reason === 'string' ? log.reason.trim().slice(0, 200) : '';
          throw new Error(reason ? `AccountDisabled:${encodeURIComponent(reason)}` : 'AccountDisabled');
        }
        // A restaurant's own admin address only lets that restaurant's staff in; super admins use the main domain.
        const domainRestaurant = await restaurantForAdminHost(requestHost(req?.headers));
        if (domainRestaurant && (user.role === 'super_admin' || user.restaurant_id !== domainRestaurant)) return null;
        if (user.role !== 'super_admin' && user.restaurant_id) {
          const { data: restaurant, error: restaurantError } = await supabase.from('platform_restaurants').select('status, operations_enabled').eq('id', user.restaurant_id).maybeSingle();
          if (restaurantError || !restaurant) throw new Error('WorkspaceUnavailable');
          if (restaurant.status === 'pending') throw new Error('RestaurantPending');
          if (restaurant.status === 'suspended') throw new Error('RestaurantSuspended');
          if (restaurant.status !== 'active') throw new Error('WorkspaceUnavailable');
          // An approved account can sign in while setup is pending. Page and
          // mutation guards still block access to shared restaurant data.
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role,
          pwd: passwordStamp(user.password_hash),
        };
      }
    })
  ],
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/auth/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.pwd = user.pwd;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role;
        session.user.pwd = token.pwd;
      }
      return session;
    }
  }
};
