/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'framer-motion';

interface EvaluationBarProps {
  score: number | null; // Centipawns normalized to White perspective (+ White, - Black)
  mate: number | null;  // Mate in N (+ White, - Black)
  isFlipped?: boolean;  // True if Black is at the bottom
  isAnalyzing?: boolean;
  className?: string;
}

export const EvaluationBar: React.FC<EvaluationBarProps> = ({
  score,
  mate,
  isFlipped = false,
  isAnalyzing = false,
  className = '',
}) => {
  // Calculate percentage of White's bar (0% to 100%)
  // Default is 50% (even)
  let whitePercent = 50;

  if (mate !== null) {
    // Mate in N
    whitePercent = mate > 0 ? 100 : 0;
  } else if (score !== null) {
    // Convert centipawns (-1000 to +1000) using a smooth sigmoid-like mapping
    // At +400 cp (4 pawns up), bar is ~90% white; at -400 cp, ~10% white
    const clampedCp = Math.max(-1200, Math.min(1200, score));
    // Logistic function: P = 1 / (1 + 10^(-cp / 400))
    const winProb = 1 / (1 + Math.pow(10, -clampedCp / 400));
    whitePercent = Math.max(5, Math.min(95, winProb * 100));
  }

  // Format label text
  let label = '0.0';
  if (mate !== null) {
    label = mate > 0 ? `M${mate}` : `-M${Math.abs(mate)}`;
  } else if (score !== null) {
    const pawns = (score / 100).toFixed(1);
    label = score > 0 ? `+${pawns}` : `${pawns}`;
    if (label === '-0.0') label = '0.0';
  }

  // Bar orientation:
  // If not flipped (White at bottom), White fill is at bottom (`bottom: 0`, `height: whitePercent%`).
  // If flipped (Black at bottom), White fill is at top (`top: 0`, `height: whitePercent%`).
  const whiteHeight = `${whitePercent}%`;
  const isWhiteWinning = (mate !== null && mate > 0) || (score !== null && score > 0);

  return (
    <div
      className={`relative flex flex-col items-center justify-between w-7 sm:w-8 h-full rounded-lg overflow-hidden border border-[var(--border-subtle)] shadow-lg bg-neutral-900 select-none ${className}`}
      title={`Evaluation: ${label} (${isWhiteWinning ? 'White is favored' : 'Black is favored'})`}
    >
      {/* Black's section background (dark neutral) */}
      <div className="absolute inset-0 bg-[#1e232a]" />

      {/* White's section animated fill */}
      <motion.div
        className="absolute w-full bg-slate-100"
        initial={false}
        animate={{
          height: whiteHeight,
          bottom: isFlipped ? undefined : 0,
          top: isFlipped ? 0 : undefined,
        }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        style={{
          boxShadow: 'inset 0 1px 3px rgba(255,255,255,0.6)',
        }}
      />

      {/* Score Badge */}
      <div
        className={`relative z-10 w-full py-1.5 flex flex-col items-center justify-center font-mono font-bold text-[10px] sm:text-[11px] leading-tight transition-colors ${
          (isFlipped ? whitePercent < 50 : whitePercent > 50)
            ? 'text-neutral-900'
            : 'text-slate-100'
        }`}
        style={{
          marginTop: isFlipped
            ? whitePercent > 50
              ? '4px'
              : 'auto'
            : whitePercent > 50
            ? 'auto'
            : '4px',
          marginBottom: isFlipped
            ? whitePercent > 50
              ? 'auto'
              : '4px'
            : whitePercent > 50
            ? '4px'
            : 'auto',
        }}
      >
        <span className="drop-shadow-xs">{label}</span>
        {isAnalyzing && (
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping mt-0.5" />
        )}
      </div>
    </div>
  );
};
