/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Mail, AlertCircle, ArrowRight, User, Check, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GoogleIcon } from '../common/GoogleIcon';

interface SignupFormProps {
  onSuccess?: () => void;
  onSwitchToLogin?: () => void;
}

export const SignupForm: React.FC<SignupFormProps> = ({ onSuccess, onSwitchToLogin }) => {
  const { signUp, signInWithGoogle, isConfigured, configError } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isConfigured) {
      setErrorMessage(
        configError ||
          'Supabase credentials are not properly configured. Please check VITE_SUPABASE_ANON_KEY in .env.'
      );
      return;
    }

    if (!email || !password || !username) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    const { error, user } = await signUp(email, password, username);
    setIsLoading(false);

    if (error) {
      if (error.message?.includes('Invalid API key') || error.message?.includes('apiKey')) {
        setErrorMessage(
          'Supabase reports "Invalid API key". Please ensure VITE_SUPABASE_ANON_KEY in .env is your public anon key (starts with "eyJhbGci...").'
        );
      } else {
        setErrorMessage(error.message || 'Failed to create your account.');
      }
    } else {
      if (user?.identities && user.identities.length === 0) {
        setErrorMessage('An account with this email address already exists. Please sign in instead.');
        return;
      }
      setSuccessMessage('Account created successfully! Welcome to Grandmaster AI.');
      setTimeout(() => {
        if (onSuccess) onSuccess();
      }, 1000);
    }
  };

  const handleGoogleSignUp = async () => {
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
          setErrorMessage(error.message || 'Google sign-up was cancelled or encountered an error.');
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unexpected error signing up with Google.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto p-6 sm:p-8 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl text-[var(--text-primary)]">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Create Account</h2>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Join Grandmaster AI to unlock custom Stockfish analysis, personalized Mikhail Tal coaching, and cloud player profiles.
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

      {successMessage && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </motion.div>
      )}

      {/* Google OAuth Button */}
      <button
        type="button"
        onClick={handleGoogleSignUp}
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
          or register with email
        </span>
        <div className="h-px flex-1 bg-[var(--border-subtle)]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
            Display Username
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="TacticalAlexei"
              required
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>
        </div>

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
              placeholder="alexei@chessmaster.ai"
              required
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
            Password (min 6 characters)
          </label>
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

        <div>
          <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
            Confirm Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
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
            <span className="animate-pulse">Creating Account...</span>
          ) : (
            <>
              <span>Create Account</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </form>

      {onSwitchToLogin && (
        <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] text-center">
          <p className="text-xs text-[var(--text-muted)]">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
            >
              Sign In
            </button>
          </p>
        </div>
      )}
    </div>
  );
};
