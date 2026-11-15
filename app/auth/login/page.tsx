"use client";

import { useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { AlertCircle, Coffee } from 'lucide-react';

function emailError(value: string) {
  if (!value.trim()) return 'Enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return 'Enter a valid email address.';
  return '';
}

function passwordError(value: string) {
  return value.trim() ? '' : 'Enter your password.';
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();
    setEmail(cleanEmail);
    setPassword(cleanPassword);
    const nextErrors = { email: emailError(cleanEmail), password: passwordError(cleanPassword) };
    setFieldErrors(nextErrors);
    setAuthError('');
    if (nextErrors.email || nextErrors.password) {
      (nextErrors.email ? emailRef : passwordRef).current?.focus();
      return;
    }
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email: cleanEmail,
        password: cleanPassword,
        redirect: false,
      });

      if (result?.error || !result?.ok) {
        const errors: Record<string, string> = {
          AccountDisabled: 'Your account is disabled. Contact the platform owner.',
          RestaurantPending: 'Your restaurant is awaiting approval. Contact the platform owner.',
          RestaurantSuspended: 'Your restaurant access is suspended. Contact the platform owner.',
          WorkspaceUnavailable: 'Your restaurant workspace is unavailable. Please contact the platform owner.',
        };
        setAuthError(errors[result?.error ?? ''] ?? 'Invalid email or password.');
      } else {
        // Start a fresh document so pages cached for a previous account cannot
        // appear after switching restaurant accounts in the same browser.
        window.location.replace('/');
      }
    } catch {
      setAuthError("An error occurred. Please try again.");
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

        <form onSubmit={handleSubmit} noValidate className="admin-auth-form flex flex-col gap-5">
          {authError && <div id="auth-error" role="alert" className="admin-auth-banner"><AlertCircle size={18} aria-hidden="true" /><p>{authError}</p></div>}
          <div className="admin-auth-field">
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              Email
            </label>
            <input
              ref={emailRef}
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => {
                const value = e.target.value;
                setEmail(value);
                if (fieldErrors.email) setFieldErrors(current => ({ ...current, email: emailError(value) }));
                if (authError) setAuthError('');
              }}
              onBlur={() => {
                const cleanEmail = email.trim();
                setEmail(cleanEmail);
                setFieldErrors(current => ({ ...current, email: emailError(cleanEmail) }));
              }}
              required
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'email-error' : undefined}
              className={`admin-auth-input w-full px-4 py-2 border rounded-lg${fieldErrors.email ? ' is-invalid' : ''}`}
              placeholder="admin@example.com"
            />
            {fieldErrors.email && <p id="email-error" role="alert" className="admin-auth-error"><AlertCircle size={15} aria-hidden="true" />{fieldErrors.email}</p>}
          </div>

          <div className="admin-auth-field">
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <input
              ref={passwordRef}
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                const value = e.target.value;
                setPassword(value);
                if (fieldErrors.password) setFieldErrors(current => ({ ...current, password: passwordError(value) }));
                if (authError) setAuthError('');
              }}
              onBlur={() => {
                const cleanPassword = password.trim();
                setPassword(cleanPassword);
                setFieldErrors(current => ({ ...current, password: passwordError(cleanPassword) }));
              }}
              required
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              className={`admin-auth-input w-full px-4 py-2 border rounded-lg${fieldErrors.password ? ' is-invalid' : ''}`}
              placeholder="••••••••"
            />
            {fieldErrors.password && <p id="password-error" role="alert" className="admin-auth-error"><AlertCircle size={15} aria-hidden="true" />{fieldErrors.password}</p>}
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
