/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BrainCircuit,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Volume2,
  Check,
  Award,
  AlertCircle,
  Lightbulb,
  Send,
  Trash2,
  Flame,
  Swords,
  Layers,
  MessageSquare,
  ArrowRight,
  RefreshCw,
  Cpu,
  Target,
  Maximize2,
  Wrench,
  Copy,
  ArrowUpDown,
  Play,
  Eraser,
  Undo2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Chessboard } from '../chessboard/Chessboard';
import { ChessPiece } from '../chessboard/pieces';
import { useChessboard } from '../../context/ChessboardContext';
import { useChessGame } from '../../hooks/useChessGame';
import { coachService } from '../../services/coachService';
import { CoachMessage } from '../../types/coach';
import { PieceType, PieceColor, BoardState } from '../../types/chess';
import { boardFromChess } from '../../lib/chessUtils';
import { Chess } from 'chess.js';
import coachAlexei from '../../assets/images/coach_alexei_portrait_1793688050691.jpg';
import coachSofia from '../../assets/images/coach_sofia_portrait_1793688050477.jpg';
import coachTal from '../../assets/images/coach_mikhail_tal.jpg';

export interface CoachPersona {
  id: string;
  name: string;
  title: string;
  avatar: string;
  focus: string;
  philosophy: string;
}

export const COACH_PERSONAS: CoachPersona[] = [
  {
    id: 'tal',
    name: 'Mikhail Tal',
    title: '8th World Chess Champion · The Magician from Riga',
    avatar: coachTal,
    focus: 'Dynamic Sacrifices, Intuitive King Hunts, Tactical Chaos & Psychological Warfare',
    philosophy:
      'You must take your opponent into a deep dark forest where 2+2=5, and the path leading out is only wide enough for one.',
  },
  {
    id: 'alexei',
    name: 'Grandmaster Alexei',
    title: 'Positional Strategist & Endgame Specialist',
    avatar: coachAlexei,
    focus: 'Structural Harmony, Pawn Chains & Lucena Bridges',
    philosophy:
      'Chess is won in the quiet prophylactic preparation long before the tactical fireworks erupt.',
  },
  {
    id: 'sofia',
    name: 'Master Sofia',
    title: 'Tactical Calculator & Attack Specialist',
    avatar: coachSofia,
    focus: 'Dynamic Sacrifices, King Hunts & Calculation Speed',
    philosophy:
      'Initiative and active piece play trump raw material. Force weaknesses and punish hesitation.',
  },
];

interface MoveStep {
  ply: number;
  moveNumber: number;
  notation: string;
  side: 'w' | 'b';
  evalScore: string;
  evalPercent: number;
  quality: 'best' | 'excellent' | 'good' | 'inaccuracy' | 'blunder' | 'brilliant';
  commentary: string;
  keyTacticalIdea: string;
}

const SAMPLE_MOVES: MoveStep[] = [
  {
    ply: 1,
    moveNumber: 1,
    notation: 'e4',
    side: 'w',
    evalScore: '+0.2',
    evalPercent: 52,
    quality: 'best',
    commentary: 'The King’s Pawn opening. Staked central control and opens diagonals for Queen and light-squared Bishop.',
    keyTacticalIdea: 'Central Occupation & Rapid Piece Mobility',
  },
  {
    ply: 2,
    moveNumber: 1,
    notation: 'e5',
    side: 'b',
    evalScore: '+0.2',
    evalPercent: 52,
    quality: 'best',
    commentary: 'Open Game symmetry. Black contests the d4 square directly.',
    keyTacticalIdea: 'Equal Central Tension',
  },
  {
    ply: 3,
    moveNumber: 2,
    notation: 'Nf3',
    side: 'w',
    evalScore: '+0.3',
    evalPercent: 53,
    quality: 'best',
    commentary: 'Developing with tempo against Black’s unprotected e5 pawn.',
    keyTacticalIdea: 'Natural Development + Direct Pressure',
  },
  {
    ply: 4,
    moveNumber: 2,
    notation: 'Nc6',
    side: 'b',
    evalScore: '+0.2',
    evalPercent: 52,
    quality: 'best',
    commentary: 'Solid defense of e5 while putting a knight on its premier square.',
    keyTacticalIdea: 'Economical Development with Active Defense',
  },
  {
    ply: 5,
    moveNumber: 3,
    notation: 'Bc4',
    side: 'w',
    evalScore: '+0.3',
    evalPercent: 53,
    quality: 'best',
    commentary: 'Italian Game. The Bishop zeroes in on f7—the softest square in Black’s camp.',
    keyTacticalIdea: 'Targeting Inherent Anatomical King Weakness',
  },
  {
    ply: 6,
    moveNumber: 3,
    notation: 'Bc5',
    side: 'b',
    evalScore: '+0.2',
    evalPercent: 52,
    quality: 'best',
    commentary: 'Giuoco Piano. Black mirrors the bishop development, preventing White from playing d4 unopposed.',
    keyTacticalIdea: 'Counter-Targeting and Symmetrical Activity',
  },
  {
    ply: 7,
    moveNumber: 4,
    notation: 'b4!?',
    side: 'w',
    evalScore: '+0.1',
    evalPercent: 51,
    quality: 'brilliant',
    commentary: 'The Evans Gambit! White audaciously sacrifices a flank pawn to deflect Black’s bishop and seize rapid center control with c3 and d4.',
    keyTacticalIdea: 'Dynamic Initiative over Material Possessions',
  },
];

const TAL_QUICK_PROMPTS = [
  {
    label: 'How do you create an unstoppable attack?',
    text: 'Mikhail, how do you cultivate an unstoppable king attack when the opponent plays cautiously?',
  },
  {
    label: 'When should I sacrifice a piece?',
    text: 'When is a speculative piece sacrifice mathematically or psychologically justified?',
  },
  {
    label: 'Analyze current board position',
    text: 'Can you evaluate the current position on the board and give me your sharpest attacking idea?',
    includeFen: true,
  },
  {
    label: 'Break open a fianchetto defense',
    text: 'What are the most lethal methods to crack open an opponent who castles behind a kingside fianchetto (g6/g3)?',
  },
];

const PIECE_TYPES: PieceType[] = ['k', 'q', 'r', 'b', 'n', 'p'];

export const AICoachView: React.FC = () => {
  const { preferences } = useChessboard();
  const [activeTab, setActiveTab] = useState<'chat' | 'walkthrough'>('chat');
  const [selectedPersona, setSelectedPersona] = useState<CoachPersona>(COACH_PERSONAS[0]); // Mikhail Tal
  
  // Tactical Laboratory Game Engine State
  const game = useChessGame({
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  });

  // Setup mode states
  const [isSetupMode, setIsSetupMode] = useState(false);
  const [setupColor, setSetupColor] = useState<PieceColor>('w');
  const [selectedPalettePiece, setSelectedPalettePiece] = useState<PieceType | 'trash' | null>('p');
  const [setupTurn, setSetupTurn] = useState<PieceColor>('w');
  const [customBoardState, setCustomBoardState] = useState<BoardState>({});
  
  // FEN input/output state
  const [fenInputText, setFenInputText] = useState('');
  const [fenValidationMessage, setFenValidationMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Synchronize FEN input text whenever the game position changes (when not editing setup)
  useEffect(() => {
    if (!isSetupMode) {
      setFenInputText(game.fen);
    }
  }, [game.fen, isSetupMode]);

  // Chat state
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [avatarState, setAvatarState] = useState<'idle' | 'thinking' | 'explaining'>('idle');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Walkthrough state
  const [currentMoveIdx, setCurrentMoveIdx] = useState(0);

  // Load chat history on mount
  useEffect(() => {
    let mounted = true;
    coachService.getHistory().then((history) => {
      if (mounted) {
        setMessages(history);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Convert custom boardState into FEN for setup mode
  const buildFenFromCustomBoard = (board: BoardState, activeTurn: PieceColor): string => {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];
    const fenRows: string[] = [];

    for (const rank of ranks) {
      let emptyCount = 0;
      let rowStr = '';
      for (const file of files) {
        const sq = `${file}${rank}`;
        const p = board[sq];
        if (!p) {
          emptyCount++;
        } else {
          if (emptyCount > 0) {
            rowStr += emptyCount;
            emptyCount = 0;
          }
          const char = p.type === 'n' ? 'n' : p.type;
          rowStr += p.color === 'w' ? char.toUpperCase() : char.toLowerCase();
        }
      }
      if (emptyCount > 0) {
        rowStr += emptyCount;
      }
      fenRows.push(rowStr);
    }

    return `${fenRows.join('/')} ${activeTurn} - - 0 1`;
  };

  // Enter Setup Mode
  const handleToggleSetupMode = () => {
    if (!isSetupMode) {
      // Enter setup mode: copy current boardState
      setCustomBoardState({ ...game.boardState });
      setSetupTurn(game.status.turn);
      setIsSetupMode(true);
      setFenValidationMessage(null);
    } else {
      // Exit setup mode and validate FEN
      const constructedFen = buildFenFromCustomBoard(customBoardState, setupTurn);
      try {
        const testEngine = new Chess(constructedFen);
        game.resetGame(constructedFen);
        setFenInputText(constructedFen);
        setIsSetupMode(false);
        setFenValidationMessage({ text: 'Valid chess position loaded successfully!', isError: false });
        setTimeout(() => setFenValidationMessage(null), 3500);
      } catch (err: any) {
        setFenValidationMessage({
          text: `Invalid board position: ${err?.message || 'Must contain both kings and legal pawns.'}`,
          isError: true,
        });
      }
    }
  };

  // Setup mode square click handler: add, replace, or remove pieces
  const handleSetupSquareClick = (square: string) => {
    setCustomBoardState((prev) => {
      const updated = { ...prev };
      if (selectedPalettePiece === 'trash') {
        delete updated[square];
      } else if (selectedPalettePiece) {
        updated[square] = {
          type: selectedPalettePiece,
          color: setupColor,
        };
      }
      return updated;
    });
  };

  // Clear entire board in setup mode
  const handleClearBoard = () => {
    setCustomBoardState({});
  };

  // Reset to initial standard chess position
  const handleResetToStandard = () => {
    const standardFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    game.resetGame(standardFen);
    setFenInputText(standardFen);
    if (isSetupMode) {
      setCustomBoardState(boardFromChess(new Chess(standardFen)));
      setSetupTurn('w');
    }
    setFenValidationMessage({ text: 'Reset to standard tournament position.', isError: false });
    setTimeout(() => setFenValidationMessage(null), 2500);
  };

  // Apply manual FEN text
  const handleApplyFen = () => {
    const trimmed = fenInputText.trim();
    if (!trimmed) return;

    try {
      const test = new Chess(trimmed);
      game.resetGame(trimmed);
      if (isSetupMode) {
        setCustomBoardState(boardFromChess(test));
        setSetupTurn(test.turn() as PieceColor);
        setIsSetupMode(false);
      }
      setFenValidationMessage({ text: 'FEN applied successfully!', isError: false });
      setTimeout(() => setFenValidationMessage(null), 3000);
    } catch (err: any) {
      setFenValidationMessage({
        text: `Invalid FEN: ${err?.message || 'Syntax error in FEN string'}`,
        isError: true,
      });
    }
  };

  // Copy FEN to clipboard
  const handleCopyFen = async () => {
    const currentFen = isSetupMode
      ? buildFenFromCustomBoard(customBoardState, setupTurn)
      : game.fen;
    try {
      await navigator.clipboard.writeText(currentFen);
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2000);
    } catch {
      // fallback
    }
  };

  // Send message to Mikhail Tal with the exact current position
  const handleSendMessage = async (textToSend?: string, useCurrentFen = false) => {
    const query = (textToSend || inputMessage).trim();
    if (!query || isLoading) return;

    const currentPositionFen = isSetupMode
      ? buildFenFromCustomBoard(customBoardState, setupTurn)
      : game.fen;

    // Validate FEN before sending to backend Stockfish
    if (useCurrentFen) {
      try {
        new Chess(currentPositionFen);
      } catch (err: any) {
        setFenValidationMessage({
          text: 'Cannot evaluate: current position is not a legally formatted chess position.',
          isError: true,
        });
        return;
      }
    }

    setInputMessage('');
    setIsLoading(true);
    setAvatarState('thinking');

    // Optimistic user message
    const tempUserMsg: CoachMessage = {
      id: `temp-${Date.now()}`,
      userId: 'current-user',
      role: 'user',
      personaId: selectedPersona.id,
      content: query,
      fen: useCurrentFen ? currentPositionFen : undefined,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const response = await coachService.sendMessage({
        message: query,
        fen: useCurrentFen ? currentPositionFen : undefined,
      });

      if (response && response.data) {
        setMessages((prev) => [...prev.filter((m) => m.id !== tempUserMsg.id), tempUserMsg, response.data]);
        setAvatarState('explaining');
        setTimeout(() => setAvatarState('idle'), 4000);
      }
    } catch (err) {
      console.error('Failed to send coach message:', err);
      const errorMsg: CoachMessage = {
        id: `err-${Date.now()}`,
        userId: 'system',
        role: 'assistant',
        personaId: selectedPersona.id,
        content: `*A sudden puff of cigar smoke masks the board.* "Pardon me, comrade—there was a temporary break in our telegraph line! Try asking me once more."`,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
      setAvatarState('idle');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = async () => {
    if (confirm('Clear entire conversation history with Mikhail Tal?')) {
      await coachService.clearHistory();
      setMessages([
        {
          id: 'welcome-reset',
          userId: 'user',
          role: 'assistant',
          personaId: 'tal',
          content: `The board is cleared and the ashtray is fresh! What game or position shall we set on fire today?`,
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  };

  const currentMove = SAMPLE_MOVES[currentMoveIdx];

  const getQualityBadge = (quality: string) => {
    switch (quality) {
      case 'brilliant':
        return 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40';
      case 'best':
        return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40';
      case 'excellent':
        return 'bg-teal-500/20 text-teal-300 border border-teal-500/40';
      case 'good':
        return 'bg-blue-500/20 text-blue-400 border border-blue-500/40';
      case 'inaccuracy':
        return 'bg-amber-500/20 text-amber-400 border border-amber-500/40';
      case 'blunder':
        return 'bg-red-500/20 text-red-400 border border-red-500/40';
      default:
        return 'bg-zinc-500/20 text-zinc-400 border border-zinc-500/40';
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Top Header & Mode Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 rounded-2xl shadow-xl backdrop-blur-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[var(--accent)]/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        
        <div className="flex items-center gap-4 z-10">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[var(--accent)] shadow-lg shadow-[var(--accent)]/20 relative group">
              <img
                src={selectedPersona.avatar}
                alt={selectedPersona.name}
                className="w-full h-full object-cover grayscale-[15%] contrast-110 group-hover:scale-105 transition-transform duration-300"
              />
              {/* Dynamic Aura for avatar */}
              {avatarState === 'thinking' && (
                <div className="absolute inset-0 bg-[var(--accent)]/30 animate-pulse backdrop-blur-[1px] flex items-center justify-center">
                  <Flame className="w-6 h-6 text-amber-300 animate-bounce" />
                </div>
              )}
            </div>
            {/* Online Indicator / Smoke Pulse */}
            <span
              className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[var(--bg-card)] flex items-center justify-center ${
                avatarState === 'thinking'
                  ? 'bg-amber-400 animate-ping'
                  : avatarState === 'explaining'
                  ? 'bg-cyan-400 animate-pulse'
                  : 'bg-emerald-500'
              }`}
            />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold font-serif tracking-tight text-[var(--text-primary)]">
                {selectedPersona.name}
              </h1>
              {selectedPersona.id === 'tal' && (
                <span className="px-2 py-0.5 text-[10px] font-mono tracking-wider font-semibold rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase">
                  World Champion
                </span>
              )}
            </div>
            <p className="text-xs font-mono text-[var(--text-secondary)] mt-0.5">
              {selectedPersona.title}
            </p>
            <p className="text-xs italic text-[var(--text-muted)] mt-1 max-w-xl line-clamp-1">
              "{selectedPersona.philosophy}"
            </p>
          </div>
        </div>

        {/* Tab & Persona Switcher */}
        <div className="flex items-center gap-2 z-10">
          <div className="flex p-1 bg-[var(--bg-secondary)] rounded-xl border border-[var(--border-subtle)]">
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Interactive Chat</span>
            </button>
            <button
              onClick={() => setActiveTab('walkthrough')}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                activeTab === 'walkthrough'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Master Walkthrough</span>
            </button>
          </div>

          {/* Coach Persona Dropdown / Selector */}
          <div className="relative">
            <select
              aria-label="Select Coach Persona"
              value={selectedPersona.id}
              onChange={(e) => {
                const found = COACH_PERSONAS.find((p) => p.id === e.target.value);
                if (found) setSelectedPersona(found);
              }}
              className="px-3 py-2 text-xs font-medium rounded-xl bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              {COACH_PERSONAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Tab Content */}
      {activeTab === 'chat' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Live Interactive Board Context & Quick Setups */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 rounded-2xl shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Swords className="w-4 h-4 text-[var(--accent)]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] font-mono">
                    Tactical Laboratory Board
                  </span>
                  {isSetupMode && (
                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      EDITING
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleToggleSetupMode}
                    className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                      isSetupMode
                        ? 'bg-amber-500 text-slate-950 font-bold border-amber-400 shadow-md'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]'
                    }`}
                    title={isSetupMode ? 'Finish and apply board position' : 'Freely place and edit pieces'}
                  >
                    <Wrench className="w-3 h-3" />
                    <span>{isSetupMode ? 'Apply Position' : 'Set Up Position'}</span>
                  </button>
                  <button
                    onClick={() => {
                      const currentFen = isSetupMode
                        ? buildFenFromCustomBoard(customBoardState, setupTurn)
                        : game.fen;
                      handleSendMessage(`Analyze this position: FEN ${currentFen}`, true);
                    }}
                    disabled={isLoading}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)]/25 transition-colors border border-[var(--accent)]/30 cursor-pointer"
                    title="Send current board position to Tal for Stockfish 19 calculation"
                  >
                    <Cpu className="w-3 h-3" />
                    <span>Ask Tal to Evaluate Board</span>
                  </button>
                </div>
              </div>

              {/* Responsive Board with Click-to-Move, Drag-and-Drop, or Setup Palette Placement */}
              <div className="aspect-square w-full rounded-xl overflow-hidden border border-[var(--border-subtle)] shadow-inner relative">
                {isSetupMode ? (
                  <Chessboard
                    preferences={preferences}
                    boardState={customBoardState}
                    isFlipped={game.isFlipped}
                    onSquareClick={handleSetupSquareClick}
                    interactive={true}
                  />
                ) : (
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
                    interactive={true}
                  />
                )}
              </div>

              {/* Setup Mode Piece Palette & Controls */}
              {isSetupMode && (
                <div className="mt-3 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)] font-mono uppercase">
                      Piece Palette
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSetupColor('w')}
                        className={`px-2 py-0.5 text-[11px] font-mono rounded transition-colors cursor-pointer ${
                          setupColor === 'w'
                            ? 'bg-slate-200 text-slate-900 font-bold'
                            : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        White
                      </button>
                      <button
                        onClick={() => setSetupColor('b')}
                        className={`px-2 py-0.5 text-[11px] font-mono rounded transition-colors cursor-pointer ${
                          setupColor === 'b'
                            ? 'bg-slate-700 text-amber-300 font-bold'
                            : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Black
                      </button>
                    </div>
                  </div>

                  {/* Palette Pieces */}
                  <div className="grid grid-cols-7 gap-1.5 items-center">
                    {PIECE_TYPES.map((pType) => (
                      <button
                        key={pType}
                        onClick={() => setSelectedPalettePiece(pType)}
                        className={`aspect-square p-1 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                          selectedPalettePiece === pType
                            ? 'border-[var(--accent)] bg-[var(--accent)]/20 shadow-sm'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]'
                        }`}
                        title={`Select ${setupColor === 'w' ? 'White' : 'Black'} ${pType.toUpperCase()}`}
                      >
                        <ChessPiece
                          type={pType}
                          color={setupColor}
                          style={preferences.pieceStyle}
                          className="w-full h-full"
                        />
                      </button>
                    ))}

                    {/* Eraser / Trash button */}
                    <button
                      onClick={() => setSelectedPalettePiece('trash')}
                      className={`aspect-square p-1 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                        selectedPalettePiece === 'trash'
                          ? 'border-red-500 bg-red-500/20 text-red-400'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-red-400'
                      }`}
                      title="Eraser (click square to remove piece)"
                    >
                      <Eraser className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Turn Selector & Board Helpers */}
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-[11px] font-mono">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[var(--text-muted)]">Turn:</span>
                      <button
                        onClick={() => setSetupTurn('w')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${
                          setupTurn === 'w' ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-bold' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        White to move
                      </button>
                      <button
                        onClick={() => setSetupTurn('b')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${
                          setupTurn === 'b' ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-bold' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        Black to move
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleClearBoard}
                        className="text-red-400 hover:underline cursor-pointer"
                      >
                        Clear Board
                      </button>
                      <button
                        onClick={handleResetToStandard}
                        className="text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        Standard Setup
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* FEN Bar & Quick Board Controls */}
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={fenInputText}
                    onChange={(e) => setFenInputText(e.target.value)}
                    placeholder="Enter FEN string (e.g. r1bqkbnr/pppp1ppp/...)"
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    onClick={handleApplyFen}
                    className="px-2.5 py-1.5 text-xs font-mono font-medium rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
                    title="Apply FEN to board"
                  >
                    Apply
                  </button>
                  <button
                    onClick={handleCopyFen}
                    className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] text-[var(--text-muted)] transition-colors cursor-pointer"
                    title="Copy FEN to clipboard"
                  >
                    {copyFeedback ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={game.flipBoard}
                    className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] text-[var(--text-muted)] transition-colors cursor-pointer"
                    title="Flip Board Orientation"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleResetToStandard}
                    className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] text-[var(--text-muted)] transition-colors cursor-pointer"
                    title="Reset to New Game"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Validation Feedback Message */}
                {fenValidationMessage && (
                  <div
                    className={`p-2 rounded-lg text-[11px] font-mono flex items-center gap-1.5 ${
                      fenValidationMessage.isError
                        ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30'
                        : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                    }`}
                  >
                    {fenValidationMessage.isError ? (
                      <XCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                    )}
                    <span>{fenValidationMessage.text}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Inspiration Prompts */}
            <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] font-mono uppercase">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                <span>Tal's Master Topics</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {TAL_QUICK_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(prompt.text, prompt.includeFen)}
                    disabled={isLoading}
                    className="w-full text-left p-2.5 rounded-xl bg-[var(--bg-secondary)] hover:bg-[var(--accent)]/10 hover:border-[var(--accent)]/40 border border-[var(--border-subtle)] transition-all group flex items-center justify-between cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                      {prompt.label}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-0.5 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Chat Dialogue Thread & Controls */}
          <div className="lg:col-span-7 bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-2xl shadow-xl flex flex-col h-[740px] overflow-hidden">
            {/* Chat Header Bar */}
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-surface)]">
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-mono font-semibold text-[var(--text-primary)] uppercase tracking-wider">
                  Mikhail Tal Dialogue Chamber
                </span>
                {avatarState === 'thinking' && (
                  <span className="text-[11px] font-mono text-amber-400 animate-pulse">
                    (Stockfish & Tal calculating...)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleClearChat}
                  title="Clear conversation"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
                  <div className="w-16 h-16 rounded-full bg-[var(--accent)]/10 border border-[var(--accent)]/20 flex items-center justify-center">
                    <Sparkles className="w-8 h-8 text-[var(--accent)] animate-pulse" />
                  </div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Step Into the Deep Dark Forest
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] max-w-sm">
                    Move pieces on the Tactical Laboratory board or click "Set Up Position", then ask Mikhail Tal to find the tactical fire!
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && (
                        <div className="w-9 h-9 rounded-xl overflow-hidden border border-[var(--border-subtle)] shrink-0 self-start shadow-sm">
                          <img
                            src={coachTal}
                            alt="Tal"
                            className="w-full h-full object-cover grayscale-[20%]"
                          />
                        </div>
                      )}

                      <div
                        className={`max-w-[85%] rounded-2xl p-4 space-y-2.5 ${
                          isUser
                            ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-md rounded-tr-sm'
                            : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-tl-sm shadow-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4 text-[10px] font-mono opacity-70">
                          <span className="font-semibold uppercase tracking-wider">
                            {isUser ? 'You' : 'Mikhail Tal'}
                          </span>
                          <span>
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>

                        {/* Message body text */}
                        <div className="text-xs leading-relaxed whitespace-pre-wrap font-sans">
                          {msg.content}
                        </div>

                        {/* Stockfish Engine Callout Card if present in assistant response */}
                        {msg.evalData && (
                          <div className="mt-3 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-mono">
                              <span className="flex items-center gap-1.5 text-[var(--accent)] font-semibold">
                                <Cpu className="w-3.5 h-3.5" />
                                <span>Stockfish 19 Engine Evaluation</span>
                              </span>
                              <span className="font-bold text-[var(--text-primary)]">
                                {msg.evalData.mate !== null
                                  ? `Mate in ${msg.evalData.mate}`
                                  : msg.evalData.score !== null
                                  ? `${msg.evalData.score > 0 ? '+' : ''}${(msg.evalData.score / 100).toFixed(2)}`
                                  : '0.00'}
                              </span>
                            </div>

                            {msg.evalData.bestMove && (
                              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-secondary)] pt-1 border-t border-[var(--border-subtle)]">
                                <span>
                                  Best move: <strong className="text-[var(--text-primary)]">{msg.evalData.bestMove.san}</strong> ({msg.evalData.bestMove.uci})
                                </span>
                                <span>Win chance: {msg.evalData.winProbability?.toFixed(1)}%</span>
                              </div>
                            )}

                            {msg.fen && (
                              <button
                                onClick={() => {
                                  if (msg.fen) {
                                    game.resetGame(msg.fen);
                                    setFenInputText(msg.fen);
                                    if (isSetupMode) setIsSetupMode(false);
                                  }
                                }}
                                className="w-full mt-1 py-1 px-2 text-[10px] font-mono rounded bg-[var(--accent)]/10 text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Target className="w-3 h-3" />
                                <span>Load this position onto the interactive board</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}

              {/* Thinking Indicator */}
              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex gap-3 items-center text-xs text-[var(--text-muted)] font-mono"
                >
                  <div className="w-9 h-9 rounded-xl overflow-hidden border border-[var(--accent)]/40 shrink-0 shadow-sm relative">
                    <img src={coachTal} alt="Tal" className="w-full h-full object-cover filter blur-[0.5px]" />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Flame className="w-4 h-4 text-amber-300 animate-spin" />
                    </div>
                  </div>
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-4 py-2.5 rounded-2xl rounded-tl-sm flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" />
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce [animation-delay:0.2s]" />
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce [animation-delay:0.4s]" />
                    <span className="ml-2 text-[11px] text-[var(--text-secondary)]">
                      Tal is contemplating your sacrifice...
                    </span>
                  </div>
                </motion.div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Form Bar */}
            <div className="p-4 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Ask Tal about sacrifices, your games, or paste a FEN..."
                  disabled={isLoading}
                  className="flex-1 px-4 py-2.5 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-all font-sans"
                />
                <button
                  type="submit"
                  disabled={isLoading || !inputMessage.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] font-medium text-xs flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer shadow-md"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : (
        /* Walkthrough Mode (Preserved from Alexei/Sofia Study) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Interactive Chessboard */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 rounded-2xl shadow-xl">
              <div className="aspect-square w-full rounded-xl overflow-hidden">
                <Chessboard
                  preferences={preferences}
                  presetKey="italian"
                />
              </div>

              {/* Navigation Controls */}
              <div className="flex items-center justify-between mt-4 px-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentMoveIdx(0)}
                    disabled={currentMoveIdx === 0}
                    className="p-2 rounded-lg bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Jump to Start"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setCurrentMoveIdx((prev) => Math.max(0, prev - 1))}
                    disabled={currentMoveIdx === 0}
                    className="p-2 rounded-lg bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Previous Move"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      setCurrentMoveIdx((prev) => Math.min(SAMPLE_MOVES.length - 1, prev + 1))
                    }
                    disabled={currentMoveIdx === SAMPLE_MOVES.length - 1}
                    className="p-2 rounded-lg bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Next Move"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-[var(--text-muted)]">
                    Move {currentMove.moveNumber} of {Math.ceil(SAMPLE_MOVES.length / 2)} (Ply{' '}
                    {currentMove.ply})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Move Analysis & Explanations */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 rounded-2xl shadow-xl space-y-6">
              {/* Move Banner */}
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)] block">
                    Current Played Move
                  </span>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-2xl font-bold font-mono text-[var(--text-primary)]">
                      {currentMove.moveNumber}.{currentMove.side === 'b' ? '..' : ''}{' '}
                      {currentMove.notation}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-xs font-mono uppercase font-semibold rounded-md ${getQualityBadge(
                        currentMove.quality
                      )}`}
                    >
                      {currentMove.quality}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs text-[var(--text-muted)]">Engine Evaluation</span>
                  <span className="text-lg font-mono font-bold text-[var(--accent)] block">
                    {currentMove.evalScore}
                  </span>
                </div>
              </div>

              {/* Coach Guidance */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)] font-mono uppercase">
                  <BrainCircuit className="w-4 h-4" />
                  <span>Coach Guidance</span>
                </div>

                <p className="text-sm text-[var(--text-primary)] leading-relaxed bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)]">
                  {currentMove.commentary}
                </p>
              </div>

              {/* Strategic Key Idea */}
              <div className="p-4 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/30 flex items-start gap-3">
                <Lightbulb className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-semibold text-[var(--accent)] block">
                    Key Strategic Idea
                  </span>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {currentMove.keyTacticalIdea}
                  </p>
                </div>
              </div>

              {/* Move Sequence Strip */}
              <div>
                <span className="text-xs font-semibold text-[var(--text-muted)] block mb-2">
                  Move Sequence
                </span>
                <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                  {SAMPLE_MOVES.map((move, idx) => {
                    const isCurrent = currentMoveIdx === idx;
                    return (
                      <button
                        key={idx}
                        onClick={() => setCurrentMoveIdx(idx)}
                        className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-bold shadow-sm'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {move.moveNumber}. {move.notation}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
