/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ExternalLink,
  Sparkles,
  FileText,
  Trash2,
  Eye,
  Calendar,
  Clock,
  Swords,
} from 'lucide-react';
import { ImportedGame } from '../../types/integration';

interface GameCardProps {
  game: ImportedGame;
  onView: (game: ImportedGame) => void;
  onAnalyze: (game: ImportedGame) => void;
  onViewPgn: (game: ImportedGame) => void;
  onDelete: (gameId: string) => void;
}

export const GameCard: React.FC<GameCardProps> = ({
  game,
  onView,
  onAnalyze,
  onViewPgn,
  onDelete,
}) => {
  const isWhite = game.user_color === 'white';
  const isBlack = game.user_color === 'black';

  const opponentName = isWhite
    ? game.black_player
    : isBlack
    ? game.white_player
    : `${game.white_player} vs ${game.black_player}`;

  const opponentRating = isWhite ? game.black_rating : game.white_rating;
  const userRating = isWhite ? game.white_rating : game.black_rating;

  // Outcome determination
  let outcomeText = 'Draw';
  let outcomeBadge = 'bg-slate-500/15 text-slate-300 border-slate-500/30';

  if ((isWhite && game.result === '1-0') || (isBlack && game.result === '0-1')) {
    outcomeText = 'Won';
    outcomeBadge = 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
  } else if ((isWhite && game.result === '0-1') || (isBlack && game.result === '1-0')) {
    outcomeText = 'Lost';
    outcomeBadge = 'bg-rose-500/15 text-rose-400 border-rose-500/30';
  } else if (game.result === '1/2-1/2') {
    outcomeText = 'Draw';
    outcomeBadge = 'bg-blue-500/15 text-blue-300 border-blue-500/30';
  }

  const formattedDate = new Date(game.played_at).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent)]/40 transition-all flex flex-col justify-between gap-3 shadow-md hover:shadow-xl group">
      {/* Card Header: Platform, Time Control, Rated & Outcome */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Platform Badge */}
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border flex items-center gap-1 ${
              game.platform === 'lichess'
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
            }`}
          >
            {game.platform === 'lichess' ? 'Lichess' : 'Chess.com'}
          </span>

          {/* Time control / Class */}
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] capitalize">
            {game.time_class} {game.time_control ? `(${game.time_control})` : ''}
          </span>

          {/* Rated Indicator */}
          {game.is_rated && (
            <span className="text-[10px] font-semibold text-[var(--text-muted)]">
              Rated
            </span>
          )}
        </div>

        {/* Win/Loss/Draw Badge */}
        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${outcomeBadge}`}>
          {outcomeText}
        </span>
      </div>

      {/* Opponent & Match Details */}
      <div className="space-y-1.5 py-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Player Color Indicator */}
            <span
              className={`w-3 h-3 rounded-full border ${
                isWhite
                  ? 'bg-slate-100 border-slate-400'
                  : isBlack
                  ? 'bg-neutral-900 border-neutral-600'
                  : 'bg-neutral-500 border-neutral-400'
              }`}
              title={`You played as ${game.user_color || 'Unknown'}`}
            />
            <span className="text-xs text-[var(--text-muted)]">vs</span>
            <span className="text-sm font-bold text-[var(--text-primary)] truncate max-w-[180px]">
              {opponentName}
            </span>
            {opponentRating && (
              <span className="text-xs font-mono text-[var(--text-muted)]">
                ({opponentRating})
              </span>
            )}
          </div>

          {userRating && (
            <span className="text-xs font-mono text-[var(--text-muted)]" title="Your rating">
              Elo {userRating}
            </span>
          )}
        </div>

        {/* Opening Name & ECO Code */}
        {game.opening_name ? (
          <div className="text-xs text-[var(--accent)] truncate font-medium">
            {game.eco_code ? `${game.eco_code}: ` : ''}
            {game.opening_name}
          </div>
        ) : (
          <div className="text-xs text-[var(--text-muted)] truncate italic">
            Standard Chess Game
          </div>
        )}

        <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)] pt-0.5">
          <span className="flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {formattedDate}
          </span>
          {game.termination && (
            <span className="truncate max-w-[140px]" title={game.termination}>
              • {game.termination}
            </span>
          )}
        </div>
      </div>

      {/* Action Buttons Toolbar */}
      <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onView(game)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Inspect game moves on chessboard"
          >
            <Eye className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>View</span>
          </button>

          <button
            onClick={() => onAnalyze(game)}
            className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 shadow transition-all flex items-center gap-1.5 cursor-pointer"
            title="Run Stockfish evaluation and blunder check"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Analyze</span>
          </button>

          <button
            onClick={() => onViewPgn(game)}
            className="p-1.5 text-xs rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
            title="View PGN text notation"
          >
            <FileText className="w-3.5 h-3.5" />
          </button>

          {game.external_game_url && (
            <a
              href={game.external_game_url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-xs rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-[var(--border-subtle)] transition-colors inline-flex items-center justify-center"
              title="Open original match on external platform"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <button
          onClick={() => onDelete(game.id)}
          className="p-1.5 text-xs rounded-lg text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 transition-colors cursor-pointer"
          title="Delete game from library"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

