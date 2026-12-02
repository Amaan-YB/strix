/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Chess } from 'chess.js';
import {
  BoardState,
  CapturedPieces,
  DrawReason,
  GameStatus,
  MovePair,
  MoveRecord,
  PieceColor,
  PieceType,
} from '../types/chess';

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const STARTING_PIECE_COUNTS: Record<PieceType, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
  k: 1,
};

/**
 * Converts a chess.js board 8x8 array into our key-value BoardState (e.g. { e4: { type: 'p', color: 'w' } })
 */
export function boardFromChess(chess: Chess): BoardState {
  const board = chess.board();
  const state: BoardState = {};
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  for (let r = 0; r < 8; r++) {
    const rankNum = 8 - r;
    for (let c = 0; c < 8; c++) {
      const squareKey = `${files[c]}${rankNum}`;
      const cell = board[r][c];
      if (cell) {
        state[squareKey] = {
          type: cell.type as PieceType,
          color: cell.color as PieceColor,
        };
      } else {
        state[squareKey] = null;
      }
    }
  }

  return state;
}

/**
 * Finds the king square of the specified color to highlight in check.
 */
export function findKingSquare(chess: Chess, color: PieceColor): string | null {
  const board = chess.board();
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  for (let r = 0; r < 8; r++) {
    const rankNum = 8 - r;
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell && cell.type === 'k' && cell.color === color) {
        return `${files[c]}${rankNum}`;
      }
    }
  }
  return null;
}

/**
 * Determines whether a candidate move requires a promotion choice dialog.
 */
export function isPawnPromotion(chess: Chess, from: string, to: string): boolean {
  const piece = chess.get(from as any);
  if (!piece || piece.type !== 'p') return false;

  const targetRank = to[1];
  return (piece.color === 'w' && targetRank === '8') || (piece.color === 'b' && targetRank === '1');
}

/**
 * Evaluates current game status (check, checkmate, stalemate, draw).
 */
export function getGameStatus(chess: Chess): GameStatus {
  const turn = chess.turn() as PieceColor;
  const isCheck = chess.inCheck();
  const isCheckmate = chess.isCheckmate();
  const isStalemate = chess.isStalemate();
  const isDraw = chess.isDraw();

  let drawReason: DrawReason = null;
  if (isDraw) {
    if (isStalemate) drawReason = 'stalemate';
    else if (chess.isThreefoldRepetition()) drawReason = 'threefold_repetition';
    else if (chess.isInsufficientMaterial()) drawReason = 'insufficient_material';
    else drawReason = 'fifty_move_rule';
  }

  let winner: PieceColor | 'draw' | null = null;
  let statusText = `${turn === 'w' ? 'White' : 'Black'} to move`;

  if (isCheckmate) {
    winner = turn === 'w' ? 'b' : 'w';
    statusText = `Checkmate! ${winner === 'w' ? 'White' : 'Black'} wins`;
  } else if (isDraw) {
    winner = 'draw';
    if (drawReason === 'stalemate') statusText = 'Draw by Stalemate';
    else if (drawReason === 'threefold_repetition') statusText = 'Draw by Threefold Repetition';
    else if (drawReason === 'insufficient_material') statusText = 'Draw by Insufficient Material';
    else statusText = 'Draw by 50-Move Rule';
  } else if (isCheck) {
    statusText = `${turn === 'w' ? 'White' : 'Black'} King is in Check!`;
  }

  return {
    turn,
    isCheck,
    isCheckmate,
    isStalemate,
    isDraw,
    drawReason,
    isGameOver: isCheckmate || isDraw,
    winner,
    statusText,
  };
}

/**
 * Calculates pieces captured so far and material differential.
 */
export function calculateCapturedPieces(chess: Chess): CapturedPieces {
  const board = chess.board();
  const currentCounts = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell) {
        const color = cell.color as PieceColor;
        const type = cell.type as PieceType;
        currentCounts[color][type]++;
      }
    }
  }

  // Pieces captured from White (Black captured them)
  const whiteCaptured: PieceType[] = [];
  // Pieces captured from Black (White captured them)
  const blackCaptured: PieceType[] = [];

  (['p', 'n', 'b', 'r', 'q'] as PieceType[]).forEach((type) => {
    const missingWhite = STARTING_PIECE_COUNTS[type] - currentCounts.w[type];
    for (let i = 0; i < missingWhite; i++) whiteCaptured.push(type);

    const missingBlack = STARTING_PIECE_COUNTS[type] - currentCounts.b[type];
    for (let i = 0; i < missingBlack; i++) blackCaptured.push(type);
  });

  // Calculate material difference
  let whiteScore = 0;
  let blackScore = 0;
  (['p', 'n', 'b', 'r', 'q'] as PieceType[]).forEach((type) => {
    whiteScore += currentCounts.w[type] * PIECE_VALUES[type];
    blackScore += currentCounts.b[type] * PIECE_VALUES[type];
  });

  const diff = whiteScore - blackScore;
  const materialDiff = {
    color: diff > 0 ? ('w' as PieceColor) : diff < 0 ? ('b' as PieceColor) : null,
    diff: Math.abs(diff),
  };

  return {
    white: whiteCaptured,
    black: blackCaptured,
    materialDiff,
  };
}

/**
 * Organizes a linear move history list into White & Black move pairs.
 */
export function organizeMovePairs(moves: MoveRecord[]): MovePair[] {
  const pairs: MovePair[] = [];

  for (let i = 0; i < moves.length; i += 2) {
    const moveNumber = Math.floor(i / 2) + 1;
    pairs.push({
      moveNumber,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  return pairs;
}
