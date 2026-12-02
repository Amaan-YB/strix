/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Chess } from 'chess.js';
import { ChessPiece } from './pieces';
import { ChessboardPreferences, BOARD_THEMES } from '../../types/theme';
import { BoardState, PieceColor, PieceType, PromotionPrompt } from '../../types/chess';
import { boardFromChess, findKingSquare, isPawnPromotion } from '../../lib/chessUtils';
import { BestMoveArrow } from '../analysis/BestMoveArrow';
import { UserArrows, DrawnArrow } from './UserArrows';
import type { MoveClassification } from '../../types/engine';

const STANDARD_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const STANDARD_RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

/**
 * Chess.com-style classification indicator colors for the board overlay.
 * Each entry provides a solid fill, a glow/shadow, and icon symbol for the
 * small circular marker rendered on the destination square of a classified move.
 */
const CLASSIFICATION_INDICATOR: Record<
  MoveClassification,
  { fill: string; glow: string; icon: string; ring: string }
> = {
  Best:       { fill: '#22c55e', glow: 'rgba(34,197,94,0.55)',  icon: '★', ring: 'rgba(34,197,94,0.35)' },
  Excellent:  { fill: '#14b8a6', glow: 'rgba(20,184,166,0.55)', icon: '◆', ring: 'rgba(20,184,166,0.35)' },
  Good:       { fill: '#3b82f6', glow: 'rgba(59,130,246,0.55)', icon: '●', ring: 'rgba(59,130,246,0.35)' },
  Book:       { fill: '#818cf8', glow: 'rgba(129,140,248,0.40)', icon: '♟', ring: 'rgba(129,140,248,0.20)' },
  Forced:     { fill: '#94a3b8', glow: 'rgba(148,163,184,0.40)', icon: '□', ring: 'rgba(148,163,184,0.20)' },
  Inaccuracy: { fill: '#eab308', glow: 'rgba(234,179,8,0.55)',  icon: '?!', ring: 'rgba(234,179,8,0.35)' },
  Mistake:    { fill: '#f97316', glow: 'rgba(249,115,22,0.55)', icon: '?',  ring: 'rgba(249,115,22,0.35)' },
  Blunder:    { fill: '#ef4444', glow: 'rgba(239,68,68,0.55)',  icon: '??', ring: 'rgba(239,68,68,0.35)' },
};

export interface MoveClassificationOverlay {
  /** Destination square of the classified move, e.g. "e4" */
  square: string;
  /** The Stockfish classification for that move */
  classification: MoveClassification;
}

export const PRESET_POSITIONS: Record<
  string,
  { name: string; fen: string; board: BoardState }
> = {
  italian: {
    name: 'Italian Game (Giuoco Piano)',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    board: boardFromChess(
      new Chess('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4')
    ),
  },
  tactical: {
    name: 'Tactical Puzzle: Smothered Mate Threat',
    fen: 'r1bq1rk1/pp3ppp/8/3Nn3/2B5/8/PP3PPP/R1BQ1RK1 w - - 0 1',
    board: boardFromChess(
      new Chess('r1bq1rk1/pp3ppp/8/3Nn3/2B5/8/PP3PPP/R1BQ1RK1 w - - 0 1')
    ),
  },
  endgame: {
    name: 'Endgame: Lucena Bridge Technique',
    fen: '8/3P1k2/8/4KP2/8/8/8/5R2 w - - 0 1',
    board: boardFromChess(
      new Chess('8/3P1k2/8/4KP2/8/8/8/5R2 w - - 0 1')
    ),
  },
};

export interface ChessboardProps {
  preferences: ChessboardPreferences;
  boardState?: BoardState;
  selectedSquare?: string | null;
  legalMoves?: string[];
  legalCaptures?: string[];
  lastMove?: { from: string; to: string } | null;
  kingInCheckSquare?: string | null;
  turn?: PieceColor;
  isFlipped?: boolean;
  promotionPrompt?: PromotionPrompt | null;
  onSquareClick?: (square: string) => void;
  onSelectPromotion?: (piece: PieceType) => void;
  onCancelPromotion?: () => void;
  interactive?: boolean;
  className?: string;
  presetKey?: string; // for preset preview or footer label
  bestMoveArrow?: { from: string; to: string } | null;
  /** Chess.com-style classification indicator rendered on the destination square */
  moveClassification?: MoveClassificationOverlay | null;
  /** Key that changes when a new game starts; triggers arrow clear */
  gameKey?: string | number;
}

/** Rotating color palette for user-drawn arrows */
const ARROW_COLORS = ['#10b981', '#d97706', '#2563eb', '#c026d3', '#e11d48'];

export const Chessboard: React.FC<ChessboardProps> = ({
  preferences,
  boardState: externalBoardState,
  selectedSquare: externalSelectedSquare,
  legalMoves: externalLegalMoves,
  legalCaptures: externalLegalCaptures,
  lastMove: externalLastMove,
  kingInCheckSquare: externalKingInCheckSquare,
  turn: externalTurn,
  isFlipped: externalIsFlipped = false,
  promotionPrompt: externalPromotionPrompt,
  onSquareClick: externalOnSquareClick,
  onSelectPromotion: externalOnSelectPromotion,
  onCancelPromotion: externalOnCancelPromotion,
  interactive = true,
  className = '',
  presetKey,
  bestMoveArrow,
  moveClassification,
  gameKey,
}) => {
  // If no external boardState is provided (e.g. preview mode in Hero or Settings Studio),
  // maintain an internal chess.js engine instance so it remains 100% interactive using real rules!
  const hasExternalState = externalBoardState !== undefined;

  const [internalEngine, setInternalEngine] = useState<Chess>(() => {
    const fen = presetKey && PRESET_POSITIONS[presetKey]?.fen
      ? PRESET_POSITIONS[presetKey].fen
      : PRESET_POSITIONS.italian.fen;
    return new Chess(fen);
  });

  const [internalSelectedSquare, setInternalSelectedSquare] = useState<string | null>('c4');
  const [internalLastMove, setInternalLastMove] = useState<{ from: string; to: string } | null>({
    from: 'f1',
    to: 'c4',
  });
  const [internalPromotion, setInternalPromotion] = useState<PromotionPrompt | null>(null);

  // ── Arrow Drawing State ───────────────────────────────────────────────────
  const [arrows, setArrows] = useState<DrawnArrow[]>([]);
  const [drawingFrom, setDrawingFrom] = useState<string | null>(null);

  /** Clear all drawn arrows when a new game starts (gameKey or presetKey changes). */
  useEffect(() => {
    setArrows([]);
  }, [gameKey, presetKey]);

  const getNextArrowColor = useCallback(
    (currentArrows: DrawnArrow[]) => ARROW_COLORS[currentArrows.length % ARROW_COLORS.length],
    []
  );

  const handleSquareRightMouseDown = useCallback((square: string, e: React.MouseEvent) => {
    if (e.button !== 2) return;
    e.preventDefault();
    e.stopPropagation();
    setDrawingFrom(square);
  }, []);

  const handleSquareRightMouseUp = useCallback((square: string, e: React.MouseEvent) => {
    if (e.button !== 2) return;
    e.preventDefault();
    e.stopPropagation();
    setDrawingFrom(prev => {
      if (!prev) return null;
      if (prev === square) {
        // Same-square right-click: remove any arrow touching this square
        setArrows(a => a.filter(arr => arr.from !== square && arr.to !== square));
        return null;
      }
      setArrows(existingArrows => {
        const idx = existingArrows.findIndex(a => a.from === prev && a.to === square);
        if (idx >= 0) {
          // Toggle off existing arrow
          return existingArrows.filter((_, i) => i !== idx);
        }
        return [...existingArrows, { from: prev, to: square, color: getNextArrowColor(existingArrows) }];
      });
      return null;
    });
  }, [getNextArrowColor]);

  const handleBoardMouseLeave = useCallback(() => {
    setDrawingFrom(null);
  }, []);
  // ─────────────────────────────────────────────────────────────────────────

  // Sync internal engine when presetKey changes in preview mode
  useEffect(() => {
    if (!hasExternalState && presetKey && PRESET_POSITIONS[presetKey]) {
      const newEngine = new Chess(PRESET_POSITIONS[presetKey].fen);
      setInternalEngine(newEngine);
      setInternalSelectedSquare(null);
      setInternalLastMove(null);
    }
  }, [presetKey, hasExternalState]);

  // Compute active board state and legal moves
  const activeBoardState = hasExternalState
    ? externalBoardState!
    : boardFromChess(internalEngine);

  const activeSelectedSquare = hasExternalState
    ? externalSelectedSquare
    : internalSelectedSquare;

  const activeLastMove = hasExternalState ? externalLastMove : internalLastMove;

  const activeKingInCheckSquare = hasExternalState
    ? externalKingInCheckSquare
    : internalEngine.inCheck()
    ? findKingSquare(internalEngine, internalEngine.turn() as PieceColor)
    : null;

  const activePromotionPrompt = hasExternalState
    ? externalPromotionPrompt
    : internalPromotion;

  // Calculate internal legal moves if using standalone preview
  const internalLegalMovesData = useMemo(() => {
    if (hasExternalState || !internalSelectedSquare || internalEngine.isGameOver()) {
      return { moves: [], captures: [] };
    }
    try {
      const rawMoves = internalEngine.moves({
        square: internalSelectedSquare as any,
        verbose: true,
      });
      const moves: string[] = [];
      const captures: string[] = [];
      rawMoves.forEach((m) => {
        moves.push(m.to);
        if (m.captured || m.flags.includes('e')) {
          captures.push(m.to);
        }
      });
      return { moves, captures };
    } catch {
      return { moves: [], captures: [] };
    }
  }, [hasExternalState, internalSelectedSquare, internalEngine]);

  const activeLegalMoves = hasExternalState
    ? externalLegalMoves || []
    : internalLegalMovesData.moves;

  const activeLegalCaptures = hasExternalState
    ? externalLegalCaptures || []
    : internalLegalMovesData.captures;

  const isFlipped = externalIsFlipped;
  const files = isFlipped ? [...STANDARD_FILES].reverse() : STANDARD_FILES;
  const ranks = isFlipped ? [...STANDARD_RANKS].reverse() : STANDARD_RANKS;

  const getSizeClass = () => {
    switch (preferences.boardSize) {
      case 'sm':
        return 'w-[320px] max-w-full';
      case 'md':
        return 'w-[420px] max-w-full';
      case 'lg':
        return 'w-[520px] max-w-full';
      case 'responsive':
      default:
        return 'w-full max-w-[480px]';
    }
  };

  const isLightSquare = (fileIdx: number, rankIdx: number) => {
    const fIdx = STANDARD_FILES.indexOf(files[fileIdx]);
    const rIdx = parseInt(ranks[rankIdx], 10);
    return (fIdx + rIdx) % 2 === 0;
  };

  const handleCellClick = (square: string) => {
    if (!interactive) return;

    if (hasExternalState) {
      if (externalOnSquareClick) externalOnSquareClick(square);
      return;
    }

    // Standalone preview interaction
    if (internalSelectedSquare === square) {
      setInternalSelectedSquare(null);
      return;
    }

    if (internalSelectedSquare) {
      const candidateMoves = internalEngine.moves({
        square: internalSelectedSquare as any,
        verbose: true,
      });
      const targetMove = candidateMoves.find((m) => m.to === square);

      if (targetMove) {
        if (isPawnPromotion(internalEngine, internalSelectedSquare, square)) {
          setInternalPromotion({
            from: internalSelectedSquare,
            to: square,
            color: internalEngine.turn() as PieceColor,
          });
          return;
        }

        internalEngine.move({
          from: internalSelectedSquare,
          to: square,
        });
        setInternalLastMove({ from: internalSelectedSquare, to: square });
        setInternalSelectedSquare(null);
        setInternalEngine(new Chess(internalEngine.fen()));
        return;
      }
    }

    const piece = internalEngine.get(square as any);
    const isCurrentPlayer = piece && piece.color === internalEngine.turn();

    if (isCurrentPlayer) {
      setInternalSelectedSquare(square);
    } else {
      setInternalSelectedSquare(null);
    }
  };

  const handlePromotionSelection = (pieceType: PieceType) => {
    if (hasExternalState) {
      if (externalOnSelectPromotion) externalOnSelectPromotion(pieceType);
      return;
    }

    if (internalPromotion) {
      internalEngine.move({
        from: internalPromotion.from,
        to: internalPromotion.to,
        promotion: pieceType,
      });
      setInternalLastMove({ from: internalPromotion.from, to: internalPromotion.to });
      setInternalPromotion(null);
      setInternalSelectedSquare(null);
      setInternalEngine(new Chess(internalEngine.fen()));
    }
  };

  const activePresetTheme = useMemo(() => {
    return BOARD_THEMES.find((t) => t.id === preferences.themeId);
  }, [preferences.themeId]);

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      {/* Outer Board Frame */}
      <div
        className={`${getSizeClass()} aspect-square relative rounded-xl p-2.5 sm:p-3 transition-colors duration-300 shadow-2xl`}
        style={{
          backgroundColor: preferences.themeId === 'blue_marble' ? '#1c2d3a' : preferences.darkSquare,
          backgroundImage: `linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.2) 100%)`,
          boxShadow: preferences.themeId === 'blue_marble'
            ? '0 20px 40px -15px rgba(9, 20, 31, 0.8), inset 0 1px 1px rgba(255,255,255,0.2)'
            : '0 20px 40px -15px rgba(0,0,0,0.7), inset 0 1px 1px rgba(255,255,255,0.2)',
        }}
      >
        {/* Inner 8x8 Grid */}
        <div
          className="w-full h-full grid grid-cols-8 grid-rows-8 rounded-md overflow-hidden relative border border-black/20 shadow-inner"
          onMouseLeave={handleBoardMouseLeave}
        >
          {ranks.map((rank, rankIdx) =>
            files.map((file, fileIdx) => {
              const square = `${file}${rank}`;
              const isLight = isLightSquare(fileIdx, rankIdx);
              const piece = activeBoardState[square];
              const isSelected = preferences.showSelectedSquare && activeSelectedSquare === square;
              const isLastMoveFrom = preferences.showLastMove && activeLastMove?.from === square;
              const isLastMoveTo = preferences.showLastMove && activeLastMove?.to === square;
              const isLegalTarget = activeLegalMoves.includes(square);
              const isCapture = activeLegalCaptures.includes(square) || (isLegalTarget && piece !== null && piece !== undefined);
              const isCheckSquare = activeKingInCheckSquare === square;

              const activeTurn = hasExternalState
                ? externalTurn
                : (internalEngine.turn() as PieceColor);
              const isCurrentTurnPiece = piece && activeTurn && piece.color === activeTurn;

              const cursorClass = !interactive
                ? 'cursor-default'
                : isCurrentTurnPiece
                ? 'cursor-grab active:cursor-grabbing'
                : isLegalTarget
                ? 'cursor-pointer'
                : isSelected
                ? 'cursor-pointer'
                : 'cursor-default';

              const baseColor = isLight ? preferences.lightSquare : preferences.darkSquare;
              const squareTexture = !preferences.useCustomColors && activePresetTheme
                ? (isLight ? activePresetTheme.lightTexture : activePresetTheme.darkTexture)
                : undefined;

              // Highlight the arrow origin square while drawing
              const isArrowOrigin = drawingFrom === square;

              return (
                <div
                  key={square}
                  onClick={() => handleCellClick(square)}
                  onContextMenu={(e) => e.preventDefault()}
                  onMouseDown={(e) => handleSquareRightMouseDown(square, e)}
                  onMouseUp={(e) => handleSquareRightMouseUp(square, e)}
                  draggable={interactive && Boolean(isCurrentTurnPiece)}
                  onDragStart={(e) => {
                    if (!interactive || !isCurrentTurnPiece) return;
                    e.dataTransfer.setData('text/plain', square);
                    e.dataTransfer.effectAllowed = 'move';
                    handleCellClick(square);
                  }}
                  onDragOver={(e) => {
                    if (interactive) {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                    }
                  }}
                  onDrop={(e) => {
                    if (!interactive) return;
                    e.preventDefault();
                    const fromSquare = e.dataTransfer.getData('text/plain');
                    if (fromSquare && fromSquare !== square) {
                      handleCellClick(square);
                    }
                  }}
                  className={`relative flex items-center justify-center transition-colors duration-150 select-none overflow-hidden ${cursorClass}`}
                  style={{
                    backgroundColor: baseColor,
                    backgroundImage: squareTexture ? `url(${squareTexture})` : undefined,
                    backgroundSize: '100% 100%',
                    backgroundRepeat: 'no-repeat',
                  }}
                  data-square={square}
                >
                  {/* Last Move Highlighting */}
                  {(isLastMoveFrom || isLastMoveTo) && (
                    <div
                      className="absolute inset-0 pointer-events-none z-1 transition-opacity duration-200"
                      style={{
                        backgroundColor: 'rgba(234, 179, 8, 0.32)',
                        boxShadow: isLastMoveTo ? 'inset 0 0 10px rgba(234, 179, 8, 0.45)' : 'none',
                      }}
                    />
                  )}

                  {/* Arrow Drawing Origin Highlight */}
                  {isArrowOrigin && (
                    <div
                      className="absolute inset-0 pointer-events-none z-2"
                      style={{ backgroundColor: 'rgba(251, 191, 36, 0.45)' }}
                    />
                  )}

                  {/* King in Check Warning Highlight */}
                  {isCheckSquare && (
                    <div
                      className="absolute inset-0 pointer-events-none z-4 animate-pulse"
                      style={{
                        backgroundColor: 'rgba(239, 68, 68, 0.5)',
                        boxShadow: 'inset 0 0 14px rgba(220, 38, 38, 0.8)',
                      }}
                    />
                  )}

                  {/* Chess.com-Style Move Classification Indicator */}
                  {moveClassification &&
                    moveClassification.square === square &&
                    (() => {
                      const ind = CLASSIFICATION_INDICATOR[moveClassification.classification];
                      if (!ind) return null;
                      return (
                        <>
                          {/* Subtle full-square tint */}
                          <div
                            className="absolute inset-0 pointer-events-none z-2 transition-opacity duration-200"
                            style={{
                              backgroundColor: ind.ring,
                            }}
                          />
                          {/* Classification badge circle – top-right corner */}
                          <div
                            className="absolute pointer-events-none z-40 flex items-center justify-center"
                            style={{
                              top: '2px',
                              right: '2px',
                              width: '22px',
                              height: '22px',
                              borderRadius: '50%',
                              backgroundColor: ind.fill,
                              boxShadow: `0 0 8px ${ind.glow}, 0 2px 4px rgba(0,0,0,0.5)`,
                              border: '2px solid rgba(255,255,255,0.85)',
                              fontSize: '10px',
                              fontWeight: 900,
                              color: '#ffffff',
                              lineHeight: 1,
                              textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                            }}
                          >
                            {ind.icon}
                          </div>
                        </>
                      );
                    })()}

                  {/* Selected Square Highlight */}
                  {isSelected && (
                    <div
                      className="absolute inset-0 pointer-events-none border-2 border-amber-400 z-5 transition-all"
                      style={{
                        backgroundColor: 'rgba(251, 191, 36, 0.38)',
                      }}
                    />
                  )}

                  {/* Legal Move Indicator: Empty square dot */}
                  {preferences.showLegalMoves && isLegalTarget && !isCapture && (
                    <div className="absolute w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-slate-900/35 dark:bg-black/45 ring-2 ring-white/30 pointer-events-none z-20" />
                  )}

                  {/* Legal Move Indicator: Capture Target Ring */}
                  {preferences.showLegalMoves && isCapture && (
                    <div className="absolute inset-1 sm:inset-1.5 rounded-full border-4 border-rose-500/70 pointer-events-none z-20 animate-pulse" />
                  )}

                  {/* Custom SVG Chess Piece - pointer-events-none ensures flawless click bubbling to square */}
                  {piece && (
                    <div
                      className={`w-[84%] h-[84%] max-w-[84%] max-h-[84%] flex items-center justify-center z-10 pointer-events-none select-none transition-transform duration-150 ${
                        isSelected ? 'scale-108 drop-shadow-md' : 'scale-100'
                      }`}
                    >
                      <ChessPiece
                        type={piece.type}
                        color={piece.color}
                        style={preferences.pieceStyle}
                        className="w-full h-full pointer-events-none select-none"
                      />
                    </div>
                  )}

                  {/* Board Coordinates */}
                  {preferences.showCoordinates && (
                    <>
                      {fileIdx === 0 && (
                        <span
                          className="absolute top-0.5 left-1 text-[9px] sm:text-[11px] font-bold font-mono pointer-events-none select-none z-15"
                          style={{
                            color: isLight ? preferences.darkSquare : preferences.lightSquare,
                            textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                          }}
                        >
                          {rank}
                        </span>
                      )}

                      {rankIdx === 7 && (
                        <span
                          className="absolute bottom-0.5 right-1 text-[9px] sm:text-[11px] font-bold font-mono pointer-events-none select-none z-15"
                          style={{
                            color: isLight ? preferences.darkSquare : preferences.lightSquare,
                            textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                          }}
                        >
                          {file}
                        </span>
                      )}
                    </>
                  )}
                </div>
              );
            })
          )}

          {/* Best Move Engine Arrow Overlay */}
          {bestMoveArrow && (
            <BestMoveArrow
              from={bestMoveArrow.from}
              to={bestMoveArrow.to}
              isFlipped={isFlipped}
            />
          )}

          {/* User-Drawn Right-Click Arrows – single SVG overlay for precise alignment */}
          <UserArrows arrows={arrows} isFlipped={isFlipped} />

          {/* Pawn Promotion Overlay */}
          {activePromotionPrompt && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
              <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl text-center space-y-3 max-w-[280px]">
                <span className="text-xs font-semibold text-[var(--text-primary)] block">
                  Pawn Promotion
                </span>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Choose a promotion piece:
                </p>

                <div className="grid grid-cols-4 gap-2 pt-1">
                  {(['q', 'r', 'b', 'n'] as PieceType[]).map((pType) => (
                    <button
                      key={pType}
                      onClick={() => handlePromotionSelection(pType)}
                      className="w-12 h-12 p-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent)] hover:bg-[var(--bg-card-hover)] flex items-center justify-center transition-all cursor-pointer group"
                      title={pType.toUpperCase()}
                    >
                      <ChessPiece
                        type={pType}
                        color={activePromotionPrompt.color}
                        style={preferences.pieceStyle}
                        className="w-full h-full group-hover:scale-110 transition-transform"
                      />
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => {
                    if (hasExternalState && externalOnCancelPromotion) {
                      externalOnCancelPromotion();
                    } else {
                      setInternalPromotion(null);
                    }
                  }}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] pt-1 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Preset / Perspective Footer Label */}
      <div className="mt-3 flex items-center justify-between w-full max-w-[480px] px-1 text-xs text-slate-400">
        <span className="font-mono text-[11px]">
          {presetKey ? (PRESET_POSITIONS[presetKey]?.name || presetKey) : isFlipped ? 'Black Perspective' : 'White Perspective'}
        </span>
        <span className="text-[11px] opacity-75">
          {preferences.pieceStyle.toUpperCase()} · {preferences.themeId.replace('_', ' ').toUpperCase()}
        </span>
      </div>
    </div>
  );
};
