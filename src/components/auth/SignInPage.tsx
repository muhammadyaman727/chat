import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Eye, EyeOff, Loader2, Moon, Sun } from 'lucide-react';
import { useBot } from '../../context/BotContext';
import {
  EMAIL_PATTERN,
  MAX_FULL_NAME_LENGTH,
  MIN_FULL_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validateFullName,
  validatePassword,
} from '../../services/auth';
import { BotLogo } from '../common/BotLogo';
import { GoogleGlyph } from '../common/GoogleGlyph';

type AuthMode = 'signin' | 'signup';

export function SignInPage() {
  const {
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    authLoading,
    resolvedTheme,
    updateSettings,
  } = useBot();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = submitting || authLoading;
  const trimmedFullName = fullName.trim();
  const isFullNameValid =
    trimmedFullName.length >= MIN_FULL_NAME_LENGTH && trimmedFullName.length <= MAX_FULL_NAME_LENGTH;
  const trimmedEmail = email.trim().toLowerCase();
  const isEmailValid = EMAIL_PATTERN.test(trimmedEmail);
  const isPasswordValid = password.length >= MIN_PASSWORD_LENGTH;

  const handleModeSwitch = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    if (mode === 'signup' || trimmedFullName.length > 0) {
      const nameError = validateFullName(trimmedFullName);
      if (nameError) {
        setError(nameError);
        return;
      }
    }

    const emailError = validateEmail(trimmedEmail);
    if (emailError) {
      setError(emailError);
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(trimmedEmail, password, trimmedFullName);
      } else {
        await signInWithEmail(trimmedEmail, password, trimmedFullName || undefined);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === 'signup'
          ? 'Unable to create account.'
          : 'Unable to sign in.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleTheme = () => {
    updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' });
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-[#DCEEFF] dark:bg-[#212121] text-neutral-950 dark:text-white">
      <header className="w-full h-14 px-4 sm:px-6 flex items-center justify-between shrink-0">
        <BotLogo size={26} />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
          className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-neutral-700 hover:text-neutral-950 hover:bg-white/60 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="w-[18px] h-[18px]" />
          ) : (
            <Moon className="w-[18px] h-[18px]" />
          )}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6">
        <motion.section
          initial={{ opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          aria-labelledby="signin-heading"
          className="w-full max-w-md rounded-2xl bg-white/95 dark:bg-[#262626] border border-neutral-200/80 dark:border-neutral-800 shadow-[0_12px_36px_rgba(15,23,42,0.08)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.45)] p-6 sm:p-7 space-y-5"
        >
          <div className="flex flex-col items-center text-center space-y-2.5">
            <BotLogo size={38} showWordmark={false} />
            <div>
              <h1
                id="signin-heading"
                className="font-display text-xl font-semibold tracking-tight text-neutral-950 dark:text-white"
              >
                {mode === 'signup' ? 'Create your CHAT account' : 'Welcome to CHAT'}
              </h1>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {mode === 'signup'
                  ? 'Enter your full name, email, and password to get started'
                  : 'Enter your details or continue with Google'}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 leading-relaxed"
            >
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleEmailSubmit(e)} noValidate className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="signin-fullname"
                  className="block text-xs font-medium text-neutral-800 dark:text-neutral-200"
                >
                  Full Name
                </label>
                {trimmedFullName.length > 0 && isFullNameValid && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400">
                    <Check className="w-3 h-3" />
                    <span>Valid</span>
                  </span>
                )}
              </div>
              <input
                id="signin-fullname"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (error) setError(null);
                }}
                autoComplete="name"
                maxLength={MAX_FULL_NAME_LENGTH}
                disabled={busy}
                placeholder="Enter your full name"
                className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-[#1B1B1B] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="signin-email"
                  className="block text-xs font-medium text-neutral-800 dark:text-neutral-200"
                >
                  Email
                </label>
                {trimmedEmail.length > 0 && isEmailValid && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400">
                    <Check className="w-3 h-3" />
                    <span>Valid</span>
                  </span>
                )}
              </div>
              <input
                id="signin-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={160}
                disabled={busy}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-[#1B1B1B] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="signin-password"
                  className="block text-xs font-medium text-neutral-800 dark:text-neutral-200"
                >
                  Password
                </label>
                {password.length > 0 && isPasswordValid && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400">
                    <Check className="w-3 h-3" />
                    <span>Valid</span>
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  id="signin-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  maxLength={128}
                  disabled={busy}
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-white dark:bg-[#1B1B1B] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-sm font-medium text-white transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
              <span>Continue</span>
            </button>

            <p className="text-center text-xs text-neutral-500 dark:text-neutral-400">
              {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                disabled={busy}
                onClick={() => handleModeSwitch(mode === 'signin' ? 'signup' : 'signin')}
                className="font-medium text-sky-600 dark:text-sky-400 hover:underline focus-visible:outline-none focus-visible:underline disabled:opacity-60"
              >
                {mode === 'signin' ? 'Create one' : 'Use existing account'}
              </button>
            </p>
          </form>

          <div className="relative flex items-center py-0.5">
            <div className="flex-1 border-t border-neutral-200/80 dark:border-neutral-800" />
            <span className="px-3 text-[11px] text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
              or
            </span>
            <div className="flex-1 border-t border-neutral-200/80 dark:border-neutral-800" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogleSignIn()}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E1E1E] hover:bg-neutral-50 dark:hover:bg-[#2C2C2C] text-sm font-medium text-neutral-950 dark:text-white transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin text-sky-500 shrink-0" />
            ) : (
              <GoogleGlyph className="w-4 h-4 shrink-0" />
            )}
            <span>Continue with Google</span>
          </button>
        </motion.section>
      </main>
    </div>
  );
}
