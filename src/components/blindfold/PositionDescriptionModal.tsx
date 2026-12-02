/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Volume2, Shield, EyeOff, Radio } from 'lucide-react';
import { PositionDescriptionResult } from '../../lib/chessPositionDescriber';
import { speechService } from '../../services/speechService';

interface PositionDescriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  description: PositionDescriptionResult | null;
}

export const PositionDescriptionModal: React.FC<PositionDescriptionModalProps> = ({
  isOpen,
  onClose,
  description,
}) => {
  if (!isOpen || !description) return null;

  const handleSpeakFull = () => {
    speechService.speak(description.spokenFullDescription);
  };

  const handleSpeakSummary = () => {
    speechService.speak(description.spokenConciseSummary);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="w-full max-w-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-2xl p-6 shadow-2xl relative max-h-[85vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-violet-500/15 text-violet-400">
                <Radio className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Mental Board Inspection
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Auditory piece coordinates for Move {description.moveNumber}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Audio Controls */}
          <div className="flex items-center gap-2 mt-4">
            <button
              onClick={handleSpeakSummary}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
              Recite Summary
            </button>
            <button
              onClick={handleSpeakFull}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-medium shadow-md transition-all cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Recite All 64 Coordinates
            </button>
          </div>

          {/* Status Alert Banner */}
          <div className="mt-4 p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)] font-medium">Active Turn:</span>
              <span className="font-semibold text-[var(--text-primary)] capitalize">
                {description.turn} to move
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)] font-medium">Material Balance:</span>
              <span className="text-[var(--text-primary)] font-medium">
                {description.materialSummary}
              </span>
            </div>
            {description.lastMoveSpoken && (
              <div className="flex items-center justify-between text-xs pt-1 border-t border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)] font-medium">Last Move:</span>
                <span className="font-mono text-[var(--accent)]">
                  {description.lastMoveSpoken}
                </span>
              </div>
            )}
            {description.isCheck && (
              <div className="text-xs font-semibold text-rose-400 pt-1">
                ⚠️ {description.turn === 'white' ? 'White' : 'Black'} is in Check!
              </div>
            )}
          </div>

          {/* Piece Location Lists */}
          <div className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 text-xs">
            {/* White Pieces */}
            <div className="p-3 rounded-xl bg-[var(--bg-surface)]/70 border border-[var(--border-subtle)]">
              <h4 className="font-semibold text-[var(--text-primary)] mb-2 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-200 inline-block" />
                White Piece Positions
              </h4>
              <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[11px] font-mono">
                <div>
                  <span className="text-[var(--text-muted)]">King:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.whitePieces.kings.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Queen:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.whitePieces.queens.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Rooks:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.whitePieces.rooks.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Bishops:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.whitePieces.bishops.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Knights:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.whitePieces.knights.join(', ') || '—'}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-[var(--text-muted)]">Pawns:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.whitePieces.pawns.join(', ') || '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Black Pieces */}
            <div className="p-3 rounded-xl bg-[var(--bg-surface)]/70 border border-[var(--border-subtle)]">
              <h4 className="font-semibold text-[var(--text-primary)] mb-2 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-800 border border-slate-600 inline-block" />
                Black Piece Positions
              </h4>
              <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[11px] font-mono">
                <div>
                  <span className="text-[var(--text-muted)]">King:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.blackPieces.kings.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Queen:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.blackPieces.queens.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Rooks:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.blackPieces.rooks.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Bishops:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.blackPieces.bishops.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Knights:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.blackPieces.knights.join(', ') || '—'}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-[var(--text-muted)]">Pawns:</span>{' '}
                  <span className="text-[var(--text-primary)]">
                    {description.blackPieces.pawns.join(', ') || '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
              <EyeOff className="w-3.5 h-3.5 text-rose-400" />
              Board remains hidden to train mental imagery
            </span>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

