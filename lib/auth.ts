import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
import { normalizeRole } from "@/lib/roles";
import { passwordStamp } from "@/lib/password-stamp";
import { isStaffLocked } from "@/lib/plan-lock";
import { requestHost, restaurantForAdminHost } from "@/lib/admin-domains";
import { checkLogin, loginClientIp, recordLoginFailure, recordLoginSuccess } from "@/lib/login-limit";
import { twoStepEnabled, spendSecondStep } from "@/lib/two-step";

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
        password: { label: "Password", type: "password" },
        // Authenticator or backup code; only super admins who have set up two-step sign-in need it.
        code: { label: "Code", type: "text" }
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        // Before any lookup, so every email gets the same answer and a blocked caller costs no bcrypt work.
        // Only wrong passwords count (lib/login-limit.ts), so people sharing a shop's Wi-Fi don't block each other.
        const ip = loginClientIp(req?.headers);
        const gate = await checkLogin(credentials.email, ip);
        if (gate.blocked) {
          throw new Error(`TooManyAttempts:${gate.retryMinutes}`);
        }

        // Query admin user from Supabase
        const { data: user, error } = await supabase
          .from("admin_users")
          .select("*")
          .eq("email", credentials.email.trim().toLowerCase())
          .single();

        if (error || !user) {
          // Count only "no such email" (PGRST116), never a database outage, so real users aren't blocked by one.
          if (!user && (!error || error.code === 'PGRST116')) await recordLoginFailure(credentials.email, ip);
          return null;
        }

        const role = normalizeRole(user.role);
        if (!role) {
          return null;
        }

        // Verify password
        const isValid = await bcrypt.compare(credentials.password, user.password_hash);

        if (!isValid) {
          await recordLoginFailure(credentials.email, ip);
          return null;
        }
        // Super admins with an authenticator: the password alone is not enough.
        // A wrong code counts like a wrong password, so codes can't be guessed either.
        const secondStep = twoStepEnabled(user);
        if (secondStep) {
          const code = String(credentials.code ?? '').trim();
          if (!code) throw new Error('TwoStepRequired');
          if (!await spendSecondStep(supabase, user, code)) {
            await recordLoginFailure(credentials.email, ip);
            throw new Error('TwoStepInvalid');
          }
        }
        // Right password: clear this person's own wrong tries here and trust this network for them.
        await recordLoginSuccess(credentials.email, ip);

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
          if (restaurant.status === 'suspended') {
            // Tell the owner why, using the reason the platform owner gave when suspending the restaurant.
            const { data: log } = await supabase.from('platform_audit_logs').select('reason').eq('entity', 'clients').eq('record_id', user.restaurant_id)
              .eq('after_data->>status', 'suspended').order('created_at', { ascending: false }).limit(1).maybeSingle();
            const reason = typeof log?.reason === 'string' ? log.reason.trim().slice(0, 200) : '';
            throw new Error(reason ? `RestaurantSuspended:${encodeURIComponent(reason)}` : 'RestaurantSuspended');
          }
          if (restaurant.status !== 'active') throw new Error('WorkspaceUnavailable');
          if (restaurant.operations_enabled && await isStaffLocked(user.id, user.role, user.restaurant_id)) throw new Error('PlanStaffLimit');
          // An approved account can sign in while setup is pending. Page and
          // mutation guards still block access to shared restaurant data.
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role,
          pwd: passwordStamp(user.password_hash),
          mfa: secondStep,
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
        token.mfa = user.mfa === true;
        // When this sign-in happened; a forced sign-out ends sessions that started before it.
        token.since = Date.now();
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role;
        session.user.pwd = token.pwd;
        session.user.since = token.since;
        session.user.mfa = token.mfa === true;
      }
      return session;
    }
  }
};
