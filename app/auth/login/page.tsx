"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
<<<<<<< HEAD
import { getSession } from 'next-auth/react';
=======
import { useRouter } from "next/navigation";
>>>>>>> d0a6943d1753b6095b83b32e20bbda646d18c107
import { Coffee } from 'lucide-react';
import { homeForRole, normalizeRole } from '@/lib/roles';

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

<<<<<<< HEAD
      if (!result?.ok || result.error) {
        setError("Invalid email or password");
      } else {
        const session = await getSession();
        const role = normalizeRole(session?.user?.role);
        if (!session?.user?.id || !role) {
          setError("Unable to confirm your session. Please sign in again.");
          return;
        }
        window.location.replace(homeForRole(role));
=======
      if (result?.error || !result?.ok) {
        const errors: Record<string, string> = {
          AccountDisabled: 'Your account is disabled. Contact the platform owner.',
          RestaurantPending: 'Your restaurant is awaiting approval. Contact the platform owner.',
          RestaurantSuspended: 'Your restaurant access is suspended. Contact the platform owner.',
          WorkspaceUnavailable: 'Your restaurant workspace is unavailable. Please contact the platform owner.',
        };
        setError(errors[result?.error ?? ''] ?? 'Invalid email or password');
      } else {
        router.replace('/');
        router.refresh();
>>>>>>> d0a6943d1753b6095b83b32e20bbda646d18c107
      }
    } catch {
      setError("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-workspace admin-auth" data-theme="dark">
      <div className="admin-auth-card bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
        <div className="text-center mb-8">
          <span className="admin-auth-logo"><Coffee size={30} /></span>
          <span className="admin-eyebrow">THE BEAN HAVEN · STAFF WORKSPACE</span>
          <h1 className="admin-auth-title">Welcome back.</h1>
          <p className="text-gray-600 mt-2">A fresh start for another good day.</p>
        </div>

        <form onSubmit={handleSubmit} className="admin-auth-form space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              placeholder="admin@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-amber-900 text-white py-3 rounded-lg hover:bg-amber-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-gray-600">
            Ask an admin to create your account.
          </p>
        </div>
      </div>
    </div>
  );
}
