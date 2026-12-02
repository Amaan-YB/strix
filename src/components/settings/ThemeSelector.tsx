/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { Check, Sparkles } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { AppThemeId } from '../../types/theme';

export const ThemeSelector: React.FC = () => {
  const { themeId, setTheme, allThemes } = useTheme();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Interface Theme</h2>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Customize the visual identity across the entire coach platform. Themes apply instantly and persist across sessions.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {allThemes.map((theme) => {
          const isSelected = themeId === theme.id;
          return (
            <motion.button
              key={theme.id}
              onClick={() => setTheme(theme.id as AppThemeId)}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              className={`group text-left relative p-4 rounded-xl border transition-all duration-200 cursor-pointer overflow-hidden ${
                isSelected
                  ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30 shadow-lg'
                  : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-card)]'
              }`}
              style={{
                backgroundColor: theme.colors.bgCard,
              }}
            >
              {/* Top Accent Ribbon */}
              <div
                className="absolute top-0 left-0 right-0 h-1.5"
                style={{ backgroundColor: theme.colors.accent }}
              />

              {/* Theme Mini Mockup / Preview Box */}
              <div
                className="w-full h-24 rounded-lg p-2.5 mb-3 flex flex-col justify-between border shadow-inner transition-transform group-hover:scale-[1.01]"
                style={{
                  backgroundColor: theme.preview.bg,
                  borderColor: theme.preview.border,
                }}
              >
                {/* Mock header row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: theme.colors.accent }}
                    />
                    <div
                      className="w-12 h-2 rounded"
                      style={{ backgroundColor: theme.colors.borderStrong }}
                    />
                  </div>
                  <div
                    className="w-4 h-2 rounded"
                    style={{ backgroundColor: theme.colors.borderSubtle }}
                  />
                </div>

                {/* Mock content card */}
                <div
                  className="rounded p-2 border"
                  style={{
                    backgroundColor: theme.preview.card,
                    borderColor: theme.preview.border,
                  }}
                >
                  <div className="flex justify-between items-center">
                    <div
                      className="w-14 h-2 rounded"
                      style={{ backgroundColor: theme.colors.textPrimary, opacity: 0.8 }}
                    />
                    <div
                      className="w-8 h-2 rounded font-mono text-[8px]"
                      style={{ backgroundColor: theme.colors.accent, opacity: 0.9 }}
                    />
                  </div>
                  <div
                    className="w-20 h-1.5 rounded mt-1.5"
                    style={{ backgroundColor: theme.colors.textMuted, opacity: 0.5 }}
                  />
                </div>
              </div>

              {/* Card Label & Tagline */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="font-semibold text-sm"
                      style={{ color: theme.colors.textPrimary }}
                    >
                      {theme.name}
                    </span>
                    {!theme.isDark && (
                      <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
                        Light
                      </span>
                    )}
                  </div>
                  <p
                    className="text-xs mt-0.5 line-clamp-1"
                    style={{ color: theme.colors.textMuted }}
                  >
                    {theme.tagline}
                  </p>
                </div>

                {isSelected && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 shadow-sm"
                    style={{
                      backgroundColor: theme.colors.accent,
                      color: theme.colors.accentContrast,
                    }}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </motion.div>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
