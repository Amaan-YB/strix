/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect } from 'react';
import { Volume2, History } from 'lucide-react';
import { moveToSpokenEnglish } from '../../lib/voiceChessParser';
import { speechService } from '../../services/speechService';

export interface BlindfoldMoveItem {
  san: string;
  from: string;
  to: string;
  piece: string;
  color: 'w' | 'b';
  spokenText: string;
  timestamp: string;
}

interface BlindfoldMoveHistoryProps {
  moves: BlindfoldMoveItem[];
  playerColor: 'white' | 'black';
  botName: string;
}

export const BlindfoldMoveHistory: React.FC<BlindfoldMoveHistoryProps> = ({
  moves,
  playerColor,
  botName,
}) => {
  const scrollEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest move
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [moves.length]);

  // Group into pairs (1. White Move, Black Move)
  const movePairs: { number: number; white?: BlindfoldMoveItem; black?: BlindfoldMoveItem }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({
      number: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  const handleSpeakMove = (moveItem: BlindfoldMoveItem) => {
    const actor =
      (moveItem.color === 'w' && playerColor === 'white') ||
      (moveItem.color === 'b' && playerColor === 'black')
        ? 'You played'
        : `${botName} played`;
    speechService.speak(`${actor} ${moveItem.spokenText}`);
  };

  return (
    <div className="flex flex-col h-full rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/60">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--accent)]" />
          <h4 className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider">
            Blindfold Move Notation
          </h4>
        </div>
        <span className="text-[11px] font-mono text-[var(--text-muted)]">
          {moves.length} {moves.length === 1 ? 'ply' : 'plies'}
        </span>
      </div>

      {/* Move List */}
      <div className="flex-1 p-3 overflow-y-auto space-y-1.5 min-h-[220px] max-h-[380px] text-xs">
        {movePairs.length === 0 ? (
          <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center p-6 text-[var(--text-muted)]">
            <History className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-xs">No moves played yet.</p>
            <p className="text-[11px] mt-1 opacity-75">
              Spoken moves will be recorded in this transcript.
            </p>
          </div>
        ) : (
          movePairs.map((pair) => (
            <div
              key={pair.number}
              className="grid grid-cols-12 items-center py-1.5 px-2 rounded-lg hover:bg-[var(--bg-surface)] transition-colors border border-transparent hover:border-[var(--border-subtle)]"
            >
              <span className="col-span-2 font-mono text-[var(--text-muted)] font-semibold">
                {pair.number}.
              </span>

              {/* White Move */}
              <div className="col-span-5 flex items-center justify-between pr-2">
                {pair.white ? (
                  <button
                    onClick={() => handleSpeakMove(pair.white!)}
                    className="flex items-center gap-1.5 text-left font-mono font-medium text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors group cursor-pointer"
                    title={pair.white.spokenText}
                  >
                    <span>{pair.white.san}</span>
                    <Volume2 className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-[var(--accent)]" />
                  </button>
                ) : (
                  <span className="text-[var(--text-muted)]">...</span>
                )}
              </div>

              {/* Black Move */}
              <div className="col-span-5 flex items-center justify-between">
                {pair.black ? (
                  <button
                    onClick={() => handleSpeakMove(pair.black!)}
                    className="flex items-center gap-1.5 text-left font-mono font-medium text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors group cursor-pointer"
                    title={pair.black.spokenText}
                  >
                    <span>{pair.black.san}</span>
                    <Volume2 className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-[var(--accent)]" />
                  </button>
                ) : (
                  <span className="text-[var(--text-muted)]">...</span>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={scrollEndRef} />
      </div>
    </div>
  );
};

