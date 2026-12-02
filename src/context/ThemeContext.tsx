/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppThemeId, AppThemeConfig, APP_THEMES } from '../types/theme';

interface ThemeContextType {
  themeId: AppThemeId;
  themeConfig: AppThemeConfig;
  setTheme: (id: AppThemeId) => void;
  allThemes: AppThemeConfig[];
}

const STORAGE_KEY = 'chess_coach_app_theme_v2';
const DEFAULT_THEME_ID: AppThemeId = 'midnight';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeId, setThemeId] = useState<AppThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as AppThemeId;
      if (saved && APP_THEMES[saved]) {
        return saved;
      }
    } catch {
      // ignore
    }
    return DEFAULT_THEME_ID;
  });

  const themeConfig = APP_THEMES[themeId] || APP_THEMES[DEFAULT_THEME_ID];

  // Apply CSS variables and .dark class dynamically to <html>
  useEffect(() => {
    const root = document.documentElement;
    const colors = themeConfig.colors;

    // Set root CSS variables
    root.style.setProperty('--bg-primary', colors.bgPrimary);
    root.style.setProperty('--bg-secondary', colors.bgSecondary);
    root.style.setProperty('--bg-surface', colors.bgSurface);
    root.style.setProperty('--bg-card', colors.bgCard);
    root.style.setProperty('--bg-card-hover', colors.bgCardHover);
    root.style.setProperty('--border-subtle', colors.borderSubtle);
    root.style.setProperty('--border-strong', colors.borderStrong);
    root.style.setProperty('--text-primary', colors.textPrimary);
    root.style.setProperty('--text-secondary', colors.textSecondary);
    root.style.setProperty('--text-muted', colors.textMuted);
    root.style.setProperty('--accent', colors.accent);
    root.style.setProperty('--accent-hover', colors.accentHover);
    root.style.setProperty('--accent-glow', colors.accentGlow);
    root.style.setProperty('--accent-subtle', colors.accentSubtle);
    root.style.setProperty('--accent-contrast', colors.accentContrast);

    // Dark class toggle for Tailwind v4 custom dark variant
    if (themeConfig.isDark) {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }

    // Persist in localStorage
    try {
      localStorage.setItem(STORAGE_KEY, themeId);
    } catch {
      // ignore
    }
  }, [themeId, themeConfig]);

  const setTheme = (id: AppThemeId) => {
    if (APP_THEMES[id]) {
      setThemeId(id);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        themeId,
        themeConfig,
        setTheme,
        allThemes: Object.values(APP_THEMES),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
