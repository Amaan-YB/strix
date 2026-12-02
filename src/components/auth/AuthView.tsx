/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LoginForm } from './LoginForm';
import { SignupForm } from './SignupForm';
import { useAuth } from '../../context/AuthContext';
import { ShieldCheck, BrainCircuit, Sliders, ArrowLeft, Mail, AlertCircle, Check } from 'lucide-react';

interface AuthViewProps {
  onSuccess: () => void;
  onBackToHome?: () => void;
  initialMode?: 'login' | 'signup';
}

export const AuthView: React.FC<AuthViewProps> = ({
  onSuccess,
  onBackToHome,
  initialMode = 'login',
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot_password'>(initialMode);
  const { resetPassword, isConfigured } = useAuth();
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ message: string; isError: boolean } | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) return;

    setResetLoading(true);
    setResetStatus(null);
    const { error } = await resetPassword(resetEmail);
    setResetLoading(false);

    if (error) {
      setResetStatus({ message: error.message || 'Failed to send reset link.', isError: true });
    } else {
      setResetStatus({
        message: 'Password reset link sent! Please check your inbox.',
        isError: false,
      });
    }
  };

  return (
    <div className="py-8 sm:py-12 max-w-5xl mx-auto">
      {onBackToHome && (
        <button
          onClick={onBackToHome}
          className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-6 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Overview</span>
        </button>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Marketing Pillar */}
        <div className="lg:col-span-5 space-y-6 hidden lg:block">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] font-mono">
              Secure Cloud Player Profile
            </span>
            <h1 className="text-3xl font-bold text-[var(--text-primary)] mt-1.5 leading-tight">
              Master Chess with Personalized Artificial Intelligence
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-3 leading-relaxed">
              Your profile synchronizes custom chessboard materials, opening repertoires, blunder diagnostics, and game annotations across devices with Supabase.
            </p>
          </div>

          <div className="space-y-3.5 pt-2">
            {[
              {
                icon: BrainCircuit,
                title: 'Adaptive Grandmaster Personas',
                desc: 'Tailored pedagogical feedback from positional strategists and tactical attackers.',
              },
              {
                icon: Sliders,
                title: 'Cloud Chessboard Appearance Sync',
                desc: 'Your preferred themes, vector piece sets, and board dimensions are securely preserved.',
              },
              {
                icon: ShieldCheck,
                title: 'Encrypted Row-Level Security',
                desc: 'Powered by Supabase Auth with PostgreSQL Row Level Security (RLS) policies.',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div key={idx} className="flex gap-3.5 items-start p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                  <div className="w-8 h-8 rounded-lg bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)] shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</h4>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-normal">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7">
          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.div
                key="login"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.2 }}
              >
                <LoginForm
                  onSuccess={onSuccess}
                  onSwitchToSignup={() => setMode('signup')}
                  onSwitchToForgotPassword={() => setMode('forgot_password')}
                />
              </motion.div>
            )}

            {mode === 'signup' && (
              <motion.div
                key="signup"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.2 }}
              >
                <SignupForm
                  onSuccess={onSuccess}
                  onSwitchToLogin={() => setMode('login')}
                />
              </motion.div>
            )}

            {mode === 'forgot_password' && (
              <motion.div
                key="forgot"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.2 }}
                className="w-full max-w-md mx-auto p-6 sm:p-8 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl text-[var(--text-primary)]"
              >
                <div className="mb-6">
                  <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Reset Password</h2>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Enter your account email to receive a password recovery link.
                  </p>
                </div>

                {resetStatus && (
                  <div
                    className={`mb-4 p-3 rounded-xl border text-xs flex items-center gap-2 ${
                      resetStatus.isError
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    }`}
                  >
                    {resetStatus.isError ? (
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                    ) : (
                      <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                    )}
                    <span>{resetStatus.message}</span>
                  </div>
                )}

                <form onSubmit={handleResetSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                      Registered Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="grandmaster@chess.com"
                        required
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full py-2.5 px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 shadow-md"
                  >
                    {resetLoading ? 'Sending Recovery Email...' : 'Send Recovery Link'}
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      Remembered your password? Sign in
                    </button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
