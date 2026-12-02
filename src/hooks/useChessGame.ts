/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { Chess, Move } from 'chess.js';
import {
  BoardState,
  CapturedPieces,
  GameStatus,
  MovePair,
  MoveRecord,
  PieceColor,
  PieceType,
  PromotionPrompt,
} from '../types/chess';
import {
  boardFromChess,
  calculateCapturedPieces,
  findKingSquare,
  getGameStatus,
  isPawnPromotion,
  organizeMovePairs,
} from '../lib/chessUtils';

export interface UseChessGameOptions {
  initialFen?: string;
  autoFlipOnTurn?: boolean;
}

export function useChessGame(options: UseChessGameOptions = {}) {
  // Single authoritative chess.js instance
  const chessRef = useRef<Chess>(new Chess(options.initialFen));

  // Current visual board state
  const [boardState, setBoardState] = useState<BoardState>(() =>
    boardFromChess(chessRef.current)
  );

  // Board orientation
  const [isFlipped, setIsFlipped] = useState(false);

  // Selection & interaction state
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalMoves, setLegalMoves] = useState<string[]>([]);
  const [legalCaptures, setLegalCaptures] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  // Promotion modal state
  const [promotionPrompt, setPromotionPrompt] = useState<PromotionPrompt | null>(null);

  // Game state & statistics
  const [fen, setFen] = useState<string>(() => chessRef.current.fen());
  const [pgn, setPgn] = useState<string>(() => chessRef.current.pgn());
  const [status, setStatus] = useState<GameStatus>(() => getGameStatus(chessRef.current));
  const [capturedPieces, setCapturedPieces] = useState<CapturedPieces>(() =>
    calculateCapturedPieces(chessRef.current)
  );

  // History & playback navigation
  const [history, setHistory] = useState<MoveRecord[]>([]);
  const [viewingPly, setViewingPly] = useState<number | null>(null);

  // Sync auxiliary states from the authoritative chess instance
  const syncStateFromEngine = useCallback(() => {
    const engine = chessRef.current;
    setBoardState(boardFromChess(engine));
    setFen(engine.fen());
    setPgn(engine.pgn());
    setStatus(getGameStatus(engine));
    setCapturedPieces(calculateCapturedPieces(engine));
  }, []);

  // Update legal moves whenever selectedSquare changes
  useEffect(() => {
    if (!selectedSquare) {
      setLegalMoves([]);
      setLegalCaptures([]);
      return;
    }

    // Only allow selecting and moving if we are at the latest position
    if (viewingPly !== null && viewingPly < history.length) {
      setLegalMoves([]);
      setLegalCaptures([]);
      return;
    }

    const engine = chessRef.current;
    if (engine.isGameOver()) {
      setLegalMoves([]);
      setLegalCaptures([]);
      return;
    }

    try {
      const moves = engine.moves({
        square: selectedSquare as any,
        verbose: true,
      }) as Move[];

      const normalTargets: string[] = [];
      const captureTargets: string[] = [];

      moves.forEach((m) => {
        if (m.captured || m.flags.includes('e')) {
          captureTargets.push(m.to);
        } else {
          normalTargets.push(m.to);
        }
      });

      setLegalMoves([...normalTargets, ...captureTargets]);
      setLegalCaptures(captureTargets);
    } catch {
      setLegalMoves([]);
      setLegalCaptures([]);
    }
  }, [selectedSquare, viewingPly, history.length]);

  /**
   * Executes a move on the authoritative engine.
   */
  const makeMove = useCallback(
    (from: string, to: string, promotion: PieceType = 'q'): boolean => {
      // If we are currently browsing historical moves, snap back to latest before playing
      const engine = chessRef.current;
      if (viewingPly !== null) {
        // Rebuild engine to the current history end if needed
        engine.reset();
        history.forEach((rec) => {
          engine.move({
            from: rec.from,
            to: rec.to,
            promotion: rec.promotion,
          });
        });
        setViewingPly(null);
      }

      try {
        const moveResult = engine.move({
          from,
          to,
          promotion,
        });

        if (!moveResult) return false;

        const newPly = history.length + 1;
        const moveNumber = Math.ceil(newPly / 2);

        const record: MoveRecord = {
          ply: newPly,
          moveNumber,
          san: moveResult.san,
          from: moveResult.from,
          to: moveResult.to,
          color: moveResult.color as PieceColor,
          piece: moveResult.piece as PieceType,
          captured: moveResult.captured as PieceType | undefined,
          promotion: moveResult.promotion as PieceType | undefined,
          fen: engine.fen(),
        };

        setHistory((prev) => [...prev, record]);
        setLastMove({ from, to });
        setSelectedSquare(null);
        setLegalMoves([]);
        setLegalCaptures([]);
        setPromotionPrompt(null);
        syncStateFromEngine();

        return true;
      } catch (err) {
        console.warn('Illegal move attempted:', err);
        return false;
      }
    },
    [history, viewingPly, syncStateFromEngine]
  );

  /**
   * Selects a square and handles move execution, piece switching, or deselection.
   */
  const selectSquare = useCallback(
    (square: string) => {
      // If user is browsing history, clicking snaps back to latest position
      if (viewingPly !== null) {
        setViewingPly(null);
        const engine = chessRef.current;
        engine.reset();
        history.forEach((rec) => {
          engine.move({ from: rec.from, to: rec.to, promotion: rec.promotion });
        });
        syncStateFromEngine();
      }

      const engine = chessRef.current;
      if (engine.isGameOver()) return;

      // Case 1: Deselect if clicking the currently selected square
      if (selectedSquare === square) {
        setSelectedSquare(null);
        setLegalMoves([]);
        setLegalCaptures([]);
        return;
      }

      // Case 2: A square is already selected, check if this click is a legal move
      if (selectedSquare) {
        const candidateMoves = engine.moves({
          square: selectedSquare as any,
          verbose: true,
        }) as Move[];

        const targetMove = candidateMoves.find((m) => m.to === square);

        if (targetMove) {
          // Check for pawn promotion
          if (isPawnPromotion(engine, selectedSquare, square)) {
            setPromotionPrompt({
              from: selectedSquare,
              to: square,
              color: engine.turn() as PieceColor,
            });
            return;
          }

          // Execute standard move
          makeMove(selectedSquare, square);
          return;
        }
      }

      // Case 3: Click a piece belonging to the active player (select or switch selection)
      const pieceOnSquare = engine.get(square as any);
      const isCurrentPlayerPiece = pieceOnSquare && pieceOnSquare.color === engine.turn();

      if (isCurrentPlayerPiece) {
        const moves = engine.moves({
          square: square as any,
          verbose: true,
        }) as Move[];

        const normalTargets: string[] = [];
        const captureTargets: string[] = [];

        moves.forEach((m) => {
          if (m.captured || m.flags.includes('e')) {
            captureTargets.push(m.to);
          } else {
            normalTargets.push(m.to);
          }
        });

        setSelectedSquare(square);
        setLegalMoves([...normalTargets, ...captureTargets]);
        setLegalCaptures(captureTargets);
        return;
      }

      // Case 4: Click on an empty or opponent square without an active legal move -> clear selection
      setSelectedSquare(null);
      setLegalMoves([]);
      setLegalCaptures([]);
    },
    [selectedSquare, viewingPly, history, makeMove, syncStateFromEngine]
  );

  /**
   * Confirms pawn promotion with the chosen piece type.
   */
  const completePromotion = useCallback(
    (pieceType: PieceType) => {
      if (!promotionPrompt) return;
      makeMove(promotionPrompt.from, promotionPrompt.to, pieceType);
      setPromotionPrompt(null);
    },
    [promotionPrompt, makeMove]
  );

  const cancelPromotion = useCallback(() => {
    setPromotionPrompt(null);
    setSelectedSquare(null);
  }, []);

  /**
   * Undo the most recent move.
   */
  const undo = useCallback((): boolean => {
    const engine = chessRef.current;
    const undoneMove = engine.undo();
    if (!undoneMove) return false;

    setHistory((prev) => {
      const updated = prev.slice(0, -1);
      const previousLast = updated.length > 0 ? updated[updated.length - 1] : null;
      setLastMove(previousLast ? { from: previousLast.from, to: previousLast.to } : null);
      return updated;
    });

    setViewingPly(null);
    setSelectedSquare(null);
    setLegalMoves([]);
    setLegalCaptures([]);
    setPromotionPrompt(null);
    syncStateFromEngine();
    return true;
  }, [syncStateFromEngine]);

  /**
   * Resets game to start or loads custom FEN.
   */
  const resetGame = useCallback(
    (customFen?: string) => {
      const engine = customFen ? new Chess(customFen) : new Chess();
      chessRef.current = engine;
      setHistory([]);
      setViewingPly(null);
      setSelectedSquare(null);
      setLegalMoves([]);
      setLegalCaptures([]);
      setLastMove(null);
      setPromotionPrompt(null);
      syncStateFromEngine();
    },
    [syncStateFromEngine]
  );

  /**
   * Historical position navigation.
   */
  const goToMove = useCallback(
    (ply: number) => {
      if (ply < 0 || ply > history.length) return;

      const tempEngine = new Chess(options.initialFen);
      for (let i = 0; i < ply; i++) {
        tempEngine.move({
          from: history[i].from,
          to: history[i].to,
          promotion: history[i].promotion,
        });
      }

      setBoardState(boardFromChess(tempEngine));
      setViewingPly(ply);
      setSelectedSquare(null);
      const moveRec = ply > 0 ? history[ply - 1] : null;
      setLastMove(moveRec ? { from: moveRec.from, to: moveRec.to } : null);
      setStatus(getGameStatus(tempEngine));
    },
    [history, options.initialFen]
  );

  const goToFirstMove = useCallback(() => goToMove(0), [goToMove]);
  const goToLastMove = useCallback(() => {
    setViewingPly(null);
    syncStateFromEngine();
    const last = history.length > 0 ? history[history.length - 1] : null;
    setLastMove(last ? { from: last.from, to: last.to } : null);
  }, [history, syncStateFromEngine]);

  const goToPreviousMove = useCallback(() => {
    const current = viewingPly === null ? history.length : viewingPly;
    if (current > 0) goToMove(current - 1);
  }, [viewingPly, history.length, goToMove]);

  const goToNextMove = useCallback(() => {
    if (viewingPly === null) return;
    if (viewingPly < history.length) {
      if (viewingPly + 1 === history.length) {
        goToLastMove();
      } else {
        goToMove(viewingPly + 1);
      }
    }
  }, [viewingPly, history.length, goToMove, goToLastMove]);

  const flipBoard = useCallback(() => {
    setIsFlipped((prev) => !prev);
  }, []);

  const copyFen = useCallback(async (): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(fen);
      return true;
    } catch {
      return false;
    }
  }, [fen]);

  const copyPgn = useCallback(async (): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(pgn);
      return true;
    } catch {
      return false;
    }
  }, [pgn]);

  // King square in check
  const kingInCheckSquare = status.isCheck
    ? findKingSquare(chessRef.current, status.turn)
    : null;

  return {
    boardState,
    fen,
    pgn,
    status,
    history,
    movePairs: organizeMovePairs(history),
    viewingPly,
    capturedPieces,
    selectedSquare,
    legalMoves,
    legalCaptures,
    lastMove,
    kingInCheckSquare,
    promotionPrompt,
    isFlipped,
    selectSquare,
    makeMove,
    completePromotion,
    cancelPromotion,
    undo,
    resetGame,
    goToMove,
    goToFirstMove,
    goToLastMove,
    goToPreviousMove,
    goToNextMove,
    flipBoard,
    copyFen,
    copyPgn,
  };
}
