/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chess, Square } from 'chess.js';
import { motion, AnimatePresence } from 'motion/react';
import { BotProfile, TimeControlOption, PlayerColor } from '../../types/bot';
import { BOT_PROFILES, TIME_CONTROLS } from '../../services/botProfiles';
import { BotService } from '../../services/botService';
import { IntegrationService } from '../../services/integrationService';
import { Chessboard } from '../chessboard/Chessboard';
import { useChessboard } from '../../context/ChessboardContext';
import { boardFromChess, findKingSquare } from '../../lib/chessUtils';
import { PieceColor, PieceType, PromotionPrompt } from '../../types/chess';
import { BotSelectionView } from './BotSelectionView';
import {
  Swords,
  RotateCcw,
  Flag,
  Handshake,
  Clock,
  Sparkles,
  Award,
  ChevronLeft,
  Volume2,
  VolumeX,
  Play,
  Share2,
  ExternalLink,
  Bot as BotIcon,
  CheckCircle2,
} from 'lucide-react';

interface PlayBotsViewProps {
  onReviewGame?: (gameId: string) => void;
  onNavigateToLibrary?: () => void;
}

export const PlayBotsView: React.FC<PlayBotsViewProps> = ({
  onReviewGame,
  onNavigateToLibrary,
}) => {
  const { preferences } = useChessboard();

  // Bot setup state
  const [inGame, setInGame] = useState<boolean>(false);
  const [selectedBot, setSelectedBot] = useState<BotProfile>(BOT_PROFILES[0]);
  const [selectedColor, setSelectedColor] = useState<PlayerColor>('white');
  const [selectedTimeControl, setSelectedTimeControl] = useState<TimeControlOption>(TIME_CONTROLS[2]); // 10 min default

  // Active game logic state
  const [game, setGame] = useState<Chess>(() => new Chess());
  const [playerActualColor, setPlayerActualColor] = useState<'white' | 'black'>('white');
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [promotionPrompt, setPromotionPrompt] = useState<PromotionPrompt | null>(null);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);

  // Bot state
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);
  const [botChatter, setBotChatter] = useState<string>('');

  // Clocks
  const [whiteTimeRemaining, setWhiteTimeRemaining] = useState<number>(600);
  const [blackTimeRemaining, setBlackTimeRemaining] = useState<number>(600);
  const clockIntervalRef = useRef<any>(null);

  // Game over state
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [gameResult, setGameResult] = useState<string | null>(null);
  const [gameTermination, setGameTermination] = useState<string>('');
  const [savedGameId, setSavedGameId] = useState<string | null>(null);
  const [isSavingGame, setIsSavingGame] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  // Abort controller for bot thinking
  const botAbortControllerRef = useRef<AbortController | null>(null);

  // Move history
  const moveHistory = game.history();

  // Synchronize clocks
  useEffect(() => {
    if (!inGame || gameOver || selectedTimeControl.minutes === 0) {
      if (clockIntervalRef.current) clearInterval(clockIntervalRef.current);
      return;
    }

    clockIntervalRef.current = setInterval(() => {
      const turn = game.turn();
      if (turn === 'w') {
        setWhiteTimeRemaining((prev) => {
          if (prev <= 1) {
            handleTimeOut('white');
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTimeRemaining((prev) => {
          if (prev <= 1) {
            handleTimeOut('black');
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => {
      if (clockIntervalRef.current) clearInterval(clockIntervalRef.current);
    };
  }, [inGame, gameOver, game.turn(), selectedTimeControl.minutes]);

  // Handle Timeout
  const handleTimeOut = (flaggedColor: 'white' | 'black') => {
    if (gameOver) return;
    setGameOver(true);
    const winner = flaggedColor === 'white' ? 'black' : 'white';
    setGameResult(winner === 'white' ? '1-0' : '0-1');
    setGameTermination(`${flaggedColor === 'white' ? 'White' : 'Black'} ran out of time`);
  };

  // Start a new game
  const handleStartGame = () => {
    const newGame = new Chess();
    setGame(newGame);
    setSelectedSquare(null);
    setLastMove(null);
    setPromotionPrompt(null);
    setGameOver(false);
    setGameResult(null);
    setGameTermination('');
    setSavedGameId(null);
    setSaveSuccess(false);

    let actualColor: 'white' | 'black' = 'white';
    if (selectedColor === 'random') {
      actualColor = Math.random() < 0.5 ? 'white' : 'black';
    } else {
      actualColor = selectedColor;
    }
    setPlayerActualColor(actualColor);
    setIsFlipped(actualColor === 'black');

    const initialSecs = selectedTimeControl.minutes * 60;
    setWhiteTimeRemaining(initialSecs);
    setBlackTimeRemaining(initialSecs);

    setBotChatter(`Let's have a great game! I am playing as ${actualColor === 'white' ? 'Black' : 'White'}.`);
    setInGame(true);

    // If player is Black, bot plays White's first move
    if (actualColor === 'black') {
      triggerBotMove(newGame, selectedBot);
    }
  };

  // Trigger bot move
  const triggerBotMove = async (currentChess: Chess, bot: BotProfile) => {
    if (botAbortControllerRef.current) {
      botAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    botAbortControllerRef.current = controller;

    setIsBotThinking(true);
    try {
      const moveRes = await BotService.calculateBotMove(currentChess, bot, controller.signal);
      if (controller.signal.aborted) return;

      const nextChess = new Chess(currentChess.fen());
      const moveResult = nextChess.move({
        from: moveRes.from,
        to: moveRes.to,
        promotion: (moveRes.promotion || 'q') as any,
      });

      if (moveResult) {
        setGame(nextChess);
        setLastMove({ from: moveResult.from, to: moveResult.to });
        if (moveRes.botComment) {
          setBotChatter(moveRes.botComment);
        }
        checkEndConditions(nextChess);
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('[PlayBotsView] Bot move error:', err);
      }
    } finally {
      setIsBotThinking(false);
    }
  };

  // Check game over
  const checkEndConditions = (chessInstance: Chess) => {
    if (chessInstance.isGameOver()) {
      setGameOver(true);
      if (chessInstance.isCheckmate()) {
        const winner = chessInstance.turn() === 'w' ? 'black' : 'white';
        setGameResult(winner === 'white' ? '1-0' : '0-1');
        setGameTermination(`Checkmate! ${winner === 'white' ? 'White' : 'Black'} won.`);
      } else if (chessInstance.isDraw()) {
        setGameResult('1/2-1/2');
        if (chessInstance.isStalemate()) {
          setGameTermination('Draw by Stalemate');
        } else if (chessInstance.isThreefoldRepetition()) {
          setGameTermination('Draw by Threefold Repetition');
        } else if (chessInstance.isInsufficientMaterial()) {
          setGameTermination('Draw by Insufficient Material');
        } else {
          setGameTermination('Draw by 50-move rule');
        }
      }
    }
  };

  // Legal moves calculation for selected piece
  const legalMovesForSelected = React.useMemo(() => {
    if (!selectedSquare) return [];
    return game.moves({ square: selectedSquare as Square, verbose: true }).map((m) => m.to);
  }, [game, selectedSquare]);

  const legalCapturesForSelected = React.useMemo(() => {
    if (!selectedSquare) return [];
    return game
      .moves({ square: selectedSquare as Square, verbose: true })
      .filter((m) => Boolean(m.captured))
      .map((m) => m.to);
  }, [game, selectedSquare]);

  // Handle player square clicks
  const handleSquareClick = (square: string) => {
    if (gameOver || isBotThinking) return;

    const currentTurn = game.turn();
    const isPlayerTurn =
      (currentTurn === 'w' && playerActualColor === 'white') ||
      (currentTurn === 'b' && playerActualColor === 'black');

    if (!isPlayerTurn) return;

    // 1. If no square selected, try selecting player's piece
    if (!selectedSquare) {
      const piece = game.get(square as Square);
      if (piece && piece.color === currentTurn) {
        setSelectedSquare(square);
      }
      return;
    }

    // 2. If clicking on own piece again, re-select
    const targetPiece = game.get(square as Square);
    if (targetPiece && targetPiece.color === currentTurn) {
      setSelectedSquare(square);
      return;
    }

    // 3. Try making move
    // Check for pawn promotion
    const movingPiece = game.get(selectedSquare as Square);
    const isPawn = movingPiece?.type === 'p';
    const isPromotionRank =
      (currentTurn === 'w' && square.endsWith('8')) ||
      (currentTurn === 'b' && square.endsWith('1'));

    if (isPawn && isPromotionRank) {
      const potentialMoves = game.moves({ square: selectedSquare as Square, verbose: true });
      const promoMove = potentialMoves.find((m) => m.to === square);
      if (promoMove) {
        setPromotionPrompt({
          from: selectedSquare,
          to: square,
          color: currentTurn as PieceColor,
        });
        return;
      }
    }

    // Standard move execution
    try {
      const nextChess = new Chess(game.fen());
      const move = nextChess.move({
        from: selectedSquare,
        to: square,
      });

      if (move) {
        setGame(nextChess);
        setLastMove({ from: move.from, to: move.to });
        setSelectedSquare(null);

        // Check if player's move finished the game
        if (nextChess.isGameOver()) {
          checkEndConditions(nextChess);
        } else {
          // Trigger bot response
          triggerBotMove(nextChess, selectedBot);
        }
      } else {
        setSelectedSquare(null);
      }
    } catch {
      setSelectedSquare(null);
    }
  };

  // Handle promotion choice
  const handleSelectPromotion = (pieceType: PieceType) => {
    if (!promotionPrompt) return;

    try {
      const nextChess = new Chess(game.fen());
      const move = nextChess.move({
        from: promotionPrompt.from,
        to: promotionPrompt.to,
        promotion: pieceType,
      });

      if (move) {
        setGame(nextChess);
        setLastMove({ from: move.from, to: move.to });
        setPromotionPrompt(null);
        setSelectedSquare(null);

        if (nextChess.isGameOver()) {
          checkEndConditions(nextChess);
        } else {
          triggerBotMove(nextChess, selectedBot);
        }
      }
    } catch {
      setPromotionPrompt(null);
      setSelectedSquare(null);
    }
  };

  // Player Resigns
  const handleResign = () => {
    if (gameOver) return;
    setGameOver(true);
    const result = playerActualColor === 'white' ? '0-1' : '1-0';
    setGameResult(result);
    setGameTermination('You resigned.');
    setBotChatter('Good game! Resigning with honor is the hallmark of a true master.');
  };

  // Player Offers Draw
  const handleOfferDraw = () => {
    if (gameOver) return;
    // Bots accept draw depending on their personality and evaluation
    if (selectedBot.personality.queenTradePreference > 0.5 && moveHistory.length > 30) {
      setGameOver(true);
      setGameResult('1/2-1/2');
      setGameTermination('Draw agreed.');
      setBotChatter('I accept your draw offer. It was a well-contested battle!');
    } else {
      setBotChatter(`I decline the draw offer! The game is still young, let's play on!`);
    }
  };

  // Save game to Game Library
  const handleSaveToLibrary = async () => {
    if (isSavingGame || saveSuccess) return;

    setIsSavingGame(true);
    try {
      const res = await IntegrationService.saveBotGame({
        botName: selectedBot.name,
        botElo: selectedBot.rating,
        playerColor: playerActualColor,
        result: gameResult || '*',
        termination: gameTermination,
        pgn: game.pgn() || '1. e4 e5',
        timeControl: selectedTimeControl.label,
        timeClass: selectedTimeControl.minutes <= 5 ? 'blitz' : 'rapid',
      });

      setSaveSuccess(true);
      if (res.game && (res.game as any).id) {
        setSavedGameId((res.game as any).id);
      }
    } catch (err: any) {
      console.error('[PlayBotsView] Save game error:', err);
    } finally {
      setIsSavingGame(false);
    }
  };

  // Format clock time
  const formatTime = (seconds: number) => {
    if (selectedTimeControl.minutes === 0) return '∞';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Captured pieces calculation
  const capturedPieces = React.useMemo(() => {
    const startPieces: Record<string, number> = {
      p: 8, n: 2, b: 2, r: 2, q: 1,
    };
    const whiteCaptured: string[] = [];
    const blackCaptured: string[] = [];

    const board = game.board();
    const currentCounts: Record<string, number> = {
      wp: 0, wn: 0, wb: 0, wr: 0, wq: 0,
      bp: 0, bn: 0, bb: 0, br: 0, bq: 0,
    };

    for (const row of board) {
      for (const sq of row) {
        if (sq) {
          currentCounts[`${sq.color}${sq.type}`] = (currentCounts[`${sq.color}${sq.type}`] || 0) + 1;
        }
      }
    }

    ['p', 'n', 'b', 'r', 'q'].forEach((t) => {
      const missingWhite = (startPieces[t] || 0) - (currentCounts[`w${t}`] || 0);
      for (let i = 0; i < missingWhite; i++) blackCaptured.push(t);

      const missingBlack = (startPieces[t] || 0) - (currentCounts[`b${t}`] || 0);
      for (let i = 0; i < missingBlack; i++) whiteCaptured.push(t);
    });

    return { whiteCaptured, blackCaptured };
  }, [game]);

  const kingInCheck = game.inCheck()
    ? findKingSquare(game, game.turn() as PieceColor)
    : null;

  // RENDER: If not in game, render BotSelectionView
  if (!inGame) {
    return (
      <BotSelectionView
        selectedBot={selectedBot}
        onSelectBot={setSelectedBot}
        selectedColor={selectedColor}
        onSelectColor={setSelectedColor}
        selectedTimeControl={selectedTimeControl}
        onSelectTimeControl={setSelectedTimeControl}
        onStartGame={handleStartGame}
      />
    );
  }

  // Active Gameplay Arena
  const isBotWhite = playerActualColor === 'black';
  const botTime = isBotWhite ? whiteTimeRemaining : blackTimeRemaining;
  const playerTime = isBotWhite ? blackTimeRemaining : whiteTimeRemaining;

  return (
    <div className="max-w-7xl mx-auto py-4 space-y-4">
      {/* Top Bar Navigation & Controls */}
      <div className="flex items-center justify-between bg-[var(--bg-card)] px-4 py-2.5 rounded-2xl border border-[var(--border-subtle)]">
        <button
          onClick={() => {
            if (confirm('Leave current bot match and return to selection?')) {
              setInGame(false);
            }
          }}
          className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Choose Another Bot
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
            <Swords className="w-3.5 h-3.5 text-[var(--accent)]" />
            Playing vs {selectedBot.name}
          </span>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[var(--accent)]/15 border border-[var(--accent)]/30 text-[var(--accent)]">
            {selectedBot.rating} Elo
          </span>
        </div>

        <button
          onClick={() => setIsFlipped((prev) => !prev)}
          className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          title="Flip Board"
        >
          Flip Board
        </button>
      </div>

      {/* Main Chess Arena Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Center: Interactive Chessboard */}
        <div className="lg:col-span-8 space-y-3">
          {/* Top Player (Bot) Card & Clock */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-secondary)]/80 border border-[var(--border-subtle)]">
            <div className="flex items-center gap-3">
              <div className="relative">
                <img
                  src={selectedBot.avatar}
                  alt={selectedBot.name}
                  className="w-10 h-10 rounded-xl object-cover border border-[var(--border-strong)]"
                />
                {isBotThinking && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 animate-ping" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[var(--text-primary)]">
                    {selectedBot.name}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--bg-surface)] text-[var(--text-muted)]">
                    {selectedBot.rating}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                  {isBotThinking ? (
                    <span className="text-amber-400 font-medium flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                      Thinking...
                    </span>
                  ) : (
                    <span>{isBotWhite ? 'Playing as White' : 'Playing as Black'}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Bot Clock */}
            <div
              className={`px-3 py-1.5 rounded-xl border text-base font-mono font-bold tracking-tight transition-colors ${
                (game.turn() === (isBotWhite ? 'w' : 'b')) && !gameOver
                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-400'
                  : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 inline mr-1.5 opacity-70" />
              {formatTime(botTime)}
            </div>
          </div>

          {/* Chessboard Component */}
          <div className="flex justify-center p-3 sm:p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl relative">
            <Chessboard
              preferences={preferences}
              boardState={boardFromChess(game)}
              selectedSquare={selectedSquare}
              legalMoves={legalMovesForSelected}
              legalCaptures={legalCapturesForSelected}
              lastMove={lastMove}
              kingInCheckSquare={kingInCheck}
              turn={game.turn() as PieceColor}
              isFlipped={isFlipped}
              promotionPrompt={promotionPrompt}
              onSquareClick={handleSquareClick}
              onSelectPromotion={handleSelectPromotion}
              onCancelPromotion={() => setPromotionPrompt(null)}
              interactive={!gameOver && !isBotThinking}
              className="w-full max-w-[580px] aspect-square"
            />
          </div>

          {/* Bottom Player (You) Card & Clock */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-secondary)]/80 border border-[var(--border-subtle)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center font-bold text-[var(--accent)]">
                You
              </div>
              <div>
                <span className="text-sm font-bold text-[var(--text-primary)]">You</span>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {playerActualColor === 'white' ? 'Playing as White' : 'Playing as Black'}
                </p>
              </div>
            </div>

            {/* Player Clock */}
            <div
              className={`px-3 py-1.5 rounded-xl border text-base font-mono font-bold tracking-tight transition-colors ${
                (game.turn() === (playerActualColor === 'white' ? 'w' : 'b')) && !gameOver
                  ? 'bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent)] shadow-sm'
                  : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 inline mr-1.5 opacity-70" />
              {formatTime(playerTime)}
            </div>
          </div>
        </div>

        {/* Right Column: Move History, Chatter, & Game Controls */}
        <div className="lg:col-span-4 space-y-4">
          {/* Bot Speech & Persona Bubble */}
          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-3">
            <div className="flex items-center gap-2">
              <img
                src={selectedBot.avatar}
                alt={selectedBot.name}
                className="w-7 h-7 rounded-lg object-cover border border-[var(--border-subtle)]"
              />
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {selectedBot.name}&rsquo;s Thoughts
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] italic">
              {botChatter || `I am ready when you are!`}
            </div>
          </div>

          {/* Move History Table */}
          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-3 flex flex-col h-[280px]">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Move History
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                {Math.ceil(moveHistory.length / 2)} moves
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 pr-1 font-mono text-xs">
              {moveHistory.length === 0 ? (
                <div className="text-center py-10 text-[var(--text-muted)] text-xs">
                  Game starting... Make your first move!
                </div>
              ) : (
                Array.from({ length: Math.ceil(moveHistory.length / 2) }).map((_, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-12 py-1 px-2 rounded hover:bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  >
                    <span className="col-span-3 text-[var(--text-muted)] font-semibold">
                      {i + 1}.
                    </span>
                    <span className="col-span-4 text-[var(--text-primary)] font-medium">
                      {moveHistory[i * 2] || ''}
                    </span>
                    <span className="col-span-5 text-[var(--text-primary)] font-medium">
                      {moveHistory[i * 2 + 1] || ''}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={handleResign}
              disabled={gameOver}
              className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Flag className="w-3.5 h-3.5" />
              Resign
            </button>

            <button
              onClick={handleOfferDraw}
              disabled={gameOver}
              className="p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Handshake className="w-3.5 h-3.5" />
              Draw
            </button>

            <button
              onClick={handleStartGame}
              className="p-2.5 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 text-[var(--accent)] font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Rematch
            </button>
          </div>
        </div>
      </div>

      {/* Game Over Modal */}
      <AnimatePresence>
        {gameOver && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="max-w-md w-full rounded-3xl bg-[var(--bg-card)] border border-[var(--border-strong)] p-6 space-y-6 shadow-2xl text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center mx-auto text-[var(--accent)]">
                <Award className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">
                  Game Over
                </h2>
                <div className="text-lg font-mono font-bold text-[var(--accent)]">
                  {gameResult}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {gameTermination}
                </p>
              </div>

              {/* Bot Final Reaction */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] italic">
                &ldquo;{botChatter}&rdquo;
              </div>

              {/* Save & Review Actions */}
              <div className="space-y-2.5 pt-2">
                <button
                  onClick={handleSaveToLibrary}
                  disabled={isSavingGame || saveSuccess}
                  className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    saveSuccess
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 cursor-default'
                      : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] shadow-lg shadow-[var(--accent)]/25'
                  }`}
                >
                  {saveSuccess ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      Saved to Game Library!
                    </>
                  ) : isSavingGame ? (
                    'Saving Game...'
                  ) : (
                    'Save Game to Library'
                  )}
                </button>

                {saveSuccess && (
                  <button
                    onClick={() => {
                      if (onNavigateToLibrary) onNavigateToLibrary();
                      setInGame(false);
                    }}
                    className="w-full py-2.5 rounded-xl font-semibold text-xs border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    View in Game Library & Review
                  </button>
                )}

                <button
                  onClick={handleStartGame}
                  className="w-full py-2.5 rounded-xl font-semibold text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  Play Rematch
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

