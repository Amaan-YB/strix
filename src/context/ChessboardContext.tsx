/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  BoardThemeId,
  BOARD_THEMES,
  PieceStyleId,
  ChessboardPreferences,
  DEFAULT_BOARD_PREFERENCES,
} from '../types/theme';

interface ChessboardContextType {
  preferences: ChessboardPreferences;
  updatePreferences: (updates: Partial<ChessboardPreferences>) => void;
  selectBoardTheme: (themeId: BoardThemeId) => void;
  selectPieceStyle: (styleId: PieceStyleId) => void;
  resetToDefaults: () => void;
  getSupabasePayload: () => Record<string, unknown>;
}

const STORAGE_KEY = 'chess_coach_board_preferences_v2';

const ChessboardContext = createContext<ChessboardContextType | undefined>(undefined);

export const ChessboardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preferences, setPreferences] = useState<ChessboardPreferences>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return { ...DEFAULT_BOARD_PREFERENCES, ...parsed };
      }
    } catch {
      // fallback to default
    }
    return DEFAULT_BOARD_PREFERENCES;
  });

  // Save changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  const updatePreferences = (updates: Partial<ChessboardPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...updates }));
  };

  const selectBoardTheme = (themeId: BoardThemeId) => {
    const preset = BOARD_THEMES.find((t) => t.id === themeId);
    if (preset) {
      setPreferences((prev) => ({
        ...prev,
        themeId,
        lightSquare: preset.lightSquare,
        darkSquare: preset.darkSquare,
        useCustomColors: false,
      }));
    }
  };

  const selectPieceStyle = (pieceStyle: PieceStyleId) => {
    setPreferences((prev) => ({ ...prev, pieceStyle }));
  };

  const resetToDefaults = () => {
    setPreferences(DEFAULT_BOARD_PREFERENCES);
  };

  // Structured for future Supabase profile sync
  const getSupabasePayload = () => {
    return {
      chessboard_settings: {
        theme_id: preferences.themeId,
        light_square_color: preferences.lightSquare,
        dark_square_color: preferences.darkSquare,
        piece_style: preferences.pieceStyle,
        board_size: preferences.boardSize,
        show_coordinates: preferences.showCoordinates,
        show_legal_moves: preferences.showLegalMoves,
        show_last_move: preferences.showLastMove,
        show_selected_square: preferences.showSelectedSquare,
        use_custom_colors: preferences.useCustomColors,
        updated_at: new Date().toISOString(),
      },
    };
  };

  return (
    <ChessboardContext.Provider
      value={{
        preferences,
        updatePreferences,
        selectBoardTheme,
        selectPieceStyle,
        resetToDefaults,
        getSupabasePayload,
      }}
    >
      {children}
    </ChessboardContext.Provider>
  );
};

export const useChessboard = () => {
  const context = useContext(ChessboardContext);
  if (!context) {
    throw new Error('useChessboard must be used within a ChessboardProvider');
  }
  return context;
};
