import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Globe,
  Info,
  KeyRound,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CURRENCY_CODES,
  CURRENCIES,
  LANGUAGE_OPTIONS,
  getTranslations,
} from '../data/i18n';
import {
  TIMEZONE_OPTIONS,
  loginWithEmail,
  registerWithEmail,
  sendPasswordReset,
  signInWithGooglePopup,
} from '../lib/firebase';
import {
  COUNTRIES_CATALOG,
  getCountryMeta,
  isValidInternationalPhone,
  normalizeInternationalPhone,
} from '../lib/global';
import { AgeEligibilityGroup, CurrencyCode, LanguageCode } from '../types';

export interface PendingOnboardingPrefs {
  country: string;
  language: LanguageCode;
  currency: CurrencyCode;
  timezone: string;
  phoneNumber: string;
  ageGroup: AgeEligibilityGroup;
}

export const PENDING_ONBOARDING_STORAGE_KEY = 'koraa_pending_onboarding_v1';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  language?: LanguageCode;
  onStageOnboardingPrefs?: (prefs: PendingOnboardingPrefs) => void;
  onOpenLegalDrafts?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  language = 'en',
  onStageOnboardingPrefs,
  onOpenLegalDrafts,
}) => {
  const t = getTranslations(language);
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState('Nigeria');
  const [nationalPhone, setNationalPhone] = useState('');
  const [prefLang, setPrefLang] = useState<LanguageCode>(language);
  const [prefCurrency, setPrefCurrency] = useState<CurrencyCode>('NGN');
  const [timezone, setTimezone] = useState('Africa/Lagos');
  const [ageGroup, setAgeGroup] = useState<AgeEligibilityGroup>('18_plus');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [providerHint, setProviderHint] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const selectedMeta = getCountryMeta(country) || COUNTRIES_CATALOG[0];
  const fullPhone = nationalPhone.trim()
    ? normalizeInternationalPhone(selectedMeta.dialCode, nationalPhone)
    : '';

  const handleSelectCountry = (nextCountry: string) => {
    setCountry(nextCountry);
    const meta = getCountryMeta(nextCountry);
    if (meta) {
      setPrefCurrency(meta.defaultCurrency);
      setPrefLang(meta.defaultLanguage);
      setTimezone(meta.defaultTimezone);
    }
  };

  const persistPendingOnboarding = (): boolean => {
    if (fullPhone && !isValidInternationalPhone(fullPhone)) {
      setErrorMsg(
        `Invalid international phone format. Enter 7-15 digits after ${selectedMeta.dialCode}.`
      );
      return false;
    }
    const staged: PendingOnboardingPrefs = {
      country,
      language: prefLang,
      currency: prefCurrency,
      timezone,
      phoneNumber: fullPhone,
      ageGroup,
    };
    try {
      window.localStorage.setItem(PENDING_ONBOARDING_STORAGE_KEY, JSON.stringify(staged));
    } catch {
      // Non-blocking storage fallback
    }
    if (onStageOnboardingPrefs) {
      onStageOnboardingPrefs(staged);
    }
    return true;
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setProviderHint(false);
    if (!persistPendingOnboarding()) return;
    setLoading(true);
    try {
      await signInWithGooglePopup();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setProviderHint(false);

    if (mode === 'reset') {
      if (!email.trim()) {
        setErrorMsg('Enter your account email address to receive a password reset link.');
        return;
      }
      setLoading(true);
      try {
        await sendPasswordReset(email);
        setSuccessMsg(
          `Password recovery email requested for ${email.trim()}. Check your inbox and spam folder, or sign in with Google if your account uses Google Sign-In.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to send recovery email.';
        if (msg.includes('operation-not-allowed')) {
          setProviderHint(true);
          setErrorMsg(
            'Email/Password recovery requires the Email/Password provider in Firebase Console, or use Google Sign-In above.'
          );
        } else {
          setErrorMsg(msg);
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'register' && !persistPendingOnboarding()) return;
    setLoading(true);
    try {
      if (mode === 'register') {
        await registerWithEmail(email, password, displayName);
        setSuccessMsg(
          'Account created! A verification email was sent to your inbox. Please verify your email, then return and click Refresh Verification Status.'
        );
      } else {
        await loginWithEmail(email, password);
        onClose();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setProviderHint(true);
        setErrorMsg(
          'Email/Password login is not enabled yet in this Firebase project. Use Google Sign-In above for instant access, or enable Email/Password in Firebase Console.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-3 md:p-4 overflow-y-auto">
      <div className="w-full max-w-lg koraa-surface rounded-2xl p-5 md:p-6 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50">
              {mode === 'reset'
                ? 'Recover Koraa Account'
                : mode === 'login'
                ? t.signInCta
                : 'Create Global Koraa Account'}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Open worldwide · Multi-currency · Multi-language · Mobile-first
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Instant Verified Google Sign-In */}
        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <LogIn className="w-4 h-4" />
          <span>Continue with Google (Instant Verified)</span>
        </button>

        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
          <span className="flex-1 h-px bg-zinc-200 dark:bg-white/10" />
          <span>or use email &amp; password</span>
          <span className="flex-1 h-px bg-zinc-200 dark:bg-white/10" />
        </div>

        {/* Mode Switcher */}
        {mode === 'reset' ? (
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl koraa-inset">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold ${
                mode === 'login'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {t.signInCta}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold ${
                mode === 'register'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              Register Worldwide
            </button>
          </div>
        )}

        <form onSubmit={handleEmailSubmit} className="space-y-3">
          {mode === 'register' && (
            <>
              <input
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Full name or creator name"
                className="w-full min-h-[44px] rounded-xl koraa-inset px-3.5 text-sm text-zinc-950 dark:text-zinc-100"
              />

              {/* International Country, Phone, Language, Currency, Timezone & Age */}
              <div className="rounded-xl koraa-inset p-3.5 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Country, Language, Currency &amp; Time Zone</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1 text-[11px]">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Country (Open Worldwide)
                    </span>
                    <select
                      aria-label="Registration country"
                      value={country}
                      onChange={(e) => handleSelectCountry(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg bg-white dark:bg-[#11151E] border border-zinc-200 dark:border-white/10 px-2.5 text-xs font-medium text-zinc-950 dark:text-zinc-100"
                    >
                      {COUNTRIES_CATALOG.map((c) => (
                        <option key={c.iso2} value={c.name}>
                          {c.flag} {c.name} ({c.dialCode})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 text-[11px]">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      International Phone (Optional, Private)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="min-h-[40px] px-2.5 rounded-lg bg-white dark:bg-[#11151E] border border-zinc-200 dark:border-white/10 inline-flex items-center text-xs font-mono-tabular text-zinc-700 dark:text-zinc-300 shrink-0">
                        {selectedMeta.dialCode}
                      </span>
                      <input
                        type="tel"
                        inputMode="tel"
                        maxLength={18}
                        value={nationalPhone}
                        onChange={(e) => setNationalPhone(e.target.value)}
                        placeholder="801 234 5678"
                        className="w-full min-h-[40px] rounded-lg bg-white dark:bg-[#11151E] border border-zinc-200 dark:border-white/10 px-2.5 text-xs text-zinc-950 dark:text-zinc-100"
                      />
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1 text-[11px]">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Preferred Language
                    </span>
                    <select
                      aria-label="Registration language"
                      value={prefLang}
                      onChange={(e) => setPrefLang(e.target.value as LanguageCode)}
                      className="w-full min-h-[40px] rounded-lg bg-white dark:bg-[#11151E] border border-zinc-200 dark:border-white/10 px-2.5 text-xs font-medium text-zinc-950 dark:text-zinc-100"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.nativeLabel} · {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 text-[11px]">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Preferred Currency
                    </span>
                    <select
                      aria-label="Registration currency"
                      value={prefCurrency}
                      onChange={(e) => setPrefCurrency(e.target.value as CurrencyCode)}
                      className="w-full min-h-[40px] rounded-lg bg-white dark:bg-[#11151E] border border-zinc-200 dark:border-white/10 px-2.5 text-xs font-medium text-zinc-950 dark:text-zinc-100"
                    >
                      {CURRENCY_CODES.map((code) => (
                        <option key={code} value={code}>
                          {code} ({CURRENCIES[code].symbol}) · {CURRENCIES[code].name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1 text-[11px]">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Time Zone
                    </span>
                    <select
                      aria-label="Registration timezone"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg bg-white dark:bg-[#11151E] border border-zinc-200 dark:border-white/10 px-2.5 text-xs font-medium text-zinc-950 dark:text-zinc-100"
                    >
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz.value} value={tz.value}>
                          {tz.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 text-[11px]">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      <span>Age Eligibility (13+ Required)</span>
                    </span>
                    <select
                      aria-label="Age eligibility group"
                      value={ageGroup}
                      onChange={(e) => setAgeGroup(e.target.value as AgeEligibilityGroup)}
                      className="w-full min-h-[40px] rounded-lg bg-white dark:bg-[#11151E] border border-zinc-200 dark:border-white/10 px-2.5 text-xs font-medium text-zinc-950 dark:text-zinc-100"
                    >
                      <option value="18_plus">18+ Adult Account</option>
                      <option value="13_17">13–17 Youth Protected (Restricted Ads)</option>
                    </select>
                  </label>
                </div>
              </div>
            </>
          )}

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full min-h-[44px] rounded-xl koraa-inset px-3.5 text-sm text-zinc-950 dark:text-zinc-100"
          />

          {mode !== 'reset' && (
            <div className="space-y-1.5">
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 6 characters)"
                className="w-full min-h-[44px] rounded-xl koraa-inset px-3.5 text-sm text-zinc-950 dark:text-zinc-100"
              />
              {mode === 'login' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline min-h-[32px] px-1"
                  >
                    Forgot password? Recover account
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] rounded-xl border border-stone-300 dark:border-slate-700 bg-stone-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            {mode === 'reset' ? (
              <KeyRound className="w-4 h-4" />
            ) : mode === 'register' ? (
              <UserPlus className="w-4 h-4" />
            ) : (
              <Mail className="w-4 h-4" />
            )}
            <span>
              {loading
                ? 'Processing...'
                : mode === 'reset'
                ? 'Send Password Reset Email'
                : mode === 'register'
                ? 'Create Account with Email'
                : 'Sign In with Email'}
            </span>
          </button>
        </form>

        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 text-center leading-relaxed">
          Koraa welcomes users aged 13+ (with minor ad &amp; privacy protections for 13–17). By signing in, you acknowledge our{' '}
          {onOpenLegalDrafts ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegalDrafts();
              }}
              className="underline font-semibold text-emerald-700 dark:text-emerald-400"
            >
              Community Guidelines &amp; Draft Legal Terms
            </button>
          ) : (
            <span>Community Guidelines &amp; Draft Legal Terms</span>
          )}
          .
        </p>

        {errorMsg && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs text-rose-800 dark:text-rose-200 space-y-1.5">
            <p>{errorMsg}</p>
            {providerHint && (
              <p className="text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  To enable Email/Password: Open Firebase Console → Authentication → Sign-in method → Enable Email/Password.
                </span>
              </p>
            )}
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};
