/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Volume2, Flame, Sparkles, BrainCircuit } from 'lucide-react';
import coachTal from '../../assets/images/coach_mikhail_tal.jpg';
import { speechService } from '../../services/speechService';

export interface TalHintData {
  bestMoveSan: string;
  bestMoveUci: string;
  score: string;
  advice: string;
  isEngineOnly?: boolean;
}

interface TalHintModalProps {
  isOpen: boolean;
  onClose: () => void;
  hintData: TalHintData | null;
  isLoading: boolean;
}

export const TalHintModal: React.FC<TalHintModalProps> = ({
  isOpen,
  onClose,
  hintData,
  isLoading,
}) => {
  if (!isOpen) return null;

  const handleSpeakHint = () => {
    if (!hintData) return;
    const cleanAdvice = hintData.advice.replace(/\*/g, '').replace(/\[.*?\]/g, '');
    speechService.speak(
      `Mikhail Tal advises: Best move is ${hintData.bestMoveSan}. ${cleanAdvice}`
    );
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="w-full max-w-md bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-2xl p-6 shadow-2xl relative"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-3">
              <div className="relative">
                <img
                  src={coachTal}
                  alt="Mikhail Tal"
                  className="w-11 h-11 rounded-full object-cover border-2 border-amber-500/50 shadow-md"
                />
                <div className="absolute -bottom-1 -right-1 p-0.5 rounded-full bg-amber-500 text-black">
                  <Flame className="w-3 h-3" />
                </div>
              </div>
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Mikhail Tal's Tactical Hint
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Ground-truth Stockfish 19 + The Magician from Riga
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

          {/* Loading or Content */}
          <div className="mt-4">
            {isLoading ? (
              <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
                <BrainCircuit className="w-8 h-8 text-amber-400 animate-pulse" />
                <p className="text-xs text-[var(--text-muted)]">
                  Consulting Stockfish 19 and calculating tactical lines...
                </p>
              </div>
            ) : hintData ? (
              <div className="space-y-4">
                {/* Engine Best Move Banner */}
                <div className="p-3 rounded-xl bg-gradient-to-r from-amber-500/15 to-emerald-500/15 border border-amber-500/30 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-semibold tracking-wider text-amber-400 block">
                      Recommended Move
                    </span>
                    <span className="text-lg font-mono font-bold text-[var(--text-primary)]">
                      {hintData.bestMoveSan}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-semibold tracking-wider text-[var(--text-muted)] block">
                      Evaluation
                    </span>
                    <span className="text-xs font-mono font-semibold text-emerald-400">
                      {hintData.score}
                    </span>
                  </div>
                </div>

                {/* Tal's Commentary */}
                <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] leading-relaxed max-h-48 overflow-y-auto">
                  <p className="italic text-[var(--text-secondary)] mb-2 text-[11px]">
                    "You must take your opponent into a deep dark forest where 2+2=5, and the path leading out is only wide enough for one."
                  </p>
                  <p className="whitespace-pre-line font-medium">
                    {hintData.advice}
                  </p>
                </div>

                {/* Speak Hint Aloud */}
                <button
                  onClick={handleSpeakHint}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-medium shadow-md transition-all cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Read Hint Aloud
                </button>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">
                No hint available for this position.
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

