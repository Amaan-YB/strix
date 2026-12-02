/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Chess, Square, Move } from 'chess.js';
import {
  Eye,
  EyeOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  Clock,
  Send,
  Flag,
  Handshake,
  Sliders,
  History,
  Shield,
  HelpCircle,
  AlertCircle,
  CheckCircle2,
  BookmarkPlus,
  Play,
  ArrowRight,
} from 'lucide-react';
import { BOT_PROFILES, TIME_CONTROLS } from '../../services/botProfiles';
import { BotProfile, TimeControlOption } from '../../types/bot';
import { BotService } from '../../services/botService';
import { EngineService } from '../../services/engineService';
import { coachService } from '../../services/coachService';
import { IntegrationService } from '../../services/integrationService';
import { speechService, SpeechStatus } from '../../services/speechService';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import {
  parseSpokenMove,
  moveToSpokenEnglish,
  AmbiguousMoveInfo,
  ParseMoveResult,
} from '../../lib/voiceChessParser';
import { describeChessPosition, PositionDescriptionResult } from '../../lib/chessPositionDescriber';
import { calculateCapturedPieces, boardFromChess, findKingSquare } from '../../lib/chessUtils';
import { PieceColor, PieceType, PromotionPrompt } from '../../types/chess';
import { useChessboard } from '../../context/ChessboardContext';
import { Chessboard } from '../chessboard/Chessboard';
import { BlindfoldAudioVisualizer } from './BlindfoldAudioVisualizer';
import { BlindfoldMoveHistory, BlindfoldMoveItem } from './BlindfoldMoveHistory';
import { VoiceSettingsModal } from './VoiceSettingsModal';
import { PositionDescriptionModal } from './PositionDescriptionModal';
import { TalHintModal, TalHintData } from './TalHintModal';
import { AmbiguityPrompt } from './AmbiguityPrompt';
import { BlindfoldSetupView } from './BlindfoldSetupView';

interface BlindfoldChessViewProps {
  onNavigateToLibrary?: () => void;
}

export const BlindfoldChessView: React.FC<BlindfoldChessViewProps> = ({
  onNavigateToLibrary,
}) => {
  // Game lifecycle state
  const [inGame, setInGame] = useState(false);
  const [chess, setChess] = useState<Chess>(new Chess());
  const [selectedBot, setSelectedBot] = useState<BotProfile>(BOT_PROFILES[0]);
  const [selectedColor, setSelectedColor] = useState<'white' | 'black' | 'random'>('white');
  const [playerActualColor, setPlayerActualColor] = useState<'white' | 'black'>('white');
  const [selectedTimeControl, setSelectedTimeControl] = useState<TimeControlOption>(TIME_CONTROLS[2]);

  // Board visibility & manual interaction
  const [showBoard, setShowBoard] = useState(false); // Hidden by default to preserve blindfold mode
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [promotionPrompt, setPromotionPrompt] = useState<PromotionPrompt | null>(null);
  const { preferences } = useChessboard();

  // Clocks
  const [whiteTimeRemaining, setWhiteTimeRemaining] = useState<number>(600);
  const [blackTimeRemaining, setBlackTimeRemaining] = useState<number>(600);
  const clockIntervalRef = useRef<any>(null);

  // Bot thinking & concurrency locks
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [isProcessingMove, setIsProcessingMove] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [gameResult, setGameResult] = useState<string | null>(null);
  const [gameTermination, setGameTermination] = useState<string>('');

  // Move history
  const [blindfoldMoves, setBlindfoldMoves] = useState<BlindfoldMoveItem[]>([]);

  // Ambiguity & feedback state
  const [pendingAmbiguity, setPendingAmbiguity] = useState<AmbiguousMoveInfo | null>(null);
  const [lastParsedFeedback, setLastParsedFeedback] = useState<string | null>(null);
  const [feedbackType, setFeedbackType] = useState<'success' | 'error' | 'warning' | 'info'>('info');

  // Modals
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState(false);
  const [isPositionModalOpen, setIsPositionModalOpen] = useState(false);
  const [positionDesc, setPositionDesc] = useState<PositionDescriptionResult | null>(null);
  const [isTalModalOpen, setIsTalModalOpen] = useState(false);
  const [talHintData, setTalHintData] = useState<TalHintData | null>(null);
  const [isTalLoading, setIsTalLoading] = useState(false);

  // Typed input
  const [typedInput, setTypedInput] = useState('');

  // Saving game
  const [isSavingGame, setIsSavingGame] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [savedGameId, setSavedGameId] = useState<string | null>(null);

  // Mutable refs to prevent stale closure access in callbacks
  const chessRef = useRef<Chess>(chess);
  useEffect(() => {
    chessRef.current = chess;
  }, [chess]);

  const playerColorRef = useRef<'white' | 'black'>(playerActualColor);
  useEffect(() => {
    playerColorRef.current = playerActualColor;
  }, [playerActualColor]);

  const selectedBotRef = useRef<BotProfile>(selectedBot);
  useEffect(() => {
    selectedBotRef.current = selectedBot;
  }, [selectedBot]);

  const processInputRef = useRef<((rawText: string, isTyped: boolean) => void) | undefined>(undefined);

  // Web Speech API recognition hook
  const {
    isSupported: isSpeechSupported,
    isListening,
    status: speechStatus,
    transcript,
    interimTranscript,
    startListening,
    stopListening,
    pauseListening,
    resumeListening,
    resetTranscript,
  } = useSpeechRecognition({
    onFinalTranscript: (final) => {
      if (processInputRef.current) {
        processInputRef.current(final, false);
      }
      resetTranscript();
    },
  });

  // Bot cancellation
  const botAbortControllerRef = useRef<AbortController | null>(null);

  // Track recent AI spoken announcements to prevent microphone self-feedback loop
  const recentAnnouncementsRef = useRef<string[]>([]);
  const addAnnouncementRecord = useCallback((text: string) => {
    if (!text) return;
    const lower = text.toLowerCase().trim();
    recentAnnouncementsRef.current = [
      ...recentAnnouncementsRef.current.slice(-5),
      lower,
    ];
    setTimeout(() => {
      recentAnnouncementsRef.current = recentAnnouncementsRef.current.filter((t) => t !== lower);
    }, 5000);
  }, []);

  // Compute legal moves and captures for currently selected square
  const legalMovesForSelected = React.useMemo(() => {
    if (!selectedSquare) return [];
    return chess.moves({ square: selectedSquare as Square, verbose: true }).map((m) => m.to);
  }, [chess, selectedSquare]);

  const legalCapturesForSelected = React.useMemo(() => {
    if (!selectedSquare) return [];
    return chess
      .moves({ square: selectedSquare as Square, verbose: true })
      .filter((m) => Boolean(m.captured) || m.flags.includes('e'))
      .map((m) => m.to);
  }, [chess, selectedSquare]);

  // Sync clocks
  useEffect(() => {
    if (!inGame || gameOver || selectedTimeControl.minutes === 0) {
      if (clockIntervalRef.current) clearInterval(clockIntervalRef.current);
      return;
    }

    clockIntervalRef.current = setInterval(() => {
      const turn = chess.turn();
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
  }, [inGame, gameOver, chess.turn(), selectedTimeControl.minutes]);

  // Handle Timeout
  const handleTimeOut = (flaggedColor: 'white' | 'black') => {
    if (gameOver) return;
    setGameOver(true);
    pauseListening();
    const winner = flaggedColor === 'white' ? 'black' : 'white';
    const isPlayerWin = winner === playerActualColor;
    const res = winner === 'white' ? '1-0' : '0-1';
    setGameResult(res);
    setGameTermination(`${flaggedColor === 'white' ? 'White' : 'Black'} ran out of time`);

    speechService.playCheckSound();
    const timeoutPhrase = `Time out! ${flaggedColor === 'white' ? 'White' : 'Black'} ran out of time. ${
      isPlayerWin ? 'You win the match!' : `${selectedBot.name} wins on time.`
    }`;
    addAnnouncementRecord(timeoutPhrase);
    speechService.speak(timeoutPhrase);
  };

  // Start new game
  const handleStartGame = (
    bot: BotProfile,
    color: 'white' | 'black' | 'random',
    tc: TimeControlOption
  ) => {
    const newChess = new Chess();
    chessRef.current = newChess;
    chessRef.current = newChess;
    setChess(newChess);
    setSelectedBot(bot);
    selectedBotRef.current = bot;
    setSelectedColor(color);
    setSelectedTimeControl(tc);

    const initialSecs = tc.minutes * 60;
    setWhiteTimeRemaining(initialSecs);
    setBlackTimeRemaining(initialSecs);

    let actualColor: 'white' | 'black' = 'white';
    if (color === 'random') {
      actualColor = Math.random() > 0.5 ? 'white' : 'black';
    } else {
      actualColor = color;
    }
    setPlayerActualColor(actualColor);
    playerColorRef.current = actualColor;

    setBlindfoldMoves([]);
    setPendingAmbiguity(null);
    setSelectedSquare(null);
    setLastMove(null);
    setPromotionPrompt(null);
    setShowBoard(false); // Reset to hidden by default for pure blindfold mode
    setGameOver(false);
    setGameResult(null);
    setGameTermination('');
    setSaveSuccess(false);
    setSavedGameId(null);
    setInGame(true);

    const initialFeedback = `Blindfold game started vs ${bot.name} (${bot.rating} Elo). You are playing ${actualColor}.`;
    setLastParsedFeedback(initialFeedback);
    setFeedbackType('info');

    // Announce start of game
    speechService.playTurnSound();
    const welcomePhrase = `Blindfold match started. You are playing ${actualColor} against ${bot.name}. Speak your move when ready.`;
    addAnnouncementRecord(welcomePhrase);
    speechService.speak(welcomePhrase);

    // Automatically enable speech recognition so player can speak immediately
    startListening();

    // If bot is White, bot plays first
    if (actualColor === 'black') {
      triggerBotMove(newChess, bot);
    }
  };

  // Bot move trigger
  const triggerBotMove = async (currentChess: Chess, bot: BotProfile) => {
    if (currentChess.isGameOver()) return;

    // Immediately pause speech recognition while bot is calculating
    pauseListening();
    setIsBotThinking(true);
    setLastParsedFeedback(`${bot.name} is thinking...`);
    setFeedbackType('info');

    if (botAbortControllerRef.current) {
      botAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    botAbortControllerRef.current = controller;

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
        chessRef.current = nextChess;
        const spokenText = moveToSpokenEnglish(moveResult);
        const newMoveItem: BlindfoldMoveItem = {
          san: moveResult.san,
          from: moveResult.from,
          to: moveResult.to,
          piece: moveResult.piece,
          color: moveResult.color,
          spokenText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        };

        setChess(nextChess);
        setLastMove({ from: moveResult.from, to: moveResult.to });
        setSelectedSquare(null);
        setBlindfoldMoves((prev) => [...prev, newMoveItem]);
        setLastParsedFeedback(`${bot.name} plays ${spokenText}`);
        setFeedbackType('info');

        // Play sound
        if (moveResult.captured) {
          speechService.playCaptureSound();
        } else {
          speechService.playMoveSound();
        }

        // Check if game ended or check
        checkEndConditions(nextChess, `${bot.name} plays ${spokenText}`);
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('[BlindfoldChessView] Bot move error:', err);
      }
    } finally {
      setIsBotThinking(false);
      // If it's now the player's turn and game continues, resume microphone
      if (!chessRef.current.isGameOver()) {
        resumeListening();
      }
    }
  };

  // Check game over
  const checkEndConditions = (chessInstance: Chess, botMoveAnnouncement?: string) => {
    const isOver = chessInstance.isGameOver();
    const inCheck = chessInstance.inCheck();

    if (isOver) {
      setGameOver(true);
      pauseListening();
      let outcomeAnnouncement = '';
      if (chessInstance.isCheckmate()) {
        const winner = chessInstance.turn() === 'w' ? 'black' : 'white';
        const res = winner === 'white' ? '1-0' : '0-1';
        const isPlayerWin = winner === playerActualColor;
        setGameResult(res);
        setGameTermination(`Checkmate! ${winner === 'white' ? 'White' : 'Black'} won.`);

        outcomeAnnouncement = `Checkmate! ${isPlayerWin ? 'You won the match!' : `${selectedBot.name} won.`}`;
      } else if (chessInstance.isDraw()) {
        setGameResult('1/2-1/2');
        let reason = 'Draw';
        if (chessInstance.isStalemate()) reason = 'Draw by Stalemate';
        else if (chessInstance.isThreefoldRepetition()) reason = 'Draw by Threefold Repetition';
        else if (chessInstance.isInsufficientMaterial()) reason = 'Draw by Insufficient Material';
        else reason = 'Draw by 50-move rule';
        setGameTermination(reason);
        outcomeAnnouncement = `${reason}. The game is a draw.`;
      }

      speechService.playCheckSound();
      const fullText = botMoveAnnouncement
        ? `${botMoveAnnouncement}. ${outcomeAnnouncement}`
        : outcomeAnnouncement;
      addAnnouncementRecord(fullText);
      speechService.speak(fullText);
      return;
    }

    // Still in game
    let announcement = botMoveAnnouncement || '';
    if (inCheck) {
      speechService.playCheckSound();
      announcement += announcement ? ', Check!' : 'Check!';
    } else {
      speechService.playTurnSound();
    }

    if (announcement) {
      addAnnouncementRecord(announcement);
      speechService.speak(announcement);
    }
  };

  // Execute Player Move (shared by voice, typed input, and board clicks)
  const executePlayerMove = (move: Move) => {
    if (gameOver || isBotThinking || isProcessingMove) return;

    // Pause recognition immediately while confirming player move
    pauseListening();
    setIsProcessingMove(true);
    setPendingAmbiguity(null);
    setSelectedSquare(null);

    const activeChess = chessRef.current;
    const spokenText = moveToSpokenEnglish(move);
    const nextChess = new Chess(activeChess.fen());
    const res = nextChess.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion || 'q',
    });

    if (res) {
      chessRef.current = nextChess;
      const newMoveItem: BlindfoldMoveItem = {
        san: res.san,
        from: res.from,
        to: res.to,
        piece: res.piece,
        color: res.color,
        spokenText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      };

      setChess(nextChess);
      setLastMove({ from: res.from, to: res.to });
      setBlindfoldMoves((prev) => [...prev, newMoveItem]);
      setLastParsedFeedback(`You played ${spokenText}`);
      setFeedbackType('success');

      if (res.captured) {
        speechService.playCaptureSound();
      } else {
        speechService.playMoveSound();
      }

      // Check end or hand over to bot
      if (nextChess.isGameOver()) {
        checkEndConditions(nextChess);
        setIsProcessingMove(false);
      } else {
        if (nextChess.inCheck()) {
          speechService.playCheckSound();
          const checkPhrase = `${spokenText}, Check!`;
          addAnnouncementRecord(checkPhrase);
          speechService.speak(checkPhrase);
        }
        setIsProcessingMove(false);
        triggerBotMove(nextChess, selectedBot);
      }
    } else {
      setIsProcessingMove(false);
      setLastParsedFeedback(`Could not execute move: ${move.san}`);
      setFeedbackType('error');
      resumeListening();
    }
  };

  // Interactive square click on the visible board
  const handleSquareClick = (square: string) => {
    if (gameOver || isBotThinking || isProcessingMove) return;

    const currentTurn = chess.turn();
    const isPlayerTurn =
      (currentTurn === 'w' && playerActualColor === 'white') ||
      (currentTurn === 'b' && playerActualColor === 'black');

    if (!isPlayerTurn) return;

    // 1. If no square selected, try selecting player's piece
    if (!selectedSquare) {
      const piece = chess.get(square as Square);
      if (piece && piece.color === currentTurn) {
        setSelectedSquare(square);
      }
      return;
    }

    // 2. If clicking on own piece again, re-select
    const targetPiece = chess.get(square as Square);
    if (targetPiece && targetPiece.color === currentTurn) {
      setSelectedSquare(square);
      return;
    }

    // 3. Check for pawn promotion
    const movingPiece = chess.get(selectedSquare as Square);
    const isPawn = movingPiece?.type === 'p';
    const isPromotionRank =
      (currentTurn === 'w' && square.endsWith('8')) ||
      (currentTurn === 'b' && square.endsWith('1'));

    if (isPawn && isPromotionRank) {
      const potentialMoves = chess.moves({ square: selectedSquare as Square, verbose: true });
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

    // 4. Try making standard move
    const legalMove = chess
      .moves({ square: selectedSquare as Square, verbose: true })
      .find((m) => m.to === square);

    if (legalMove) {
      setSelectedSquare(null);
      executePlayerMove(legalMove);
    } else {
      setSelectedSquare(null);
    }
  };

  // Handle promotion choice on visible board
  const handleSelectPromotion = (piece: PieceType) => {
    if (!promotionPrompt) return;
    const promoMove = chess.moves({ verbose: true }).find(
      (m) =>
        m.from === promotionPrompt.from &&
        m.to === promotionPrompt.to &&
        m.promotion === piece
    );
    if (promoMove) {
      setPromotionPrompt(null);
      setSelectedSquare(null);
      executePlayerMove(promoMove);
    }
  };

  // Toggle board visibility
  const handleToggleBoard = () => {
    setShowBoard((prev) => !prev);
  };

  // Voice Command Handlers
  const handleRepeatPosition = () => {
    const desc = describeChessPosition(chess, blindfoldMoves[blindfoldMoves.length - 1]?.san);
    setPositionDesc(desc);
    setIsPositionModalOpen(true);
    setLastParsedFeedback('Reciting board position...');
    setFeedbackType('info');
    addAnnouncementRecord(desc.spokenConciseSummary);
    speechService.speak(desc.spokenConciseSummary);
  };

  const handleUndoMove = () => {
    if (blindfoldMoves.length === 0 || isBotThinking) return;

    pauseListening();
    // Undo bot move and player move to return to player turn
    const newChess = new Chess();
    const targetMoveCount =
      blindfoldMoves.length >= 2 ? blindfoldMoves.length - 2 : 0;
    const remainingMoves = blindfoldMoves.slice(0, targetMoveCount);

    for (const m of remainingMoves) {
      newChess.move({ from: m.from, to: m.to, promotion: 'q' });
    }

    chessRef.current = newChess;
    setChess(newChess);
    setBlindfoldMoves(remainingMoves);
    setPendingAmbiguity(null);
    setSelectedSquare(null);
    setLastMove(
      remainingMoves.length > 0
        ? {
            from: remainingMoves[remainingMoves.length - 1].from,
            to: remainingMoves[remainingMoves.length - 1].to,
          }
        : null
    );
    setLastParsedFeedback('Move undone. It is your move again.');
    setFeedbackType('warning');
    const undoPhrase = 'Move taken back. It is your turn again.';
    addAnnouncementRecord(undoPhrase);
    speechService.speak(undoPhrase);
    resumeListening();
  };

  const handleAskTalHint = async () => {
    if (gameOver || isBotThinking) return;

    pauseListening();
    setIsTalLoading(true);
    setIsTalModalOpen(true);
    setLastParsedFeedback('Mikhail Tal is analyzing the complications...');
    setFeedbackType('info');

    try {
      // 1. Get Stockfish best move
      const bestMoveRes = await EngineService.getBestMove(chess.fen(), 20, 1000);
      const bestMove = bestMoveRes.bestMove;
      let scoreStr = '0.00';
      if (bestMoveRes.evaluation) {
        if (bestMoveRes.evaluation.mate !== null) {
          scoreStr = `Mate in ${bestMoveRes.evaluation.mate}`;
        } else if (bestMoveRes.evaluation.score !== null) {
          scoreStr = `${bestMoveRes.evaluation.score > 0 ? '+' : ''}${(bestMoveRes.evaluation.score / 100).toFixed(2)} pawns`;
        }
      }

      // 2. Query Coach Mikhail Tal
      let adviceText = '';
      try {
        const coachRes = await coachService.sendMessage({
          message: `I am playing a blindfold chess match as ${playerActualColor}. What is your tactical guidance for this position? The engine indicates ${bestMove.san} is best.`,
          fen: chess.fen(),
        });
        if (coachRes && coachRes.data) {
          adviceText = coachRes.data.content;
        }
      } catch (coachErr) {
        // Fallback rich GM advice grounded in Stockfish best move
        adviceText = `Look at ${bestMove.san}! Strike dynamically at the opponent's weak squares and seize the initiative. Passive defense will get you suffocated; Complicate the battle!`;
      }

      const hint: TalHintData = {
        bestMoveSan: bestMove.san,
        bestMoveUci: bestMove.uci,
        score: scoreStr,
        advice: adviceText,
      };

      setTalHintData(hint);

      // Speak punchy hint aloud
      const talSpeech = `Mikhail Tal advises: Best move is ${bestMove.san}. ${adviceText.slice(0, 140)}`;
      addAnnouncementRecord(talSpeech);
      speechService.speak(talSpeech);
    } catch (err: any) {
      console.error('[BlindfoldChessView] AI hint error:', err);
      setLastParsedFeedback('Could not fetch AI hint right now.');
      setFeedbackType('error');
    } finally {
      setIsTalLoading(false);
      resumeListening();
    }
  };

  const handleSpeakClockTime = () => {
    const pMinutes = Math.floor(
      (playerActualColor === 'white' ? whiteTimeRemaining : blackTimeRemaining) / 60
    );
    const pSeconds =
      (playerActualColor === 'white' ? whiteTimeRemaining : blackTimeRemaining) % 60;
    const bMinutes = Math.floor(
      (playerActualColor === 'white' ? blackTimeRemaining : whiteTimeRemaining) / 60
    );
    const bSeconds =
      (playerActualColor === 'white' ? blackTimeRemaining : whiteTimeRemaining) % 60;

    const timePhrase =
      selectedTimeControl.minutes === 0
        ? 'No clock limit active in this match.'
        : `You have ${pMinutes} minutes and ${pSeconds} seconds remaining. ${selectedBot.name} has ${bMinutes} minutes and ${bSeconds} seconds.`;

    addAnnouncementRecord(timePhrase);
    speechService.speak(timePhrase);
    setLastParsedFeedback(timePhrase);
    setFeedbackType('info');
  };

  const handleResign = () => {
    if (gameOver) return;
    setGameOver(true);
    pauseListening();
    const winner = playerActualColor === 'white' ? 'black' : 'white';
    setGameResult(winner === 'white' ? '1-0' : '0-1');
    setGameTermination('White resigned');
    const resignPhrase = `You resigned. ${selectedBot.name} wins the match.`;
    addAnnouncementRecord(resignPhrase);
    speechService.speak(resignPhrase);
  };

  const handleOfferDraw = () => {
    if (gameOver || isBotThinking) return;
    // Bots accept draws in roughly equal positions (~40+ moves or low rating)
    if (blindfoldMoves.length > 30 || selectedBot.personality.queenTradePreference > 0.4) {
      setGameOver(true);
      pauseListening();
      setGameResult('1/2-1/2');
      setGameTermination('Draw agreed by mutual agreement');
      const drawPhrase = `${selectedBot.name} accepts your draw offer! Game is drawn.`;
      addAnnouncementRecord(drawPhrase);
      speechService.speak(drawPhrase);
    } else {
      const declinePhrase = `${selectedBot.name} declines the draw offer! Let us fight on!`;
      addAnnouncementRecord(declinePhrase);
      speechService.speak(declinePhrase);
      setLastParsedFeedback(`${selectedBot.name} declined draw offer.`);
      setFeedbackType('warning');
    }
  };

  // Process input (spoken or typed) with strict feedback-loop prevention
  const processInputCandidate = useCallback(
    (rawText: string, isTyped = false) => {
      if (!inGame || gameOver || isProcessingMove) return;

      const activeChess = chessRef.current;
      const activeColor = playerColorRef.current;
      const activeBot = selectedBotRef.current;

      // 1. Guard against microphone processing speaker voice output
      if (!isTyped) {
        if (
          isBotThinking ||
          speechService.isCurrentlySpeaking() ||
          speechService.isInCooldown()
        ) {
          return;
        }

        // Drop transcript only if it matches or echoes a long AI announcement phrase
        const normInput = rawText.toLowerCase().trim();
        const isSpeakerEcho = recentAnnouncementsRef.current.some((phrase) => {
          if (normInput.length <= 6) return false;
          return phrase.includes(normInput) || normInput.includes(phrase);
        });
        if (isSpeakerEcho) {
          return;
        }
      }

      // 2. Check current turn
      const currentTurn = activeChess.turn();
      const isPlayerTurn =
        (currentTurn === 'w' && activeColor === 'white') ||
        (currentTurn === 'b' && activeColor === 'black');

      if (!isPlayerTurn) {
        setLastParsedFeedback(`It is ${activeBot.name}'s turn to move. Please wait.`);
        setFeedbackType('warning');
        speechService.playErrorSound();
        return;
      }

      // 3. Drop if voice transcript arrived while audio was being synthesized
      if (!isTyped && speechService.isCurrentlySpeaking()) {
        return;
      }

      const parseResult = parseSpokenMove(rawText, activeChess, pendingAmbiguity);

      switch (parseResult.type) {
        case 'command':
          switch (parseResult.command) {
            case 'show_board':
              setShowBoard(true);
              setLastParsedFeedback('Chessboard revealed.');
              setFeedbackType('info');
              speechService.speak('Showing chessboard.');
              break;
            case 'hide_board':
              setShowBoard(false);
              setSelectedSquare(null);
              setLastParsedFeedback('Chessboard hidden. Blindfold mode active.');
              setFeedbackType('info');
              speechService.speak('Chessboard hidden. Blindfold mode active.');
              break;
            case 'repeat_position':
              handleRepeatPosition();
              break;
            case 'undo':
              handleUndoMove();
              break;
            case 'hint':
              handleAskTalHint();
              break;
            case 'time':
              handleSpeakClockTime();
              break;
            case 'resign':
              handleResign();
              break;
            case 'draw':
              handleOfferDraw();
              break;
          }
          break;

        case 'move':
          executePlayerMove(parseResult.move);
          break;

        case 'ambiguous':
          setPendingAmbiguity(parseResult);
          setLastParsedFeedback(parseResult.prompt);
          setFeedbackType('warning');
          speechService.playErrorSound();
          addAnnouncementRecord(parseResult.spokenPrompt);
          speechService.speak(parseResult.spokenPrompt);
          break;

        case 'illegal':
          setLastParsedFeedback(`Illegal Move: ${parseResult.reason}`);
          setFeedbackType('error');
          speechService.playErrorSound();
          const illegalPhrase = `Illegal move. ${parseResult.reason}`;
          addAnnouncementRecord(illegalPhrase);
          speechService.speak(illegalPhrase);
          break;

        case 'unrecognized':
          setLastParsedFeedback(`Unrecognized move: "${rawText}". Try saying e.g. "Pawn to d4", "Knight to f3", or "d4".`);
          setFeedbackType('warning');
          speechService.playErrorSound();
          const unrecPhrase = `I did not understand "${rawText}". Please speak your move again.`;
          addAnnouncementRecord(unrecPhrase);
          speechService.speak(unrecPhrase);
          break;
      }
    },
    [
      inGame,
      gameOver,
      isBotThinking,
      isProcessingMove,
      pendingAmbiguity,
      addAnnouncementRecord,
      handleRepeatPosition,
      handleUndoMove,
      handleAskTalHint,
      handleSpeakClockTime,
      handleResign,
      handleOfferDraw,
    ]
  );

  useEffect(() => {
    processInputRef.current = processInputCandidate;
  }, [processInputCandidate]);

  // Handle Typed Input Submit
  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedInput.trim()) return;
    const inputVal = typedInput.trim();
    setTypedInput('');
    processInputCandidate(inputVal, true);
  };

  // Save Game to Game Library with Supabase integration
  const handleSaveGame = async () => {
    if (isSavingGame || saveSuccess) return;

    setIsSavingGame(true);
    try {
      const pgn = chess.pgn() || '1. e4 e5';
      const res = await IntegrationService.saveBotGame({
        botName: selectedBot.name,
        botElo: selectedBot.rating,
        playerColor: playerActualColor,
        result: gameResult || '*',
        termination: gameTermination || 'Blindfold match completed',
        pgn,
        timeControl: selectedTimeControl.label,
        timeClass: selectedTimeControl.minutes <= 5 ? 'blitz' : 'rapid',
        variant: 'blindfold',
      });

      setSaveSuccess(true);
      if (res.game && (res.game as any).id) {
        setSavedGameId((res.game as any).id);
      }
      setLastParsedFeedback('Game successfully saved to Game Library with Blindfold tag.');
      setFeedbackType('success');
    } catch (err: any) {
      console.error('[BlindfoldChessView] Save game error:', err);
      setLastParsedFeedback('Failed to save game to library.');
      setFeedbackType('error');
    } finally {
      setIsSavingGame(false);
    }
  };

  // Format clock time
  const formatTime = (seconds: number) => {
    if (selectedTimeControl.minutes === 0) return '∞';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Current turn indicator
  const isPlayerTurnNow =
    inGame &&
    !gameOver &&
    ((chess.turn() === 'w' && playerActualColor === 'white') ||
      (chess.turn() === 'b' && playerActualColor === 'black'));

  // Calculate material difference
  const capturedPieces = calculateCapturedPieces(chess);

  // If not in game, render Setup Lobby
  if (!inGame) {
    return (
      <>
        <BlindfoldSetupView
          onStartGame={handleStartGame}
          onOpenSettings={() => setIsVoiceSettingsOpen(true)}
        />
        <VoiceSettingsModal
          isOpen={isVoiceSettingsOpen}
          onClose={() => setIsVoiceSettingsOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-4 space-y-5">
      {/* Top Match Bar: Bot Card vs Player Card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Bot Opponent Card */}
        <div
          className={`flex items-center justify-between p-4 rounded-2xl bg-[var(--bg-card)] border transition-all ${
            !isPlayerTurnNow && !gameOver
              ? 'border-[var(--accent)] shadow-md ring-1 ring-[var(--accent)]/50'
              : 'border-[var(--border-subtle)]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <img
                src={selectedBot.avatar}
                alt={selectedBot.name}
                className="w-12 h-12 rounded-full object-cover border-2 border-[var(--border-strong)]"
              />
              {!isPlayerTurnNow && !gameOver && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full animate-ping" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {selectedBot.name}
                </h3>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--accent)] font-semibold">
                  {selectedBot.rating}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {playerActualColor === 'white' ? 'Playing Black' : 'Playing White'}
              </p>
            </div>
          </div>

          {/* Bot Clock */}
          <div className="text-right">
            <span className="text-xl font-mono font-bold text-[var(--text-primary)] block">
              {formatTime(playerActualColor === 'white' ? blackTimeRemaining : whiteTimeRemaining)}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {!isPlayerTurnNow && !gameOver ? 'Thinking...' : 'Waiting'}
            </span>
          </div>
        </div>

        {/* Player Card */}
        <div
          className={`flex items-center justify-between p-4 rounded-2xl bg-[var(--bg-card)] border transition-all ${
            isPlayerTurnNow && !gameOver
              ? 'border-emerald-500 shadow-md ring-1 ring-emerald-500/50'
              : 'border-[var(--border-subtle)]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-600 to-teal-800 flex items-center justify-center font-bold text-white shadow-md text-base border-2 border-emerald-400/40">
              You
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  You ({showBoard ? 'Visual Board' : 'Blindfold'})
                </h3>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-semibold uppercase">
                  {playerActualColor}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {capturedPieces.materialDiff.color === (playerActualColor === 'white' ? 'w' : 'b') &&
                capturedPieces.materialDiff.diff > 0
                  ? `+${capturedPieces.materialDiff.diff} Material`
                  : 'Material Equal'}
              </p>
            </div>
          </div>

          {/* Player Clock */}
          <div className="text-right">
            <span className="text-xl font-mono font-bold text-[var(--text-primary)] block">
              {formatTime(playerActualColor === 'white' ? whiteTimeRemaining : blackTimeRemaining)}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {isPlayerTurnNow && !gameOver ? 'Your Turn' : 'Waiting'}
            </span>
          </div>
        </div>
      </div>

      {/* Board Visibility Status & Show/Hide Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-2 py-1 rounded-xl bg-[var(--bg-card)]/60 border border-[var(--border-subtle)]">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-2 h-2 rounded-full ${
              showBoard ? 'bg-blue-400 shadow-[0_0_8px_rgba(59,130,246,0.6)]' : 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.6)]'
            }`}
          />
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Mode:{' '}
            <span className={showBoard ? 'text-blue-400' : 'text-emerald-400'}>
              {showBoard ? 'Visual Board Enabled' : 'Pure Blindfold (Board Hidden)'}
            </span>
          </span>
          <span className="hidden sm:inline text-[11px] text-[var(--text-muted)]">
            • Say "Show Board" or "Hide Board" at any time
          </span>
        </div>

        {/* Primary Show / Hide Board Toggle Button */}
        <button
          onClick={handleToggleBoard}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer shadow-sm ${
            showBoard
              ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-500 shadow-blue-500/20'
              : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] text-[var(--text-primary)] border-[var(--border-subtle)]'
          }`}
          title={showBoard ? 'Hide the chessboard to return to pure blindfold mode' : 'Reveal live chessboard'}
        >
          {showBoard ? (
            <>
              <EyeOff className="w-4 h-4 text-white" />
              <span>Hide Board</span>
            </>
          ) : (
            <>
              <Eye className="w-4 h-4 text-[var(--accent)]" />
              <span>Show Board</span>
            </>
          )}
        </button>
      </div>

      {/* Ambiguity Clarification Banner (if user spoke ambiguous move) */}
      <AnimatePresence>
        {pendingAmbiguity && (
          <AmbiguityPrompt
            candidates={pendingAmbiguity.candidates}
            prompt={pendingAmbiguity.prompt}
            onSelectMove={(cand) => executePlayerMove(cand)}
            onCancel={() => setPendingAmbiguity(null)}
          />
        )}
      </AnimatePresence>

      {/* Main Gameplay Layout: Interactive Board & Controls */}
      {showBoard ? (
        /* Dual Column Layout: Live Chessboard on Left, Audio/Controls/History on Right */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Interactive Chessboard */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="lg:col-span-6 flex flex-col items-center justify-center space-y-3"
          >
            <div className="w-full max-w-[460px] p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-2xl relative">
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Live Chessboard
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    (Click pieces to move)
                  </span>
                </div>
                <button
                  onClick={() => setShowBoard(false)}
                  className="text-xs text-[var(--text-muted)] hover:text-rose-400 transition-colors flex items-center gap-1 cursor-pointer"
                  title="Conceal chessboard"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  Hide
                </button>
              </div>

              {/* Authoritative synchronized Chessboard */}
              <Chessboard
                preferences={preferences}
                boardState={boardFromChess(chess)}
                selectedSquare={selectedSquare}
                legalMoves={legalMovesForSelected}
                legalCaptures={legalCapturesForSelected}
                lastMove={lastMove}
                kingInCheckSquare={findKingSquare(chess, chess.turn() as PieceColor)}
                turn={chess.turn() as PieceColor}
                isFlipped={playerActualColor === 'black'}
                promotionPrompt={promotionPrompt}
                onSquareClick={handleSquareClick}
                onSelectPromotion={handleSelectPromotion}
                onCancelPromotion={() => setPromotionPrompt(null)}
                interactive={!gameOver && !isBotThinking && isPlayerTurnNow}
                className="w-full"
              />

              <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>Playing as {playerActualColor}</span>
                <span>Turn: {chess.turn() === 'w' ? 'White' : 'Black'} to move</span>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Audio Visualizer, Voice Actions, & History */}
          <div className="lg:col-span-6 flex flex-col space-y-4">
            <BlindfoldAudioVisualizer
              status={speechStatus}
              isSpeaking={speechService.isCurrentlySpeaking()}
              transcript={transcript}
              interimTranscript={interimTranscript}
              lastParsedFeedback={lastParsedFeedback}
              feedbackType={feedbackType}
              onToggleMic={() => {
                if (isListening) stopListening();
                else startListening();
              }}
              isListening={isListening}
              showBoard={showBoard}
              onToggleShowBoard={handleToggleBoard}
            />

            {/* Typed Move Input Fallback */}
            <form
              onSubmit={handleTypedSubmit}
              className="flex items-center gap-2 p-2 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-md"
            >
              <input
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder='Type move (e.g. "Nf3", "e4", "exd5") or command ("hint", "repeat", "undo")...'
                disabled={gameOver || isBotThinking}
                className="flex-1 px-4 py-2 rounded-xl bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] border border-transparent focus:border-[var(--accent)] focus:outline-none placeholder:text-[var(--text-muted)] disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={gameOver || isBotThinking || !typedInput.trim()}
                className="flex items-center justify-center p-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] transition-all cursor-pointer disabled:opacity-40"
                title="Submit Move or Command"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            {/* Voice Tactical Action Buttons */}
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              <button
                onClick={handleToggleBoard}
                className="flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer"
                title="Hide the chessboard"
              >
                <EyeOff className="w-4 h-4 text-blue-400 group-hover:scale-110 transition-transform mb-0.5" />
                <span className="text-[10px] font-semibold">Hide Board</span>
              </button>

              <button
                onClick={handleRepeatPosition}
                className="flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer"
                title="Speak full position coordinates"
              >
                <Volume2 className="w-4 h-4 text-violet-400 group-hover:scale-110 transition-transform mb-0.5" />
                <span className="text-[10px] font-semibold">Position</span>
              </button>

              <button
                onClick={handleAskTalHint}
                disabled={gameOver || isBotThinking}
                className="flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer disabled:opacity-40"
                title="Get advice from Mikhail Tal & Stockfish 19"
              >
                <Sparkles className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform mb-0.5" />
                <span className="text-[10px] font-semibold">AI Hint</span>
              </button>

              <button
                onClick={handleUndoMove}
                disabled={blindfoldMoves.length === 0 || isBotThinking || gameOver}
                className="flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer disabled:opacity-40"
                title="Take back last move"
              >
                <RotateCcw className="w-4 h-4 text-rose-400 group-hover:scale-110 transition-transform mb-0.5" />
                <span className="text-[10px] font-semibold">Undo</span>
              </button>

              <button
                onClick={handleSpeakClockTime}
                className="flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer"
                title="Announce remaining clock time"
              >
                <Clock className="w-4 h-4 text-teal-400 group-hover:scale-110 transition-transform mb-0.5" />
                <span className="text-[10px] font-semibold">Clock</span>
              </button>

              <button
                onClick={handleOfferDraw}
                disabled={gameOver || isBotThinking}
                className="flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer disabled:opacity-40"
                title="Offer draw to bot"
              >
                <Handshake className="w-4 h-4 text-blue-400 group-hover:scale-110 transition-transform mb-0.5" />
                <span className="text-[10px] font-semibold">Draw</span>
              </button>

              <button
                onClick={handleResign}
                disabled={gameOver}
                className="flex flex-col items-center justify-center py-2 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer disabled:opacity-40"
                title="Resign current match"
              >
                <Flag className="w-4 h-4 text-rose-400 group-hover:scale-110 transition-transform mb-0.5" />
                <span className="text-[10px] font-semibold">Resign</span>
              </button>
            </div>

            {/* Move History */}
            <BlindfoldMoveHistory
              moves={blindfoldMoves}
              playerColor={playerActualColor}
              botName={selectedBot.name}
            />
          </div>
        </div>
      ) : (
        /* Pure Blindfold Layout: Board completely hidden */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column: Visualizer & Voice Command Center (7 cols) */}
          <div className="lg:col-span-7 flex flex-col space-y-4">
            <BlindfoldAudioVisualizer
              status={speechStatus}
              isSpeaking={speechService.isCurrentlySpeaking()}
              transcript={transcript}
              interimTranscript={interimTranscript}
              lastParsedFeedback={lastParsedFeedback}
              feedbackType={feedbackType}
              onToggleMic={() => {
                if (isListening) stopListening();
                else startListening();
              }}
              isListening={isListening}
              showBoard={showBoard}
              onToggleShowBoard={handleToggleBoard}
            />

            {/* Typed Move Input Fallback */}
            <form
              onSubmit={handleTypedSubmit}
              className="flex items-center gap-2 p-2 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-md"
            >
              <input
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder='Type SAN (e.g. "Nf3", "e4", "exd5") or command ("hint", "repeat", "undo")...'
                disabled={gameOver || isBotThinking}
                className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] border border-transparent focus:border-[var(--accent)] focus:outline-none placeholder:text-[var(--text-muted)] disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={gameOver || isBotThinking || !typedInput.trim()}
                className="flex items-center justify-center p-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] transition-all cursor-pointer disabled:opacity-40"
                title="Submit Move or Command"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            {/* Voice Tactical Action Buttons */}
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              <button
                onClick={handleToggleBoard}
                className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer"
                title="Show the live chessboard"
              >
                <Eye className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform mb-1" />
                <span className="text-[10px] font-semibold">Show Board</span>
              </button>

              <button
                onClick={handleRepeatPosition}
                className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer"
                title="Speak full position coordinates"
              >
                <Volume2 className="w-4 h-4 text-violet-400 group-hover:scale-110 transition-transform mb-1" />
                <span className="text-[10px] font-semibold">Position</span>
              </button>

              <button
                onClick={handleAskTalHint}
                disabled={gameOver || isBotThinking}
                className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer disabled:opacity-40"
                title="Get advice from Mikhail Tal & Stockfish 19"
              >
                <Sparkles className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform mb-1" />
                <span className="text-[10px] font-semibold">AI Hint</span>
              </button>

              <button
                onClick={handleUndoMove}
                disabled={blindfoldMoves.length === 0 || isBotThinking || gameOver}
                className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer disabled:opacity-40"
                title="Take back last move"
              >
                <RotateCcw className="w-4 h-4 text-rose-400 group-hover:scale-110 transition-transform mb-1" />
                <span className="text-[10px] font-semibold">Undo</span>
              </button>

              <button
                onClick={handleSpeakClockTime}
                className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer"
                title="Announce remaining clock time"
              >
                <Clock className="w-4 h-4 text-teal-400 group-hover:scale-110 transition-transform mb-1" />
                <span className="text-[10px] font-semibold">Clock</span>
              </button>

              <button
                onClick={handleOfferDraw}
                disabled={gameOver || isBotThinking}
                className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer disabled:opacity-40"
                title="Offer draw to bot"
              >
                <Handshake className="w-4 h-4 text-blue-400 group-hover:scale-110 transition-transform mb-1" />
                <span className="text-[10px] font-semibold">Draw</span>
              </button>

              <button
                onClick={handleResign}
                disabled={gameOver}
                className="flex flex-col items-center justify-center py-2.5 px-1 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all group cursor-pointer disabled:opacity-40"
                title="Resign current match"
              >
                <Flag className="w-4 h-4 text-rose-400 group-hover:scale-110 transition-transform mb-1" />
                <span className="text-[10px] font-semibold">Resign</span>
              </button>
            </div>
          </div>

          {/* Right Column: Move History Notation Feed (5 cols) */}
          <div className="lg:col-span-5 flex flex-col">
            <BlindfoldMoveHistory
              moves={blindfoldMoves}
              playerColor={playerActualColor}
              botName={selectedBot.name}
            />
          </div>
        </div>
      )}

      {/* Game Over Banner & Save to Library Modal / Card */}
      {gameOver && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="p-6 rounded-2xl bg-gradient-to-r from-[var(--bg-card)] to-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl space-y-4"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl">🏆</span>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  Game Over ({gameResult})
                </h3>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {gameTermination}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Save Game Button */}
              <button
                onClick={handleSaveGame}
                disabled={isSavingGame || saveSuccess}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md transition-all cursor-pointer ${
                  saveSuccess
                    ? 'bg-emerald-600 text-white cursor-default'
                    : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)]'
                }`}
              >
                {saveSuccess ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Saved to Game Library!
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-4 h-4" />
                    {isSavingGame ? 'Saving...' : 'Save Game to Library'}
                  </>
                )}
              </button>

              {/* Review in Game Library (Board Revealed) */}
              {saveSuccess && (
                <button
                  onClick={() => {
                    if (onNavigateToLibrary) onNavigateToLibrary();
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
                >
                  <span>Review with Board</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Play Again */}
              <button
                onClick={() => setInGame(false)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Play Again
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Voice Settings Modal */}
      <VoiceSettingsModal
        isOpen={isVoiceSettingsOpen}
        onClose={() => setIsVoiceSettingsOpen(false)}
      />

      {/* Mental Position Description Modal */}
      <PositionDescriptionModal
        isOpen={isPositionModalOpen}
        onClose={() => setIsPositionModalOpen(false)}
        description={positionDesc}
      />

      {/* Mikhail Tal AI Hint Modal */}
      <TalHintModal
        isOpen={isTalModalOpen}
        onClose={() => setIsTalModalOpen(false)}
        hintData={talHintData}
        isLoading={isTalLoading}
      />
    </div>
  );
};
