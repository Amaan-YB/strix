/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { LoginForm } from './LoginForm';
import { SignupForm } from './SignupForm';
import { DashboardSkeleton } from '../common/LoadingSkeletons';
import { ShieldAlert, Sparkles } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  fallbackDescription?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  fallbackTitle = 'Authentication Required',
  fallbackDescription = 'Please sign in or create an account to access this section.',
}) => {
  const { user, isLoading } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  if (isLoading) {
    return (
      <div className="py-12 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent)]/20 animate-pulse" />
          <div className="space-y-1">
            <div className="h-4 w-32 bg-[var(--border-subtle)] rounded animate-pulse" />
            <div className="h-3 w-48 bg-[var(--border-subtle)] rounded animate-pulse" />
          </div>
        </div>
        <DashboardSkeleton />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-12 max-w-md mx-auto">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)] mx-auto mb-3 shadow-md">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">{fallbackTitle}</h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">{fallbackDescription}</p>
        </div>

        {authMode === 'login' ? (
          <LoginForm
            onSwitchToSignup={() => setAuthMode('signup')}
            onSuccess={() => {}}
          />
        ) : (
          <SignupForm
            onSwitchToLogin={() => setAuthMode('login')}
            onSuccess={() => {}}
          />
        )}
      </div>
    );
  }

  return <>{children}</>;
};
