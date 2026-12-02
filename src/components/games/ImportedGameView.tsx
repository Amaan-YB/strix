/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Chess } from 'chess.js';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RotateCcw,
  Sparkles,
  Copy,
  Check,
  Play,
  Pause,
  ExternalLink,
  Award,
  Calendar,
  Clock,
  Swords,
  Share2,
  Info,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { Chessboard } from '../chessboard/Chessboard';
import type { MoveClassificationOverlay } from '../chessboard/Chessboard';
import { useChessboard } from '../../context/ChessboardContext';
import { boardFromChess, findKingSquare } from '../../lib/chessUtils';
import { BoardState, PieceColor } from '../../types/chess';
import { ImportedGame } from '../../types/integration';
import { IntegrationService } from '../../services/integrationService';
import { GameAnalysisResult, MoveAnalysis } from '../../types/engine';
import { GameAnalysisView, CLASSIFICATION_COLORS } from '../analysis/GameAnalysisView';

interface ImportedGameViewProps {
  game: ImportedGame;
  onBack: () => void;
}

interface ReplayPosition {
  fen: string;
  boardState: BoardState;
  san: string;
  from: string;
  to: string;
  turn: PieceColor;
  moveNumber: number;
}

export const ImportedGameView: React.FC<ImportedGameViewProps> = ({ game, onBack }) => {
  const { preferences } = useChessboard();

  // Board orientation (default to player's color if known)
  const [isFlipped, setIsFlipped] = useState(game.user_color === 'black');

  // Move playback navigation state
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [copiedPgn, setCopiedPgn] = useState<boolean>(false);

  // Stockfish analysis state
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<GameAnalysisResult | null>(null);
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Auto-fetch existing Stockfish analysis from backend on mount
  useEffect(() => {
    let isMounted = true;
    IntegrationService.getGameAnalysis(game.id)
      .then((existing) => {
        if (isMounted && existing) {
          setAnalysisResult(existing);
        }
      })
      .catch(() => {
        // Ignore errors on initial background fetch
      });

    return () => {
      isMounted = false;
    };
  }, [game.id]);

  // Parse PGN and generate historical positions using authoritative chess.js
  const positions = useMemo<ReplayPosition[]>(() => {
    const list: ReplayPosition[] = [];
    const startingFen = game.starting_fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    try {
      const chess = new Chess(startingFen);
      // Position 0: Starting position
      list.push({
        fen: chess.fen(),
        boardState: boardFromChess(chess),
        san: 'Start',
        from: '',
        to: '',
        turn: chess.turn() as PieceColor,
        moveNumber: 0,
      });

      // Load full PGN to extract moves
      const fullGame = new Chess(startingFen);
      fullGame.loadPgn(game.pgn);
      const history = fullGame.history({ verbose: true });

      const replay = new Chess(startingFen);
      history.forEach((m, idx) => {
        replay.move(m);
        list.push({
          fen: replay.fen(),
          boardState: boardFromChess(replay),
          san: m.san,
          from: m.from,
          to: m.to,
          turn: replay.turn() as PieceColor,
          moveNumber: Math.floor(idx / 2) + 1,
        });
      });
    } catch (err) {
      console.warn('[ImportedGameView] Error parsing PGN:', err);
    }

    return list;
  }, [game.pgn, game.starting_fen]);

  // Map moves by ply (ply = moveIndex + 1)
  const moveAnalysisByPly = useMemo(() => {
    const map = new Map<number, MoveAnalysis>();
    if (analysisResult?.moves) {
      analysisResult.moves.forEach((m) => {
        map.set(m.moveIndex + 1, m);
      });
    }
    return map;
  }, [analysisResult]);

  // Jump to specific ply
  const goToPly = useCallback(
    (ply: number) => {
      const clamped = Math.max(0, Math.min(ply, positions.length - 1));
      setCurrentPly(clamped);
    },
    [positions.length]
  );

  const goToFirst = useCallback(() => goToPly(0), [goToPly]);
  const goToPrev = useCallback(() => goToPly(currentPly - 1), [goToPly, currentPly]);
  const goToNext = useCallback(() => goToPly(currentPly + 1), [goToPly, currentPly]);
  const goToLast = useCallback(() => goToPly(positions.length - 1), [goToPly, positions.length]);

  // Auto-play interval
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isPlaying) {
      timer = setInterval(() => {
        setCurrentPly((prev) => {
          if (prev >= positions.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 900);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, positions.length]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'ArrowLeft') {
        goToPrev();
      } else if (e.key === 'ArrowRight') {
        goToNext();
      } else if (e.key === 'Home') {
        goToFirst();
      } else if (e.key === 'End') {
        goToLast();
      } else if (e.key === 'f' || e.key === 'F') {
        setIsFlipped((prev) => !prev);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goToPrev, goToNext, goToFirst, goToLast]);

  // Current active position
  const activePosition = positions[currentPly] || positions[0];
  const activeMoveAnalysis = currentPly > 0 ? moveAnalysisByPly.get(currentPly) : null;

  // Compute the board classification overlay for the current ply
  const activeMoveClassification: MoveClassificationOverlay | null = useMemo(() => {
    if (currentPly === 0 || !activeMoveAnalysis) return null;
    const pos = positions[currentPly];
    if (!pos || !pos.to) return null;
    return {
      square: pos.to,
      classification: activeMoveAnalysis.classification,
    };
  }, [currentPly, activeMoveAnalysis, positions]);

  // King in check square
  const activeChess = useMemo(() => {
    try {
      return new Chess(activePosition.fen);
    } catch {
      return new Chess();
    }
  }, [activePosition.fen]);

  const kingInCheck = activeChess.inCheck() ? findKingSquare(activeChess, activePosition.turn) : null;

  // Run or re-run Stockfish Analysis
  const handleRunAnalysis = async (force: boolean = false) => {
    try {
      setIsAnalyzing(true);
      setAnalysisError(null);
      const analysis = await IntegrationService.analyzeImportedGame(game.id, 12, force);
      setAnalysisResult(analysis);
      setIsAnalysisModalOpen(true);
    } catch (err: any) {
      console.error('[ImportedGameView] Analysis failed:', err);
      setAnalysisError(err.message || 'Engine analysis failed. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyPgn = async () => {
    try {
      await navigator.clipboard.writeText(game.pgn);
      setCopiedPgn(true);
      setTimeout(() => setCopiedPgn(false), 2000);
    } catch {
      // ignore
    }
  };

  // Group positions into White & Black move pairs for the move history table
  const movePairs = useMemo(() => {
    const pairs: Array<{
      number: number;
      white?: { ply: number; san: string };
      black?: { ply: number; san: string };
    }> = [];
    for (let i = 1; i < positions.length; i += 2) {
      const moveNum = Math.floor((i - 1) / 2) + 1;
      pairs.push({
        number: moveNum,
        white: { ply: i, san: positions[i].san },
        black: i + 1 < positions.length ? { ply: i + 1, san: positions[i + 1].san } : undefined,
      });
    }
    return pairs;
  }, [positions]);

  return (
    <div className="py-6 space-y-6 max-w-6xl mx-auto text-[var(--text-primary)]">
      {/* Top Navigation & Game Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Return to Game Library"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  game.platform === 'lichess'
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                }`}
              >
                {game.platform === 'lichess' ? 'Lichess' : 'Chess.com'}
              </span>

              <span className="text-xs text-[var(--text-muted)] font-mono">
                {game.time_class} {game.time_control ? `• ${game.time_control}` : ''}
              </span>

              {game.is_rated && (
                <span className="text-[10px] font-medium text-[var(--text-muted)]">
                  • Rated
                </span>
              )}

              {/* Accuracy tags if analyzed */}
              {analysisResult && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Acc: W {analysisResult.summary.whiteAccuracy}% / B {analysisResult.summary.blackAccuracy}%
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-bold mt-1">
              <span className={game.user_color === 'white' ? 'text-[var(--accent)] font-extrabold' : ''}>
                {game.white_player}
              </span>{' '}
              <span className="text-xs text-[var(--text-muted)] font-normal">
                ({game.white_rating || '?'})
              </span>{' '}
              <span className="text-xs opacity-40 mx-1">vs</span>{' '}
              <span className={game.user_color === 'black' ? 'text-[var(--accent)] font-extrabold' : ''}>
                {game.black_player}
              </span>{' '}
              <span className="text-xs text-[var(--text-muted)] font-normal">
                ({game.black_rating || '?'})
              </span>
            </h1>
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
          <button
            onClick={handleCopyPgn}
            className="px-3 py-2 text-xs font-medium rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] border border-[var(--border-subtle)] transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Copy PGN to clipboard"
          >
            {copiedPgn ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy PGN</span>
              </>
            )}
          </button>

          {analysisResult ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsAnalysisModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Game Review ({analysisResult.summary.whiteAccuracy}% / {analysisResult.summary.blackAccuracy}%)</span>
              </button>

              <button
                onClick={() => handleRunAnalysis(true)}
                disabled={isAnalyzing}
                className="p-2 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                title="Re-analyze with Stockfish"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => handleRunAnalysis(false)}
              disabled={isAnalyzing}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAnalyzing ? 'Analyzing Game...' : 'Analyze with Stockfish'}</span>
            </button>
          )}

          {game.external_game_url && (
            <a
              href={game.external_game_url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors inline-flex items-center justify-center"
              title="Open match on official platform"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>

      {/* Analysis Error Alert */}
      {analysisError && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <span>{analysisError}</span>
          <button onClick={() => setAnalysisError(null)} className="text-xs font-bold cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Main Board & Playback Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Authoritative Chessboard (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col items-center gap-3">
          <div className="w-full max-w-[560px]">
            <Chessboard
              preferences={preferences}
              boardState={activePosition.boardState}
              isFlipped={isFlipped}
              turn={activePosition.turn}
              kingInCheckSquare={kingInCheck}
              lastMove={
                activePosition.from && activePosition.to
                  ? { from: activePosition.from, to: activePosition.to }
                  : null
              }
              interactive={false}
              moveClassification={activeMoveClassification}
            />
          </div>

          {/* Active Move Chess.com-Style Telemetry Banner */}
          {currentPly > 0 && activeMoveAnalysis && (
            <div className="w-full max-w-[560px] p-3.5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-2.5 shadow-md">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[var(--text-muted)]">
                    {Math.floor((currentPly - 1) / 2) + 1}{currentPly % 2 === 1 ? '.' : '...'}
                  </span>
                  <span className="font-mono font-extrabold text-sm text-[var(--text-primary)]">
                    {activePosition.san}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      CLASSIFICATION_COLORS[activeMoveAnalysis.classification].badge
                    }`}
                  >
                    {CLASSIFICATION_COLORS[activeMoveAnalysis.classification].symbol}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono">
                  {activeMoveAnalysis.bestMove.san !== activePosition.san && (
                    <span className="text-[var(--text-muted)]">
                      Best: <span className="text-emerald-400 font-bold">{activeMoveAnalysis.bestMove.san}</span>
                    </span>
                  )}
                  {activeMoveAnalysis.centipawnLoss > 15 && (
                    <span className="text-rose-400 font-semibold">
                      -{(activeMoveAnalysis.centipawnLoss / 100).toFixed(1)} pawns
                    </span>
                  )}
                </div>
              </div>

              <div className="text-xs text-[var(--text-secondary)] leading-relaxed flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                <span>
                  {activeMoveAnalysis.explanation ||
                    `Move classified as ${activeMoveAnalysis.classification}. Best was ${activeMoveAnalysis.bestMove.san}.`}
                </span>
              </div>
            </div>
          )}

          {/* Replay Controls Toolbar */}
          <div className="w-full max-w-[560px] p-3 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-between shadow-lg">
            {/* Flip Board Button */}
            <button
              onClick={() => setIsFlipped((prev) => !prev)}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
              title="Flip board orientation (F)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {/* Stepping Navigation Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={goToFirst}
                disabled={currentPly === 0}
                className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="First move (Home)"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>

              <button
                onClick={goToPrev}
                disabled={currentPly === 0}
                className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Previous move (Left arrow)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Play / Pause Toggle */}
              <button
                onClick={() => setIsPlaying((prev) => !prev)}
                className="p-2 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 shadow-sm transition-opacity cursor-pointer mx-1"
                title={isPlaying ? 'Pause replay (Space)' : 'Auto-play moves (Space)'}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>

              <button
                onClick={goToNext}
                disabled={currentPly >= positions.length - 1}
                className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Next move (Right arrow)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={goToLast}
                disabled={currentPly >= positions.length - 1}
                className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Last move (End)"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>

            {/* Current Move Indicator */}
            <span className="font-mono text-xs font-semibold text-[var(--text-muted)] px-2">
              Ply {currentPly} / {positions.length - 1}
            </span>
          </div>
        </div>

        {/* Right Column: Move Notation & Metadata Panel (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Game Overview Card */}
          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-3">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">Result</span>
              <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                {game.result}
              </span>
            </div>

            {game.opening_name && (
              <div className="text-xs">
                <span className="text-[var(--text-muted)] block text-[10px] uppercase font-semibold">
                  Opening
                </span>
                <span className="text-[var(--accent)] font-medium">
                  {game.eco_code ? `${game.eco_code}: ` : ''}
                  {game.opening_name}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <div>
                <span className="text-[var(--text-muted)] block text-[10px] uppercase font-semibold">
                  Played On
                </span>
                <span className="text-[var(--text-secondary)] font-mono">
                  {new Date(game.played_at).toLocaleDateString()}
                </span>
              </div>
              {game.termination && (
                <div>
                  <span className="text-[var(--text-muted)] block text-[10px] uppercase font-semibold">
                    Termination
                  </span>
                  <span className="text-[var(--text-secondary)] truncate block">
                    {game.termination}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Move History Table with Chess.com-Style Classification Badges */}
          <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden shadow-lg flex flex-col h-[420px]">
            <div className="p-3 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Move History {analysisResult ? '· Review Active' : ''}
              </span>
              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                {positions.length - 1} Half-moves
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-2 divide-y divide-[var(--border-subtle)]/40 font-mono text-xs">
              {movePairs.map((pair) => {
                const whiteAnalysis = pair.white ? moveAnalysisByPly.get(pair.white.ply) : null;
                const blackAnalysis = pair.black ? moveAnalysisByPly.get(pair.black.ply) : null;

                const whiteStyling = whiteAnalysis ? CLASSIFICATION_COLORS[whiteAnalysis.classification] : null;
                const blackStyling = blackAnalysis ? CLASSIFICATION_COLORS[blackAnalysis.classification] : null;

                return (
                  <div key={pair.number} className="grid grid-cols-12 py-1.5 px-2 items-center hover:bg-[var(--bg-surface)]/40 rounded-lg">
                    <span className="col-span-2 text-[var(--text-muted)] font-bold text-[11px]">
                      {pair.number}.
                    </span>

                    {/* White Move */}
                    {pair.white && (
                      <button
                        onClick={() => goToPly(pair.white!.ply)}
                        className={`col-span-5 text-left px-2 py-1 rounded transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                          currentPly === pair.white.ply
                            ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-bold shadow-sm'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <span className="truncate">{pair.white.san}</span>
                        {whiteStyling && (
                          <span
                            className={`px-1 py-0.2 rounded text-[8px] font-bold shrink-0 ${whiteStyling.badge}`}
                            title={`${whiteAnalysis?.classification}${whiteAnalysis && whiteAnalysis.centipawnLoss > 15 ? ` (-${(whiteAnalysis.centipawnLoss/100).toFixed(1)} pawns)` : ''}`}
                          >
                            {whiteStyling.symbol}
                          </span>
                        )}
                      </button>
                    )}

                    {/* Black Move */}
                    {pair.black ? (
                      <button
                        onClick={() => goToPly(pair.black!.ply)}
                        className={`col-span-5 text-left px-2 py-1 rounded transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                          currentPly === pair.black.ply
                            ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-bold shadow-sm'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <span className="truncate">{pair.black.san}</span>
                        {blackStyling && (
                          <span
                            className={`px-1 py-0.2 rounded text-[8px] font-bold shrink-0 ${blackStyling.badge}`}
                            title={`${blackAnalysis?.classification}${blackAnalysis && blackAnalysis.centipawnLoss > 15 ? ` (-${(blackAnalysis.centipawnLoss/100).toFixed(1)} pawns)` : ''}`}
                          >
                            {blackStyling.symbol}
                          </span>
                        )}
                      </button>
                    ) : (
                      <span className="col-span-5" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick FEN snippet footer */}
            <div className="p-2 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30 text-[10px] font-mono text-[var(--text-muted)] truncate px-3">
              FEN: {activePosition.fen}
            </div>
          </div>
        </div>
      </div>

      {/* Full Stockfish Game Analysis Modal */}
      {analysisResult && isAnalysisModalOpen && (
        <GameAnalysisView
          analysis={analysisResult}
          onClose={() => setIsAnalysisModalOpen(false)}
          onSelectMove={(moveIndex) => {
            // Move index in analysisResult corresponds to ply: moveIndex + 1
            goToPly(moveIndex + 1);
            setIsAnalysisModalOpen(false);
          }}
          selectedMoveIndex={currentPly > 0 ? currentPly - 1 : null}
        />
      )}
    </div>
  );
};
