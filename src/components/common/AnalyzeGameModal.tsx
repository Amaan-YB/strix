/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Upload, FileText, Sparkles, Check, Play } from 'lucide-react';
import { Modal } from './Modal';

interface AnalyzeGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGameLoaded: () => void;
}

const SAMPLE_PGNS = [
  {
    name: 'Italian Game: Classical Giuoco Piano',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+ 8. Nbxd2 d5',
  },
  {
    name: 'Kasparov vs. Topalov (Wijk aan Zee 1999)',
    pgn: '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6',
  },
];

export const AnalyzeGameModal: React.FC<AnalyzeGameModalProps> = ({
  isOpen,
  onClose,
  onGameLoaded,
}) => {
  const [pgnText, setPgnText] = useState(SAMPLE_PGNS[0].pgn);
  const [analyzing, setAnalyzing] = useState(false);

  const handleStartAnalysis = () => {
    setAnalyzing(true);
    setTimeout(() => {
      setAnalyzing(false);
      onGameLoaded();
      onClose();
    }, 800);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Analyze Match with AI Coach"
      subtitle="Import standard PGN or select a classical game to generate move-by-move coaching"
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {/* Sample PGN quick chips */}
        <div>
          <span className="text-xs font-semibold text-[var(--text-muted)] block mb-1.5">
            Quick Sample Games
          </span>
          <div className="flex flex-col gap-1.5">
            {SAMPLE_PGNS.map((item, idx) => (
              <button
                key={idx}
                onClick={() => setPgnText(item.pgn)}
                className={`text-left p-2 rounded-lg text-xs border transition-colors cursor-pointer flex items-center justify-between ${
                  pgnText === item.pgn
                    ? 'border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--text-primary)] font-medium'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-card)]'
                }`}
              >
                <span>{item.name}</span>
                {pgnText === item.pgn && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
              </button>
            ))}
          </div>
        </div>

        {/* PGN Textarea */}
        <div>
          <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
            PGN / Notation Input
          </label>
          <textarea
            rows={4}
            value={pgnText}
            onChange={(e) => setPgnText(e.target.value)}
            placeholder="Paste your PGN game moves here..."
            className="w-full p-3 text-xs font-mono rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
        </div>

        {/* Actions */}
        <div className="pt-2 flex items-center justify-end gap-3 border-t border-[var(--border-subtle)]">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleStartAnalysis}
            disabled={analyzing}
            className="flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            {analyzing ? (
              <span className="animate-pulse">Synthesizing Moves...</span>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Run Coach Review</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
};
