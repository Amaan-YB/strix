/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { MovePair } from '../../types/chess';
import { ScrollText, ArrowRight } from 'lucide-react';

interface MoveHistoryProps {
  movePairs: MovePair[];
  currentPly: number | null;
  totalPlies: number;
  onSelectPly: (ply: number) => void;
}

export const MoveHistory: React.FC<MoveHistoryProps> = ({
  movePairs,
  currentPly,
  totalPlies,
  onSelectPly,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const activePly = currentPly === null ? totalPlies : currentPly;

  // Auto-scroll to the bottom when new moves are played
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [totalPlies]);

  return (
    <div className="flex flex-col h-full rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden shadow-sm">
      {/* Top Header */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-secondary)]/50">
        <div className="flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-[var(--accent)]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            Move Notation
          </span>
        </div>
        <span className="text-[11px] font-mono text-[var(--text-muted)]">
          {totalPlies} {totalPlies === 1 ? 'ply' : 'plies'}
        </span>
      </div>

      {/* Move List */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto p-2 space-y-1 max-h-[340px] text-xs font-mono select-none"
      >
        {movePairs.length === 0 ? (
          <div className="text-center py-10 text-[var(--text-muted)] text-xs">
            <span>No moves yet. Make a move on the board!</span>
          </div>
        ) : (
          movePairs.map((pair) => {
            const whitePly = (pair.moveNumber - 1) * 2 + 1;
            const blackPly = whitePly + 1;
            const isWhiteActive = activePly === whitePly;
            const isBlackActive = activePly === blackPly;

            return (
              <div
                key={pair.moveNumber}
                className="grid grid-cols-12 items-center px-2 py-1 rounded-lg hover:bg-[var(--bg-secondary)] transition-colors"
              >
                {/* Move Number */}
                <span className="col-span-2 text-[var(--text-muted)] text-[11px]">
                  {pair.moveNumber}.
                </span>

                {/* White Move */}
                <div className="col-span-5 pr-1">
                  {pair.white && (
                    <button
                      onClick={() => onSelectPly(whitePly)}
                      className={`w-full text-left px-2 py-1 rounded transition-colors cursor-pointer truncate ${
                        isWhiteActive
                          ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-bold shadow-sm'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      {pair.white.san}
                    </button>
                  )}
                </div>

                {/* Black Move */}
                <div className="col-span-5 pl-1">
                  {pair.black && (
                    <button
                      onClick={() => onSelectPly(blackPly)}
                      className={`w-full text-left px-2 py-1 rounded transition-colors cursor-pointer truncate ${
                        isBlackActive
                          ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-bold shadow-sm'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      {pair.black.san}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Historical Browsing Indicator */}
      {currentPly !== null && currentPly < totalPlies && (
        <div className="px-3 py-2 bg-amber-500/10 border-t border-amber-500/20 text-[11px] text-amber-300 flex items-center justify-between">
          <span>Viewing move {currentPly} / {totalPlies}</span>
          <button
            onClick={() => onSelectPly(totalPlies)}
            className="font-semibold underline hover:text-white cursor-pointer"
          >
            Snap to Current
          </button>
        </div>
      )}
    </div>
  );
};
