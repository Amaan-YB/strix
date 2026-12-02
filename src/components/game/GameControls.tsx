/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  RotateCcw,
  Repeat,
  RotateCw,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Copy,
  Check,
  AlertTriangle,
  Trophy,
  Play,
} from 'lucide-react';
import { CapturedPieces, GameStatus, PieceType } from '../../types/chess';
import { ChessPiece } from '../chessboard/pieces';
import { PieceStyleId } from '../../types/theme';

interface GameControlsProps {
  status: GameStatus;
  capturedPieces: CapturedPieces;
  pieceStyle: PieceStyleId;
  canUndo: boolean;
  canNavigatePrev: boolean;
  canNavigateNext: boolean;
  onUndo: () => void;
  onNewGame: () => void;
  onFlipBoard: () => void;
  onFirstMove: () => void;
  onPrevMove: () => void;
  onNextMove: () => void;
  onLastMove: () => void;
  onCopyFen: () => Promise<boolean>;
  onCopyPgn: () => Promise<boolean>;
}

export const GameControls: React.FC<GameControlsProps> = ({
  status,
  capturedPieces,
  pieceStyle,
  canUndo,
  canNavigatePrev,
  canNavigateNext,
  onUndo,
  onNewGame,
  onFlipBoard,
  onFirstMove,
  onPrevMove,
  onNextMove,
  onLastMove,
  onCopyFen,
  onCopyPgn,
}) => {
  const [copiedType, setCopiedType] = useState<'fen' | 'pgn' | null>(null);

  const handleCopy = async (type: 'fen' | 'pgn') => {
    const success = type === 'fen' ? await onCopyFen() : await onCopyPgn();
    if (success) {
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Status Banner */}
      <div
        className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
          status.isCheckmate
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
            : status.isDraw
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            : status.isCheck
            ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
            : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-primary)]'
        }`}
      >
        <div className="flex items-center gap-3">
          {status.isCheckmate ? (
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Trophy className="w-4 h-4" />
            </div>
          ) : status.isCheck ? (
            <div className="w-8 h-8 rounded-xl bg-rose-500/20 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
          ) : (
            <div
              className="w-5 h-5 rounded-full border shadow-sm transition-colors"
              style={{
                backgroundColor: status.turn === 'w' ? '#ffffff' : '#1e2430',
                borderColor: status.turn === 'w' ? '#94a3b8' : '#334155',
              }}
            />
          )}

          <div>
            <span className="text-xs font-bold block">{status.statusText}</span>
            <span className="text-[10px] text-[var(--text-muted)]">
              {status.isGameOver ? 'Match Concluded' : 'Official FIDE Rules · chess.js'}
            </span>
          </div>
        </div>

        <button
          onClick={onNewGame}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shadow-sm"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>New Game</span>
        </button>
      </div>

      {/* 2. Captured Pieces & Material Differential */}
      <div className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-2">
        {/* White captures (captured from Black) */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase">
              White
            </span>
            <div className="flex items-center gap-0.5 flex-wrap">
              {capturedPieces.black.map((piece, i) => (
                <div key={i} className="w-4 h-4 shrink-0">
                  <ChessPiece type={piece} color="b" style={pieceStyle} />
                </div>
              ))}
            </div>
          </div>

          {capturedPieces.materialDiff.color === 'w' && (
            <span className="font-mono text-[11px] font-bold text-emerald-400">
              +{capturedPieces.materialDiff.diff}
            </span>
          )}
        </div>

        {/* Black captures (captured from White) */}
        <div className="flex items-center justify-between text-xs pt-1 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase">
              Black
            </span>
            <div className="flex items-center gap-0.5 flex-wrap">
              {capturedPieces.white.map((piece, i) => (
                <div key={i} className="w-4 h-4 shrink-0">
                  <ChessPiece type={piece} color="w" style={pieceStyle} />
                </div>
              ))}
            </div>
          </div>

          {capturedPieces.materialDiff.color === 'b' && (
            <span className="font-mono text-[11px] font-bold text-emerald-400">
              +{capturedPieces.materialDiff.diff}
            </span>
          )}
        </div>
      </div>

      {/* 3. Playback Navigation Bar */}
      <div className="flex items-center justify-between p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
        <div className="flex items-center gap-1">
          <button
            onClick={onFirstMove}
            disabled={!canNavigatePrev}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            title="First move (Home)"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>
          <button
            onClick={onPrevMove}
            disabled={!canNavigatePrev}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            title="Previous move (Left arrow)"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={onNextMove}
            disabled={!canNavigateNext}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            title="Next move (Right arrow)"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={onLastMove}
            disabled={!canNavigateNext}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            title="Latest move (End)"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            title="Undo last move"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          <button
            onClick={onFlipBoard}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
            title="Flip board orientation"
          >
            <Repeat className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Flip</span>
          </button>
        </div>
      </div>

      {/* 4. Export Buttons (FEN & PGN) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => handleCopy('fen')}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-xs font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          {copiedType === 'fen' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">FEN Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Copy FEN</span>
            </>
          )}
        </button>

        <button
          onClick={() => handleCopy('pgn')}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-xs font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          {copiedType === 'pgn' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">PGN Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Copy PGN</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
