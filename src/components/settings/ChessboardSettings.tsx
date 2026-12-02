/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  RotateCcw,
  Sliders,
  Eye,
  Database,
  Palette,
  Sparkles,
  Maximize2,
  Copy,
  CheckCheck,
} from 'lucide-react';
import { useChessboard } from '../../context/ChessboardContext';
import { BOARD_THEMES, PIECE_STYLES, BoardSize } from '../../types/theme';
import { Chessboard, PRESET_POSITIONS } from '../chessboard/Chessboard';
import { ChessPiece } from '../chessboard/pieces';
import { Modal } from '../common/Modal';

export const ChessboardSettings: React.FC = () => {
  const {
    preferences,
    updatePreferences,
    selectBoardTheme,
    selectPieceStyle,
    resetToDefaults,
    getSupabasePayload,
  } = useChessboard();

  const [activePreset, setActivePreset] = useState<string>('italian');
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [copiedSync, setCopiedSync] = useState(false);

  const handleCopySyncPayload = () => {
    const json = JSON.stringify(getSupabasePayload(), null, 2);
    navigator.clipboard.writeText(json);
    setCopiedSync(true);
    setTimeout(() => setCopiedSync(false), 2000);
  };

  return (
    <div className="space-y-10">
      {/* Header and Reset Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">
            Chessboard Appearance
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Customize board materials, piece styles, highlights, and coordinate scales for coaching sessions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsSyncModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-[var(--accent)]" />
            Supabase Schema
          </button>
          <button
            onClick={resetToDefaults}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Main Split: Live Interactive Customizer & Options Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (Sticky Preview Board) */}
        <div className="lg:col-span-6 xl:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Live Interactive Preview
              </span>
              <div className="flex items-center gap-1 bg-[var(--bg-secondary)] p-1 rounded-lg border border-[var(--border-subtle)] text-[11px]">
                {Object.keys(PRESET_POSITIONS).map((key) => (
                  <button
                    key={key}
                    onClick={() => setActivePreset(key)}
                    className={`px-2 py-0.5 rounded capitalize transition-colors ${
                      activePreset === key
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-medium shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>
            </div>

            <Chessboard preferences={preferences} presetKey={activePreset} />

            <p className="text-[11px] text-center text-[var(--text-muted)] mt-4">
              Tip: Click any piece on the board to preview selection highlights and legal move indicators.
            </p>
          </div>
        </div>

        {/* Right Column (Controls & Presets) */}
        <div className="lg:col-span-6 xl:col-span-7 space-y-8">
          {/* Section 1: Board Theme Presets */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                1. Board Themes
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                {BOARD_THEMES.length} Tournament & Artisan Presets
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {BOARD_THEMES.map((theme) => {
                const isSelected = preferences.themeId === theme.id && !preferences.useCustomColors;
                return (
                  <motion.button
                    key={theme.id}
                    onClick={() => selectBoardTheme(theme.id)}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30 bg-[var(--bg-card)]'
                        : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-card)]/60'
                    }`}
                  >
                    {/* Mini 4-Square Chessboard Swatch */}
                    <div className="w-full aspect-[2/1] grid grid-cols-4 rounded-md overflow-hidden border border-black/20 shadow-sm mb-2.5">
                      <div style={{ backgroundColor: theme.lightSquare }} />
                      <div style={{ backgroundColor: theme.darkSquare }} />
                      <div style={{ backgroundColor: theme.lightSquare }} />
                      <div style={{ backgroundColor: theme.darkSquare }} />
                      <div style={{ backgroundColor: theme.darkSquare }} />
                      <div style={{ backgroundColor: theme.lightSquare }} />
                      <div style={{ backgroundColor: theme.darkSquare }} />
                      <div style={{ backgroundColor: theme.lightSquare }} />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {theme.name}
                      </span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Chess Piece Styles */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                2. Chess Piece Styles
              </h3>
              <span className="text-xs text-[var(--text-muted)]">5 Curated Sets</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {PIECE_STYLES.map((style) => {
                const isSelected = preferences.pieceStyle === style.id;
                return (
                  <motion.button
                    key={style.id}
                    onClick={() => selectPieceStyle(style.id)}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30 bg-[var(--bg-card)]'
                        : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-card)]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {style.name}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">
                            {style.subtitle}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2">
                          {style.description}
                        </p>
                      </div>
                      {isSelected && (
                        <div className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        </div>
                      )}
                    </div>

                    {/* Preview Strip of pieces in this style showing both White and Black pieces */}
                    <div className="flex items-center justify-around mt-3 pt-3 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] rounded-lg p-2 gap-1">
                      {[
                        { type: 'k' as const, color: 'w' as const },
                        { type: 'q' as const, color: 'b' as const },
                        { type: 'b' as const, color: 'w' as const },
                        { type: 'n' as const, color: 'b' as const },
                        { type: 'r' as const, color: 'w' as const },
                        { type: 'p' as const, color: 'b' as const },
                      ].map((item, idx) => (
                        <div
                          key={idx}
                          className="w-7 h-7 flex items-center justify-center p-0.5 rounded"
                          style={{
                            backgroundColor: idx % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.15)',
                          }}
                          title={`${item.color === 'w' ? 'White' : 'Black'} ${item.type.toUpperCase()}`}
                        >
                          <ChessPiece type={item.type} color={item.color} style={style.id} />
                        </div>
                      ))}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Custom Square Colors (Optional Override) */}
          <div className="space-y-4 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Custom Square Palette
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Specify bespoke hex values for light and dark squares
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.useCustomColors}
                  onChange={(e) =>
                    updatePreferences({ useCustomColors: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--accent)]"></div>
              </label>
            </div>

            {preferences.useCustomColors && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[var(--border-subtle)]"
              >
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Light Squares
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={preferences.lightSquare}
                      onChange={(e) => updatePreferences({ lightSquare: e.target.value })}
                      className="w-10 h-10 rounded cursor-pointer border border-[var(--border-subtle)] bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={preferences.lightSquare}
                      onChange={(e) => updatePreferences({ lightSquare: e.target.value })}
                      className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Dark Squares
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={preferences.darkSquare}
                      onChange={(e) => updatePreferences({ darkSquare: e.target.value })}
                      className="w-10 h-10 rounded cursor-pointer border border-[var(--border-subtle)] bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={preferences.darkSquare}
                      onChange={(e) => updatePreferences({ darkSquare: e.target.value })}
                      className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Section 4: Board Size & Visual Toggles */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              3. Visual Indicators & Dimensions
            </h3>

            {/* Board Size Control */}
            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Default Board Size
                </span>
                <p className="text-xs text-[var(--text-muted)]">
                  Adjust standard desktop sizing profile
                </p>
              </div>

              <div className="flex items-center gap-1 bg-[var(--bg-secondary)] p-1 rounded-lg border border-[var(--border-subtle)]">
                {(['sm', 'md', 'lg', 'responsive'] as BoardSize[]).map((size) => (
                  <button
                    key={size}
                    onClick={() => updatePreferences({ boardSize: size })}
                    className={`px-3 py-1 text-xs rounded uppercase font-medium transition-colors ${
                      preferences.boardSize === size
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* 4 Feature Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'showCoordinates',
                  label: 'Board Coordinates',
                  desc: 'Ranks 1–8 and files a–h on borders',
                  value: preferences.showCoordinates,
                  toggle: () =>
                    updatePreferences({ showCoordinates: !preferences.showCoordinates }),
                },
                {
                  id: 'showLegalMoves',
                  label: 'Legal Move Indicators',
                  desc: 'Subtle target dots and capture rings',
                  value: preferences.showLegalMoves,
                  toggle: () =>
                    updatePreferences({ showLegalMoves: !preferences.showLegalMoves }),
                },
                {
                  id: 'showLastMove',
                  label: 'Last Move Highlighting',
                  desc: 'Soft golden glow on played move squares',
                  value: preferences.showLastMove,
                  toggle: () =>
                    updatePreferences({ showLastMove: !preferences.showLastMove }),
                },
                {
                  id: 'showSelectedSquare',
                  label: 'Selected Square Highlight',
                  desc: 'Amber frame on active selected piece',
                  value: preferences.showSelectedSquare,
                  toggle: () =>
                    updatePreferences({ showSelectedSquare: !preferences.showSelectedSquare }),
                },
              ].map((item) => (
                <div
                  key={item.id}
                  onClick={item.toggle}
                  className="p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] flex items-center justify-between cursor-pointer transition-colors"
                >
                  <div>
                    <span className="text-xs font-semibold text-[var(--text-primary)] block">
                      {item.label}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {item.desc}
                    </span>
                  </div>

                  <div
                    className={`w-8 h-4.5 rounded-full p-0.5 transition-colors ${
                      item.value ? 'bg-[var(--accent)]' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                        item.value ? 'translate-x-3.5' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Supabase Integration Schema Modal */}
      <Modal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        title="Supabase Profile Sync Architecture"
        subtitle="Prepared data schema for upcoming user profile synchronization"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            The chessboard customization system is architected to save locally immediately in localStorage and seamlessly synchronize with a user’s Supabase profile row (`profiles.chessboard_settings`).
          </p>

          <div className="relative">
            <pre className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-mono text-emerald-400 overflow-x-auto max-h-72">
              {JSON.stringify(getSupabasePayload(), null, 2)}
            </pre>
            <button
              onClick={handleCopySyncPayload}
              className="absolute top-3 right-3 px-2.5 py-1 text-xs rounded-md bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              {copiedSync ? (
                <>
                  <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={() => setIsSyncModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
