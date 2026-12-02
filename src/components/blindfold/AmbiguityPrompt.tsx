/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { HelpCircle, ArrowRight } from 'lucide-react';
import { Move } from 'chess.js';
import { moveToSpokenEnglish } from '../../lib/voiceChessParser';

interface AmbiguityPromptProps {
  candidates: Move[];
  prompt: string;
  onSelectMove: (move: Move) => void;
  onCancel: () => void;
}

export const AmbiguityPrompt: React.FC<AmbiguityPromptProps> = ({
  candidates,
  prompt,
  onSelectMove,
  onCancel,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.98 }}
      className="w-full p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 shadow-lg my-3"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 shrink-0 mt-0.5">
          <HelpCircle className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <h4 className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
            Move Clarification Needed
          </h4>
          <p className="text-xs text-[var(--text-primary)] mt-1">{prompt}</p>

          {/* Quick Choice Buttons */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {candidates.map((cand) => (
              <button
                key={cand.from}
                onClick={() => onSelectMove(cand)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-mono font-medium text-amber-200 transition-colors cursor-pointer"
              >
                <span>{cand.san}</span>
                <span className="text-[10px] text-amber-300 opacity-80">
                  (from {cand.from})
                </span>
                <ArrowRight className="w-3 h-3 text-amber-400" />
              </button>
            ))}
            <button
              onClick={onCancel}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] ml-2 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

