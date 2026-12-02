/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useChessGame } from '../../hooks/useChessGame';
import { useChessboard } from '../../context/ChessboardContext';
import { Chessboard } from '../chessboard/Chessboard';
import { GameControls } from './GameControls';
import { MoveHistory } from './MoveHistory';
import { EvaluationBar } from '../analysis/EvaluationBar';
import { EnginePanel } from '../analysis/EnginePanel';
import { GameAnalysisView } from '../analysis/GameAnalysisView';
import { EngineService } from '../../services/engineService';
import { EngineEvaluation, GameAnalysisResult } from '../../types/engine';
import { Sliders, FlaskConical, RotateCcw, ChevronDown, Check, Sparkles } from 'lucide-react';
import { LiquidMetalButton } from '../ui/liquid-metal-button';

const TEST_POSITIONS: Record<string, { name: string; fen: string; desc: string }> = {
  start: {
    name: 'Standard New Game',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    desc: 'Standard initial tournament position',
  },
  castling: {
    name: 'Castling Test (O-O & O-O-O)',
    fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',
    desc: 'Kings & Rooks ready for Kingside or Queenside castling for both sides',
  },
  enPassant: {
    name: 'En Passant Test',
    fen: 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2',
    desc: 'Black played d5; White e5 pawn can capture en passant with exd6',
  },
  promotion: {
    name: 'Pawn Promotion Test',
    fen: '8/4P3/8/8/8/8/4p3/k3K3 w - - 0 1',
    desc: 'White pawn on e7 can push to e8; Black pawn on e2 can push to e1',
  },
  checkmate: {
    name: "Scholar's Mate Threat",
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    desc: 'White Qxf7# delivers immediate checkmate on the next move',
  },
  stalemate: {
    name: 'Stalemate Test',
    fen: 'k7/8/1Q6/8/8/8/8/4K3 b - - 0 1',
    desc: 'Black king on a8 has no legal moves and is not in check (Stalemate)',
  },
  insufficient: {
    name: 'Insufficient Material Test',
    fen: '8/8/8/8/8/5k2/8/4K1B1 w - - 0 1',
    desc: 'King and Bishop vs King cannot force checkmate (automatic draw)',
  },
};

interface PlayChessViewProps {
  onCustomizeBoard?: () => void;
}

export const PlayChessView: React.FC<PlayChessViewProps> = ({ onCustomizeBoard }) => {
  const { preferences } = useChessboard();
  const game = useChessGame();
  const [selectedPreset, setSelectedPreset] = useState<string>('start');
  const [presetDropdownOpen, setPresetDropdownOpen] = useState(false);

  // Engine evaluation states
  const [evaluation, setEvaluation] = useState<EngineEvaluation | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isAutoAnalyze, setIsAutoAnalyze] = useState<boolean>(true);
  const [selectedDepth, setSelectedDepth] = useState<number>(15);
  const [selectedMultiPV, setSelectedMultiPV] = useState<number>(1);
  const [showBestMoveArrow, setShowBestMoveArrow] = useState<boolean>(true);
  const [previewArrow, setPreviewArrow] = useState<{ from: string; to: string } | null>(null);

  // Full Game Analysis states
  const [isGameAnalysisOpen, setIsGameAnalysisOpen] = useState<boolean>(false);
  const [gameAnalysisData, setGameAnalysisData] = useState<GameAnalysisResult | null>(null);
  const [isAnalyzingGame, setIsAnalyzingGame] = useState<boolean>(false);
  const [selectedAnalysisMove, setSelectedAnalysisMove] = useState<number | null>(null);

  // AbortController ref for canceling stale engine requests
  const abortControllerRef = useRef<AbortController | null>(null);

  // Trigger evaluation of current board position
  const triggerAnalysis = useCallback(
    async (fenToAnalyze: string, depth: number, multiPV: number) => {
      // Abort previous in-flight request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsAnalyzing(true);
      try {
        const evalResult = await EngineService.analyzePosition(
          fenToAnalyze,
          depth,
          multiPV,
          controller.signal
        );
        setEvaluation(evalResult);
        setPreviewArrow(null);
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.warn('[PlayChessView] Analysis request failed:', err);
        }
      } finally {
        if (abortControllerRef.current === controller) {
          setIsAnalyzing(false);
          abortControllerRef.current = null;
        }
      }
    },
    []
  );

  // Effect to automatically run analysis on position changes
  useEffect(() => {
    if (!isAutoAnalyze) return;

    // Small debounce so rapid moves or scrub navigation don't flood the engine
    const timer = setTimeout(() => {
      triggerAnalysis(game.fen, selectedDepth, selectedMultiPV);
    }, 200);

    return () => clearTimeout(timer);
  }, [game.fen, isAutoAnalyze, selectedDepth, selectedMultiPV, triggerAnalysis]);

  // Handle Preset Selection
  const handleSelectPreset = (key: string) => {
    setSelectedPreset(key);
    game.resetGame(TEST_POSITIONS[key].fen);
    setPresetDropdownOpen(false);
  };

  // Manual Trigger
  const handleManualAnalyze = () => {
    triggerAnalysis(game.fen, selectedDepth, selectedMultiPV);
  };

  const handleStopAnalyze = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsAnalyzing(false);
  };

  // Preview move arrow from Multi-PV line
  const handlePreviewMove = (moveUci: string) => {
    if (moveUci && moveUci.length >= 4) {
      setPreviewArrow({
        from: moveUci.slice(0, 2),
        to: moveUci.slice(2, 4),
      });
    }
  };

  // Full Game Review handler
  const handleOpenGameReview = async () => {
    if (game.history.length === 0) return;

    setIsAnalyzingGame(true);
    try {
      const reviewResult = await EngineService.analyzeGame(game.pgn, 12);
      setGameAnalysisData(reviewResult);
      setIsGameAnalysisOpen(true);
    } catch (err: any) {
      console.error('[PlayChessView] Full game analysis error:', err);
    } finally {
      setIsAnalyzingGame(false);
    }
  };

  // Jump board position from Game Analysis view
  const handleSelectGameReviewMove = (moveIndex: number) => {
    setSelectedAnalysisMove(moveIndex);
    game.goToMove(moveIndex + 1);
  };

  // Best move arrow source/target
  const activeArrow = previewArrow
    ? previewArrow
    : showBestMoveArrow && evaluation?.bestMove?.from && evaluation?.bestMove?.to
    ? { from: evaluation.bestMove.from, to: evaluation.bestMove.to }
    : null;

  return (
    <div className="py-6 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] font-mono">
            Stockfish 19 UCI Engine · chess.js FIDE Rules
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Chess Arena & Engine Analysis
          </h1>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Test Preset Dropdown */}
          <div className="relative">
            <button
              onClick={() => setPresetDropdownOpen(!presetDropdownOpen)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Test Scenarios</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>

            {presetDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setPresetDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl p-1.5 z-50 space-y-1">
                  <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                    Rule Verification Presets
                  </div>
                  {Object.entries(TEST_POSITIONS).map(([key, item]) => (
                    <button
                      key={key}
                      onClick={() => handleSelectPreset(key)}
                      className={`w-full text-left p-2 rounded-lg text-xs transition-colors cursor-pointer flex flex-col ${
                        selectedPreset === key
                          ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>{item.name}</span>
                        {selectedPreset === key && <Check className="w-3.5 h-3.5" />}
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)] mt-0.5">
                        {item.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Game Review Quick Trigger */}
          <button
            onClick={handleOpenGameReview}
            disabled={game.history.length === 0 || isAnalyzingGame}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAnalyzingGame ? 'Analyzing Game...' : 'Game Review'}</span>
          </button>

          <LiquidMetalButton
            label="New Game"
            onClick={() => game.resetGame()}
            icon={<RotateCcw className="w-3.5 h-3.5 text-emerald-400" />}
          />

          {onCustomizeBoard && (
            <button
              onClick={onCustomizeBoard}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">Appearance</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Game Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Authoritative Chessboard & Evaluation Bar */}
        <div className="lg:col-span-7 xl:col-span-7 flex flex-col items-center">
          <div className="w-full p-4 sm:p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl flex items-center justify-center gap-3 sm:gap-4">
            {/* Real-time Vertical Evaluation Bar */}
            <div className="h-[320px] sm:h-[420px] lg:h-[460px] flex items-center shrink-0">
              <EvaluationBar
                score={evaluation ? evaluation.score : null}
                mate={evaluation ? evaluation.mate : null}
                isFlipped={game.isFlipped}
                isAnalyzing={isAnalyzing}
              />
            </div>

            {/* Chessboard with SVG Piece Set & Best Move Arrow */}
            <div className="flex-1 max-w-[480px]">
              <Chessboard
                preferences={preferences}
                boardState={game.boardState}
                selectedSquare={game.selectedSquare}
                legalMoves={game.legalMoves}
                legalCaptures={game.legalCaptures}
                lastMove={game.lastMove}
                kingInCheckSquare={game.kingInCheckSquare}
                turn={game.status.turn}
                isFlipped={game.isFlipped}
                promotionPrompt={game.promotionPrompt}
                onSquareClick={game.selectSquare}
                onSelectPromotion={game.completePromotion}
                onCancelPromotion={game.cancelPromotion}
                bestMoveArrow={activeArrow}
                interactive={true}
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Game Controls, Move History & Engine Analysis Panel */}
        <div className="lg:col-span-5 xl:col-span-5 space-y-5">
          {/* Engine Analysis Panel (Stockfish 19 WASM) */}
          <EnginePanel
            evaluation={evaluation}
            isAnalyzing={isAnalyzing}
            isAutoAnalyze={isAutoAnalyze}
            selectedDepth={selectedDepth}
            selectedMultiPV={selectedMultiPV}
            showBestMoveArrow={showBestMoveArrow}
            onToggleAutoAnalyze={() => setIsAutoAnalyze(!isAutoAnalyze)}
            onManualAnalyze={handleManualAnalyze}
            onStopAnalyze={handleStopAnalyze}
            onChangeDepth={setSelectedDepth}
            onChangeMultiPV={setSelectedMultiPV}
            onToggleArrow={() => setShowBestMoveArrow(!showBestMoveArrow)}
            onPreviewMove={handlePreviewMove}
            onOpenGameAnalysis={handleOpenGameReview}
            canAnalyzeGame={game.history.length > 0}
          />

          {/* Game Controls Panel */}
          <GameControls
            status={game.status}
            capturedPieces={game.capturedPieces}
            pieceStyle={preferences.pieceStyle}
            canUndo={game.history.length > 0}
            canNavigatePrev={
              game.viewingPly !== null ? game.viewingPly > 0 : game.history.length > 0
            }
            canNavigateNext={
              game.viewingPly !== null && game.viewingPly < game.history.length
            }
            onUndo={game.undo}
            onNewGame={() => game.resetGame()}
            onFlipBoard={game.flipBoard}
            onFirstMove={game.goToFirstMove}
            onPrevMove={game.goToPreviousMove}
            onNextMove={game.goToNextMove}
            onLastMove={game.goToLastMove}
            onCopyFen={game.copyFen}
            onCopyPgn={game.copyPgn}
          />

          {/* Move History Table */}
          <MoveHistory
            movePairs={game.movePairs}
            currentPly={game.viewingPly}
            totalPlies={game.history.length}
            onSelectPly={game.goToMove}
          />
        </div>
      </div>

      {/* Full Game Analysis Modal */}
      {isGameAnalysisOpen && gameAnalysisData && (
        <GameAnalysisView
          analysis={gameAnalysisData}
          onClose={() => setIsGameAnalysisOpen(false)}
          onSelectMove={handleSelectGameReviewMove}
          selectedMoveIndex={selectedAnalysisMove}
        />
      )}
    </div>
  );
};
