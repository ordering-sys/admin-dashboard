"use client";

import { useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { AlertCircle, Coffee } from 'lucide-react';
import { useI18n } from "@/components/LanguageProvider";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { LegalLinks } from "@/components/LegalLinks";
import { PasswordInput } from "@/components/PasswordInput";
import type { Bilingual } from "@/lib/i18n";

// Errors are kept as keys and translated when shown, so switching language also updates them.
const MESSAGES = {
  emailRequired: { en: 'Enter your email address.', km: 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលរបស់អ្នក។' },
  emailInvalid: { en: 'Enter a valid email address.', km: 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលឱ្យបានត្រឹមត្រូវ។' },
  passwordRequired: { en: 'Enter your password.', km: 'សូមបញ្ចូលពាក្យសម្ងាត់របស់អ្នក។' },
  AccountDisabled: { en: 'Your account is disabled. Contact the platform owner.', km: 'គណនីរបស់អ្នកត្រូវបានបិទ។ សូមទាក់ទងម្ចាស់ប្រព័ន្ធ។' },
  RestaurantPending: { en: 'Your restaurant is awaiting approval. Contact the platform owner.', km: 'ភោជនីយដ្ឋានរបស់អ្នកកំពុងរង់ចាំការអនុម័ត។ សូមទាក់ទងម្ចាស់ប្រព័ន្ធ។' },
  RestaurantSuspended: { en: 'Your restaurant access is suspended. Contact the platform owner.', km: 'ការចូលប្រើភោជនីយដ្ឋានរបស់អ្នកត្រូវបានផ្អាក។ សូមទាក់ទងម្ចាស់ប្រព័ន្ធ។' },
  WorkspaceUnavailable: { en: 'Your restaurant workspace is unavailable. Please contact the platform owner.', km: 'កន្លែងធ្វើការរបស់ភោជនីយដ្ឋានអ្នកមិនអាចប្រើបានទេ។ សូមទាក់ទងម្ចាស់ប្រព័ន្ធ។' },
  PlanStaffLimit: { en: 'Your account is paused because the restaurant’s plan allows fewer staff. Please contact your restaurant owner.', km: 'គណនីរបស់អ្នកត្រូវបានផ្អាក ព្រោះគម្រោងរបស់ភោជនីយដ្ឋានអនុញ្ញាតបុគ្គលិកតិចជាងនេះ។ សូមទាក់ទងម្ចាស់ភោជនីយដ្ឋាន។' },
  TooManyAttempts: { en: 'Too many wrong passwords. Please wait, then try again.', km: 'ពាក្យសម្ងាត់ខុសច្រើនដងពេក។ សូមរង់ចាំ រួចព្យាយាមម្តងទៀត។' },
  TwoStepRequired: { en: 'Enter the 6-digit code from your authenticator app.', km: 'សូមបញ្ចូលលេខកូដ 6 ខ្ទង់ពីកម្មវិធីផ្ទៀងផ្ទាត់របស់អ្នក។' },
  TwoStepInvalid: { en: 'That code is not right, or was already used. Try the newest code or a backup code.', km: 'លេខកូដនោះមិនត្រឹមត្រូវ ឬបានប្រើរួចហើយ។ សូមសាកលេខកូដថ្មីបំផុត ឬលេខកូដបម្រុង។' },
  invalidCredentials: { en: 'Invalid email or password.', km: 'អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។' },
  unexpected: { en: 'An error occurred. Please try again.', km: 'មានបញ្ហាកើតឡើង។ សូមព្យាយាមម្តងទៀត។' },
} satisfies Record<string, Bilingual>;

type MessageKey = keyof typeof MESSAGES;
const AUTH_ERRORS: readonly MessageKey[] = ['TwoStepRequired', 'TwoStepInvalid', 'TooManyAttempts', 'PlanStaffLimit', 'AccountDisabled', 'RestaurantPending', 'RestaurantSuspended', 'WorkspaceUnavailable'];

function emailError(value: string): MessageKey | '' {
  if (!value.trim()) return 'emailRequired';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return 'emailInvalid';
  return '';
}

function passwordError(value: string): MessageKey | '' {
  return value.trim() ? '' : 'passwordRequired';
}

export default function LoginPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email: MessageKey | ''; password: MessageKey | '' }>({ email: '', password: '' });
  const [authError, setAuthError] = useState<MessageKey | ''>('');
  // Reason the platform owner gave when disabling this account, shown to the owner.
  const [authReason, setAuthReason] = useState('');
  // Minutes until a sign-in block ends, so a blocked person knows how long to wait.
  const [waitMinutes, setWaitMinutes] = useState(0);
  const [loading, setLoading] = useState(false);
  // Super admins with an authenticator: shown after the password is accepted.
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState("");
  const codeRef = useRef<HTMLInputElement>(null);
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
    setAuthReason('');
    if (nextErrors.email || nextErrors.password) {
      (nextErrors.email ? emailRef : passwordRef).current?.focus();
      return;
    }
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email: cleanEmail,
        password: cleanPassword,
        code: needCode ? code.trim() : '',
        redirect: false,
      });

      if (result?.error || !result?.ok) {
        const [rawCode, rawReason] = (result?.error ?? '').split(':');
        const code = rawCode as MessageKey | undefined;
        let reason = '';
        try { reason = rawReason ? decodeURIComponent(rawReason) : ''; } catch { reason = ''; }
        setAuthReason(code === 'AccountDisabled' || code === 'RestaurantSuspended' ? reason : '');
        const minutes = Number(rawReason);
        setWaitMinutes(code === 'TooManyAttempts' && Number.isInteger(minutes) && minutes > 0 && minutes <= 1440 ? minutes : 0);
        setAuthError(code && AUTH_ERRORS.includes(code) ? code : 'invalidCredentials');
        if (code === 'TwoStepRequired' || code === 'TwoStepInvalid') {
          setNeedCode(true);
          setCode('');
          window.setTimeout(() => codeRef.current?.focus(), 0);
        }
      } else {
        // Start a fresh document so pages cached for a previous account cannot
        // appear after switching restaurant accounts in the same browser.
        window.location.replace('/');
      }
    } catch {
      setAuthError('unexpected');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-workspace admin-auth" data-theme="dark">
      <div className="admin-auth-card bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
        <div className="mb-4 flex justify-end"><LanguageSwitch /></div>
        <div className="text-center mb-8">
          <span className="admin-auth-logo"><Coffee size={30} /></span>
          <span className="admin-eyebrow">{t('The Bean Haven · Staff workspace', 'The Bean Haven · កន្លែងធ្វើការបុគ្គលិក')}</span>
          <h1 className="admin-auth-title">{t('Welcome back.', 'សូមស្វាគមន៍ការត្រឡប់មកវិញ។')}</h1>
          <p className="text-gray-600 mt-2">{t('A fresh start for another good day.', 'ការចាប់ផ្តើមថ្មីសម្រាប់ថ្ងៃល្អមួយទៀត។')}</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="admin-auth-form flex flex-col gap-5">
          {authError && <div id="auth-error" role="alert" className="admin-auth-banner"><AlertCircle size={18} aria-hidden="true" /><div><p>{authError === 'TooManyAttempts' && waitMinutes
            ? t(`Too many wrong passwords. Try again in ${waitMinutes} ${waitMinutes === 1 ? 'minute' : 'minutes'}.`, `ពាក្យសម្ងាត់ខុសច្រើនដងពេក។ សូមព្យាយាមម្តងទៀតក្នុងរយៈពេល ${waitMinutes} នាទី។`)
            : t(MESSAGES[authError])}</p>
          {authError === 'TooManyAttempts' && <p className="admin-auth-reason">{t('Need to get in sooner? Ask the platform owner to unblock you.', 'ត្រូវការចូលលឿនជាងនេះ? សូមស្នើម្ចាស់ប្រព័ន្ធឱ្យដោះការរារាំងអ្នក។')}</p>}
          {authReason && <p className="admin-auth-reason"><strong>{t('Reason:', 'មូលហេតុ៖')}</strong> {authReason}</p>}</div></div>}
          <div className="admin-auth-field">
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              {t('Email', 'អ៊ីមែល')}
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
            {fieldErrors.email && <p id="email-error" role="alert" className="admin-auth-error"><AlertCircle size={15} aria-hidden="true" />{t(MESSAGES[fieldErrors.email])}</p>}
          </div>

          <div className="admin-auth-field">
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              {t('Password', 'ពាក្យសម្ងាត់')}
            </label>
            <PasswordInput
              ref={passwordRef}
              id="password"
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
            {fieldErrors.password && <p id="password-error" role="alert" className="admin-auth-error"><AlertCircle size={15} aria-hidden="true" />{t(MESSAGES[fieldErrors.password])}</p>}
          </div>

          {needCode && <div className="admin-auth-field">
            <label htmlFor="code" className="block text-sm font-medium text-gray-700 mb-2">
              {t('Authenticator or backup code', 'លេខកូដពីកម្មវិធីផ្ទៀងផ្ទាត់ ឬលេខកូដបម្រុង')}
            </label>
            <input
              ref={codeRef}
              id="code"
              type="text"
              inputMode="text"
              autoComplete="one-time-code"
              maxLength={12}
              value={code}
              onChange={(e) => { setCode(e.target.value); if (authError) setAuthError(''); }}
              className="admin-auth-input w-full px-4 py-2 border rounded-lg tracking-widest"
              placeholder="123456"
            />
          </div>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-amber-900 text-white py-3 rounded-lg hover:bg-amber-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            {loading ? t('Signing in...', 'កំពុងចូល...') : t('Sign In', 'ចូល')}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-gray-600">
            {t('Ask an admin to create your account.', 'សូមស្នើអ្នកគ្រប់គ្រងឱ្យបង្កើតគណនីសម្រាប់អ្នក។')}
          </p>
          <LegalLinks variant="links" className="mt-3 text-sm text-gray-600" />
        </div>
      </div>
    </div>
  );
}
