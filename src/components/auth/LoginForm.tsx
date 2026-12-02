/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Mail, AlertCircle, ArrowRight, Sparkles, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GoogleIcon } from '../common/GoogleIcon';

interface LoginFormProps {
  onSuccess?: () => void;
  onSwitchToSignup?: () => void;
  onSwitchToForgotPassword?: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onSwitchToSignup,
  onSwitchToForgotPassword,
}) => {
  const { signIn, signInWithGoogle, loginAsDemoUser, isConfigured, configError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isConfigured) {
      setErrorMessage(
        configError ||
          'Supabase credentials are not properly configured. Please check VITE_SUPABASE_ANON_KEY in .env.'
      );
      return;
    }

    if (!email || !password) {
      setErrorMessage('Please fill in both email and password.');
      return;
    }

    setIsLoading(true);
    const { error } = await signIn(email, password);
    setIsLoading(false);

    if (error) {
      // Map raw API key errors to user-friendly action items
      if (error.message?.includes('Invalid API key') || error.message?.includes('apiKey')) {
        setErrorMessage(
          'Supabase reports "Invalid API key". Please ensure VITE_SUPABASE_ANON_KEY in .env is your public anon key (starts with "eyJhbGci..."), not a secret key or URL.'
        );
      } else {
        setErrorMessage(error.message || 'Failed to authenticate. Please check your credentials.');
      }
    } else {
      if (onSuccess) onSuccess();
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);

    if (!isConfigured) {
      setErrorMessage(
        configError ||
          'Supabase credentials are not properly configured. Please check VITE_SUPABASE_ANON_KEY in .env.'
      );
      return;
    }

    setIsGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        if (error.message?.includes('Invalid API key')) {
          setErrorMessage(
            'Supabase reports "Invalid API key". Please ensure VITE_SUPABASE_ANON_KEY in .env is your public anon key (starts with "eyJhbGci...").'
          );
        } else {
          setErrorMessage(error.message || 'Google sign-in was cancelled or encountered an error.');
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unexpected error signing in with Google.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleDemoSignIn = () => {
    loginAsDemoUser();
    if (onSuccess) onSuccess();
  };

  return (
    <div className="w-full max-w-md mx-auto p-6 sm:p-8 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl text-[var(--text-primary)]">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Welcome Back</h2>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Sign in to your Grandmaster AI account to access personalized coaching and saved game analytics.
        </p>
      </div>

      {!isConfigured && (
        <div className="mb-5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-amber-400">
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>Supabase Configuration Notice</span>
          </div>
          <p className="text-[11px] leading-relaxed text-amber-200/90">
            {configError || 'Supabase Anon Key is missing or invalid. Please verify VITE_SUPABASE_ANON_KEY in your .env file.'}
          </p>
          <p className="text-[10px] text-amber-400/80 pt-0.5">
            Tip: In Supabase Dashboard, go to <strong>Project Settings → API</strong> and copy the <strong>Project API key (anon / public)</strong>.
          </p>
        </div>
      )}

      {errorMessage && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
          <span className="leading-relaxed">{errorMessage}</span>
        </motion.div>
      )}

      {/* Google OAuth Button */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isLoading || isGoogleLoading}
        className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] hover:border-[var(--accent)]/40 text-xs font-semibold text-[var(--text-primary)] transition-all cursor-pointer disabled:opacity-50 shadow-sm"
      >
        <GoogleIcon className="w-4 h-4" />
        {isGoogleLoading ? (
          <span className="animate-pulse">Connecting to Google...</span>
        ) : (
          <span>Continue with Google</span>
        )}
      </button>

      {/* Divider */}
      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[var(--border-subtle)]" />
        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
          or sign in with email
        </span>
        <div className="h-px flex-1 bg-[var(--border-subtle)]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="grandmaster@chess.com"
              required
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-[var(--text-primary)]">Password</label>
            {onSwitchToForgotPassword && (
              <button
                type="button"
                onClick={onSwitchToForgotPassword}
                className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            )}
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              required
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading || isGoogleLoading}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 shadow-md"
        >
          {isLoading ? (
            <span className="animate-pulse">Authenticating...</span>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </form>

      {/* Demo Sign In Trigger */}
      <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-3">
        <button
          type="button"
          onClick={handleDemoSignIn}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>One-Click Instant Demo Login</span>
        </button>

        {onSwitchToSignup && (
          <p className="text-center text-xs text-[var(--text-muted)]">
            Don't have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToSignup}
              className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
            >
              Sign Up
            </button>
          </p>
        )}
      </div>
    </div>
  );
};
