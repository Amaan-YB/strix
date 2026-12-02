/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  BrainCircuit,
  Sliders,
  Palette,
  Compass,
  ChevronLeft,
  ChevronRight,
  Library,
  Swords,
  Bot,
  EyeOff,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  currentTab: string;
  onNavigate: (tab: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onNavigate,
  isCollapsed,
  onToggleCollapse,
}) => {
  const { user, profile } = useAuth();
  const menuItems = [
    { id: 'landing', label: 'Overview', icon: Compass, badge: 'Home' },
    { id: 'blindfold', label: 'Blindfold Chess', icon: EyeOff, badge: 'Voice' },
    { id: 'bots', label: 'Play vs Bots', icon: Bot, badge: '5 AIs' },
    { id: 'play', label: 'Play Sandbox', icon: Swords, badge: 'Rules' },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: 'Active' },
    { id: 'library', label: 'Game Library', icon: Library, badge: 'Import' },
    { id: 'coach', label: 'AI Coach Hub', icon: BrainCircuit, badge: 'GM Tal' },
    { id: 'chessboard', label: 'Board Appearance', icon: Sliders, badge: 'New' },
    { id: 'themes', label: 'Theme Studio', icon: Palette, badge: '7 Themes' },
  ];

  return (
    <motion.aside
      initial={false}
      animate={{
        width: isCollapsed ? 76 : 240,
      }}
      transition={{ type: 'spring', damping: 26, stiffness: 280 }}
      className="hidden md:flex flex-col justify-between shrink-0 h-[calc(100vh-4rem)] sticky top-16 border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 backdrop-blur-sm z-30 select-none overflow-hidden"
    >
      {/* Top Menu Items */}
      <div className="p-3 space-y-1.5">
        <div className="flex items-center justify-between px-2 py-2 mb-2">
          {!isCollapsed && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            >
              Navigation
            </motion.span>
          )}
          <button
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-colors ml-auto cursor-pointer"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar expand"
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all group relative cursor-pointer ${
                isActive
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-110 ${
                  isActive ? 'text-[var(--accent-contrast)]' : 'text-[var(--accent)]'
                }`}
              />

              {!isCollapsed && (
                <motion.span
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  className="truncate whitespace-nowrap flex-1 text-left"
                >
                  {item.label}
                </motion.span>
              )}

              {/* Tooltip for collapsed state */}
              {isCollapsed && (
                <div className="absolute left-full ml-3 px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap">
                  {item.label}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Profile Summary Card */}
      <div className="p-3 border-t border-[var(--border-subtle)]">
        {!isCollapsed ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]"
          >
            {user ? (
              <>
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-7 h-7 rounded-full bg-[var(--accent)]/20 border border-[var(--accent)]/40 flex items-center justify-center text-[var(--accent)] font-semibold text-xs">
                    {(profile?.username || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="truncate flex-1">
                    <span className="text-xs font-semibold text-[var(--text-primary)] block leading-tight truncate">
                      {profile?.username || user.email?.split('@')[0]}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">Target: 2000 Elo</span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-[var(--border-subtle)] text-[11px]">
                  <span className="text-[var(--text-muted)]">Current Elo</span>
                  <span className="font-mono font-semibold text-[var(--accent)]">1842</span>
                </div>
              </>
            ) : (
              <div className="text-center py-1">
                <span className="text-xs font-medium text-[var(--text-muted)] block mb-2">Guest Player</span>
                <button
                  onClick={() => onNavigate('auth')}
                  className="w-full py-1.5 px-2 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Sign In / Sign Up
                </button>
              </div>
            )}
          </motion.div>
        ) : (
          <div className="flex justify-center p-1" title={user ? (profile?.username || user.email || 'User') : 'Guest'}>
            <div className="w-8 h-8 rounded-full bg-[var(--accent)]/20 border border-[var(--accent)]/40 flex items-center justify-center text-[var(--accent)] font-mono text-xs font-bold">
              {user ? (profile?.username || 'U').charAt(0).toUpperCase() : '·'}
            </div>
          </div>
        )}
      </div>
    </motion.aside>
  );
};
