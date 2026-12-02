/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PieceType, PieceColor } from '../components/chessboard/pieces';

export type { PieceType, PieceColor };

export type Square =
  | 'a1' | 'a2' | 'a3' | 'a4' | 'a5' | 'a6' | 'a7' | 'a8'
  | 'b1' | 'b2' | 'b3' | 'b4' | 'b5' | 'b6' | 'b7' | 'b8'
  | 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'c6' | 'c7' | 'c8'
  | 'd1' | 'd2' | 'd3' | 'd4' | 'd5' | 'd6' | 'd7' | 'd8'
  | 'e1' | 'e2' | 'e3' | 'e4' | 'e5' | 'e6' | 'e7' | 'e8'
  | 'f1' | 'f2' | 'f3' | 'f4' | 'f5' | 'f6' | 'f7' | 'f8'
  | 'g1' | 'g2' | 'g3' | 'g4' | 'g5' | 'g6' | 'g7' | 'g8'
  | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'h7' | 'h8';

export interface BoardPiece {
  type: PieceType;
  color: PieceColor;
}

export type BoardState = Record<string, BoardPiece | null>;

export interface MoveRecord {
  ply: number;
  moveNumber: number;
  san: string;
  from: string;
  to: string;
  color: PieceColor;
  piece: PieceType;
  captured?: PieceType;
  promotion?: PieceType;
  fen: string;
}

export interface MovePair {
  moveNumber: number;
  white?: MoveRecord;
  black?: MoveRecord;
}

export type DrawReason =
  | 'stalemate'
  | 'threefold_repetition'
  | 'insufficient_material'
  | 'fifty_move_rule'
  | null;

export interface GameStatus {
  turn: PieceColor;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  drawReason: DrawReason;
  isGameOver: boolean;
  winner: PieceColor | 'draw' | null;
  statusText: string;
}

export interface CapturedPieces {
  white: PieceType[]; // pieces captured from White (Black captured them)
  black: PieceType[]; // pieces captured from Black (White captured them)
  materialDiff: {
    color: PieceColor | null;
    diff: number;
  };
}

export interface PromotionPrompt {
  from: string;
  to: string;
  color: PieceColor;
}
