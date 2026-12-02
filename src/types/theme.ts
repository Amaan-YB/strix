/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type AppThemeId = 
  | 'midnight' 
  | 'classic' 
  | 'ocean' 
  | 'royal' 
  | 'nord' 
  | 'forest' 
  | 'light';

export interface AppThemeConfig {
  id: AppThemeId;
  name: string;
  tagline: string;
  isDark: boolean;
  colors: {
    bgPrimary: string;
    bgSecondary: string;
    bgSurface: string;
    bgCard: string;
    bgCardHover: string;
    borderSubtle: string;
    borderStrong: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    accentHover: string;
    accentGlow: string;
    accentSubtle: string;
    accentContrast: string;
  };
  preview: {
    bg: string;
    card: string;
    accent: string;
    border: string;
  };
}

export const APP_THEMES: Record<AppThemeId, AppThemeConfig> = {
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    tagline: 'Deep black and emerald green',
    isDark: true,
    colors: {
      bgPrimary: '#080a0f',
      bgSecondary: '#0f141d',
      bgSurface: '#141b27',
      bgCard: '#121824',
      bgCardHover: '#182132',
      borderSubtle: '#1f2a3e',
      borderStrong: '#2f3f5c',
      textPrimary: '#f8fafc',
      textSecondary: '#94a3b8',
      textMuted: '#64748b',
      accent: '#10b981',
      accentHover: '#059669',
      accentGlow: 'rgba(16, 185, 129, 0.25)',
      accentSubtle: 'rgba(16, 185, 129, 0.12)',
      accentContrast: '#ffffff',
    },
    preview: {
      bg: '#080a0f',
      card: '#121824',
      accent: '#10b981',
      border: '#1f2a3e',
    },
  },
  classic: {
    id: 'classic',
    name: 'Classic',
    tagline: 'Traditional chess-inspired cream & brown',
    isDark: true,
    colors: {
      bgPrimary: '#14100e',
      bgSecondary: '#1d1714',
      bgSurface: '#29211c',
      bgCard: '#241c18',
      bgCardHover: '#2e241f',
      borderSubtle: '#3b2f28',
      borderStrong: '#54433a',
      textPrimary: '#fbf7ee',
      textSecondary: '#d5c7b8',
      textMuted: '#968576',
      accent: '#d4a373',
      accentHover: '#c28c5a',
      accentGlow: 'rgba(212, 163, 115, 0.25)',
      accentSubtle: 'rgba(212, 163, 115, 0.14)',
      accentContrast: '#1e140d',
    },
    preview: {
      bg: '#14100e',
      card: '#241c18',
      accent: '#d4a373',
      border: '#3b2f28',
    },
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean',
    tagline: 'Dark navy and vivid cyan',
    isDark: true,
    colors: {
      bgPrimary: '#08101a',
      bgSecondary: '#0e1828',
      bgSurface: '#14233a',
      bgCard: '#111d31',
      bgCardHover: '#182945',
      borderSubtle: '#1e3352',
      borderStrong: '#2e4e7c',
      textPrimary: '#f0f9ff',
      textSecondary: '#93c5fd',
      textMuted: '#60a5fa',
      accent: '#06b6d4',
      accentHover: '#0891b2',
      accentGlow: 'rgba(6, 182, 212, 0.25)',
      accentSubtle: 'rgba(6, 182, 212, 0.14)',
      accentContrast: '#08101a',
    },
    preview: {
      bg: '#08101a',
      card: '#111d31',
      accent: '#06b6d4',
      border: '#1e3352',
    },
  },
  royal: {
    id: 'royal',
    name: 'Royal',
    tagline: 'Deep purple and radiant violet',
    isDark: true,
    colors: {
      bgPrimary: '#0b0814',
      bgSecondary: '#120d22',
      bgSurface: '#1c1433',
      bgCard: '#18122d',
      bgCardHover: '#231a40',
      borderSubtle: '#291d4a',
      borderStrong: '#432f78',
      textPrimary: '#faf5ff',
      textSecondary: '#d8b4fe',
      textMuted: '#a855f7',
      accent: '#a855f7',
      accentHover: '#9333ea',
      accentGlow: 'rgba(168, 85, 247, 0.25)',
      accentSubtle: 'rgba(168, 85, 247, 0.14)',
      accentContrast: '#ffffff',
    },
    preview: {
      bg: '#0b0814',
      card: '#18122d',
      accent: '#a855f7',
      border: '#291d4a',
    },
  },
  nord: {
    id: 'nord',
    name: 'Nord',
    tagline: 'Cool arctic blue-grey palette',
    isDark: true,
    colors: {
      bgPrimary: '#16191f',
      bgSecondary: '#1e222b',
      bgSurface: '#282e3b',
      bgCard: '#222732',
      bgCardHover: '#2d3443',
      borderSubtle: '#333b4b',
      borderStrong: '#4c566a',
      textPrimary: '#eceff4',
      textSecondary: '#d8dee9',
      textMuted: '#81a1c1',
      accent: '#88c0d0',
      accentHover: '#81a1c1',
      accentGlow: 'rgba(136, 192, 208, 0.25)',
      accentSubtle: 'rgba(136, 192, 208, 0.14)',
      accentContrast: '#16191f',
    },
    preview: {
      bg: '#16191f',
      card: '#222732',
      accent: '#88c0d0',
      border: '#333b4b',
    },
  },
  forest: {
    id: 'forest',
    name: 'Forest',
    tagline: 'Deep pine green and sage',
    isDark: true,
    colors: {
      bgPrimary: '#08110b',
      bgSecondary: '#0e1d14',
      bgSurface: '#15291d',
      bgCard: '#122319',
      bgCardHover: '#1a3224',
      borderSubtle: '#1f3d2c',
      borderStrong: '#2f5b42',
      textPrimary: '#f0fdf4',
      textSecondary: '#86efac',
      textMuted: '#4ade80',
      accent: '#22c55e',
      accentHover: '#16a34a',
      accentGlow: 'rgba(34, 197, 94, 0.25)',
      accentSubtle: 'rgba(34, 197, 94, 0.14)',
      accentContrast: '#08110b',
    },
    preview: {
      bg: '#08110b',
      card: '#122319',
      accent: '#22c55e',
      border: '#1f3d2c',
    },
  },
  light: {
    id: 'light',
    name: 'Light',
    tagline: 'Clean white and architectural neutral grey',
    isDark: false,
    colors: {
      bgPrimary: '#f8fafc',
      bgSecondary: '#f1f5f9',
      bgSurface: '#ffffff',
      bgCard: '#ffffff',
      bgCardHover: '#f8fafc',
      borderSubtle: '#e2e8f0',
      borderStrong: '#cbd5e1',
      textPrimary: '#0f172a',
      textSecondary: '#475569',
      textMuted: '#64748b',
      accent: '#0f172a',
      accentHover: '#1e293b',
      accentGlow: 'rgba(15, 23, 42, 0.15)',
      accentSubtle: 'rgba(15, 23, 42, 0.08)',
      accentContrast: '#ffffff',
    },
    preview: {
      bg: '#f8fafc',
      card: '#ffffff',
      accent: '#0f172a',
      border: '#e2e8f0',
    },
  },
};

import blueMarbleLight from '../assets/boards/blue_marble/light_square.png';
import blueMarbleDark from '../assets/boards/blue_marble/dark_square.png';
import blueMarbleBoard from '../assets/boards/blue_marble/board_8x8.png';

export type BoardThemeId = 
  | 'classic_wood'
  | 'walnut'
  | 'marble'
  | 'blue_marble'
  | 'emerald'
  | 'ocean_blue'
  | 'tournament_green'
  | 'purple'
  | 'minimal_grey';

export interface BoardThemePreset {
  id: BoardThemeId;
  name: string;
  lightSquare: string;
  darkSquare: string;
  description: string;
  previewBorder?: string;
  lightTexture?: string;
  darkTexture?: string;
  boardTexture?: string;
}

export const BOARD_THEMES: BoardThemePreset[] = [
  {
    id: 'blue_marble',
    name: 'Blue Marble 3D',
    lightSquare: '#c2d7e5',
    darkSquare: '#5284a3',
    description: 'Handcrafted ocean marble with authentic 3D slate stone textures',
    previewBorder: '#2c4659',
    lightTexture: blueMarbleLight,
    darkTexture: blueMarbleDark,
    boardTexture: blueMarbleBoard,
  },
  {
    id: 'classic_wood',
    name: 'Classic Wood',
    lightSquare: '#edd6b5',
    darkSquare: '#b88b4a',
    description: 'Warm maple and lacquered golden teak',
  },
  {
    id: 'walnut',
    name: 'Walnut',
    lightSquare: '#ebd4b7',
    darkSquare: '#785338',
    description: 'Artisanal warm birch and deep dark walnut',
  },
  {
    id: 'marble',
    name: 'Marble',
    lightSquare: '#eef1f2',
    darkSquare: '#6c7784',
    description: 'Polished Italian Carrara and slate veined stone',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    lightSquare: '#f3f6f0',
    darkSquare: '#2e7549',
    description: 'Lustrous tournament cream and rich gemstone green',
  },
  {
    id: 'ocean_blue',
    name: 'Ocean Blue',
    lightSquare: '#e2edf2',
    darkSquare: '#41729f',
    description: 'Marine mist white and deep oceanic sapphire',
  },
  {
    id: 'tournament_green',
    name: 'Tournament Green',
    lightSquare: '#ffffdd',
    darkSquare: '#86a666',
    description: 'Official USCF & FIDE standard buff and olive canvas',
  },
  {
    id: 'purple',
    name: 'Purple',
    lightSquare: '#f2ecf9',
    darkSquare: '#7b5394',
    description: 'Lavender frost and majestic royal amethyst',
  },
  {
    id: 'minimal_grey',
    name: 'Minimal Grey',
    lightSquare: '#e2e5e9',
    darkSquare: '#6e7987',
    description: 'High-contrast studio architectural monochromatic',
  },
];

export type PieceStyleId = 'staunton' | 'modern' | 'minimal' | 'neo' | 'metallic_3d';

export interface PieceStyleConfig {
  id: PieceStyleId;
  name: string;
  subtitle: string;
  description: string;
}

export const PIECE_STYLES: PieceStyleConfig[] = [
  {
    id: 'metallic_3d',
    name: 'Metallic 3D Staunton',
    subtitle: 'Chiseled Steel & Chrome',
    description: 'Lustrous gunmetal steel and polished chrome 3D Staunton pieces with realistic beveled highlights.',
  },
  {
    id: 'staunton',
    name: 'Classic Staunton',
    subtitle: 'Tournament Standard',
    description: 'Weighted tournament silhouettes, carved knight crest, and traditional crown details.',
  },
  {
    id: 'modern',
    name: 'Modern',
    subtitle: 'Geometric Clarity',
    description: 'Crisp contemporary profiles with refined contour lines and sleek proportion.',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    subtitle: 'High Contrast',
    description: 'Iconic essential forms designed for rapid tactical scanning and zero visual noise.',
  },
  {
    id: 'neo',
    name: 'Neo',
    subtitle: 'Futuristic Edge',
    description: 'Dynamic chamfered angles, sharp geometric facets, and bold competitive energy.',
  },
];

export type BoardSize = 'sm' | 'md' | 'lg' | 'responsive';

export interface ChessboardPreferences {
  themeId: BoardThemeId;
  lightSquare: string;
  darkSquare: string;
  pieceStyle: PieceStyleId;
  boardSize: BoardSize;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  showLastMove: boolean;
  showSelectedSquare: boolean;
  useCustomColors: boolean;
}

export const DEFAULT_BOARD_PREFERENCES: ChessboardPreferences = {
  themeId: 'classic_wood',
  lightSquare: '#edd6b5',
  darkSquare: '#b88b4a',
  pieceStyle: 'staunton',
  boardSize: 'responsive',
  showCoordinates: true,
  showLegalMoves: true,
  showLastMove: true,
  showSelectedSquare: true,
  useCustomColors: false,
};
