/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Palette,
  Upload,
  ChevronDown,
  Check,
  User,
  LogOut,
  LogIn,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { AppThemeId } from '../../types/theme';

interface NavbarProps {
  currentTab: string;
  onNavigate: (tab: string) => void;
  onOpenAnalyzeModal: () => void;
  onOpenAuthModal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onNavigate,
  onOpenAnalyzeModal,
  onOpenAuthModal,
}) => {
  const { themeId, setTheme, allThemes, themeConfig } = useTheme();
  const { user, profile, signOut } = useAuth();
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const navLinks = [
    { id: 'landing', label: 'Overview' },
    { id: 'bots', label: 'Play vs Bots' },
    { id: 'play', label: 'Play' },
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'library', label: 'Library' },
    { id: 'coach', label: 'AI Coach' },
    { id: 'chessboard', label: 'Board' },
    { id: 'themes', label: 'Themes' },
  ];

  const displayName = profile?.username || user?.email?.split('@')[0] || 'User';

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 transition-colors duration-300">
      {/* Strict 3-Zone Top Bar Contract */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          onClick={() => onNavigate('landing')}
          className="text-left flex items-center gap-2.5 group cursor-pointer shrink-0"
        >
          <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center text-[var(--accent-contrast)] shadow-md transition-transform group-hover:scale-105">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
              <path d="M12 2l2.5 3h3.5v3.5l3 2.5-3 2.5v3.5h-3.5L12 20l-2.5-3H6v-3.5L3 11l3-2.5V5h3.5L12 2z" />
            </svg>
          </div>
          <span className="text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            Grandmaster AI
          </span>
        </button>

        {/* Zone 2: Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]">
          {navLinks.map((link) => {
            const isActive = currentTab === link.id;
            return (
              <button
                key={link.id}
                onClick={() => onNavigate(link.id)}
                className={`relative py-1 transition-colors hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-[var(--text-primary)] font-semibold' : ''
                }`}
              >
                {link.label}
                {isActive && (
                  <motion.div
                    layoutId="activeNavUnderline"
                    className="absolute -bottom-1 left-0 right-0 h-0.5 bg-[var(--accent)] rounded-full"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action, User Profile, & Quick Theme Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Quick Theme Dropdown */}
          <div className="relative">
            <button
              onClick={() => setThemeMenuOpen(!themeMenuOpen)}
              className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              aria-label="Change theme"
            >
              <Palette className="w-4 h-4 text-[var(--accent)]" />
              <span className="hidden sm:inline capitalize">{themeConfig.name}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            <AnimatePresence>
              {themeMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setThemeMenuOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-48 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xl p-1.5 z-50 space-y-0.5"
                  >
                    <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Select Theme
                    </div>
                    {allThemes.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          setTheme(t.id as AppThemeId);
                          setThemeMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                          themeId === t.id
                            ? 'bg-[var(--accent)]/15 text-[var(--accent)] font-medium'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{ backgroundColor: t.colors.accent }}
                          />
                          <span>{t.name}</span>
                        </div>
                        {themeId === t.id && <Check className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>

          {/* User Auth Profile / Login Button */}
          {user ? (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-xs text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <div className="w-5 h-5 rounded-full bg-[var(--accent)]/20 border border-[var(--accent)]/40 flex items-center justify-center text-[var(--accent)] text-[10px] font-bold">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <span className="hidden sm:inline font-medium max-w-[100px] truncate">
                  {displayName}
                </span>
                <ChevronDown className="w-3 h-3 opacity-60 hidden sm:block" />
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setUserMenuOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2 w-52 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xl p-2 z-50 space-y-1"
                    >
                      <div className="px-2.5 py-1.5 border-b border-[var(--border-subtle)]">
                        <span className="text-xs font-semibold text-[var(--text-primary)] block truncate">
                          {displayName}
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)] truncate block">
                          {user.email}
                        </span>
                      </div>

                      <button
                        onClick={() => {
                          onNavigate('dashboard');
                          setUserMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors text-left cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5" />
                        <span>My Dashboard</span>
                      </button>

                      <button
                        onClick={async () => {
                          await signOut();
                          setUserMenuOpen(false);
                          onNavigate('landing');
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/10 transition-colors text-left cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              onClick={() => onNavigate('auth')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Sign In</span>
            </button>
          )}

          {/* Primary Action Button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onOpenAnalyzeModal}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 shadow-md transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Analyze Game</span>
            <span className="sm:hidden">Analyze</span>
          </motion.button>
        </div>
      </div>
    </header>
  );
};
