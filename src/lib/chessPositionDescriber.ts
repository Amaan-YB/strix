/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Chess } from 'chess.js';
import { calculateCapturedPieces } from './chessUtils';
import { moveToSpokenEnglish } from './voiceChessParser';

export interface PositionPieceMap {
  kings: string[];
  queens: string[];
  rooks: string[];
  bishops: string[];
  knights: string[];
  pawns: string[];
}

export interface PositionDescriptionResult {
  moveNumber: number;
  turn: 'white' | 'black';
  isCheck: boolean;
  materialSummary: string;
  whitePieces: PositionPieceMap;
  blackPieces: PositionPieceMap;
  lastMoveSpoken: string | null;
  spokenFullDescription: string;
  spokenConciseSummary: string;
}

function initPieceMap(): PositionPieceMap {
  return {
    kings: [],
    queens: [],
    rooks: [],
    bishops: [],
    knights: [],
    pawns: [],
  };
}

function formatPieceList(nameSingular: string, namePlural: string, squares: string[]): string {
  if (squares.length === 0) return '';
  if (squares.length === 1) {
    return `${nameSingular} on ${squares[0]}`;
  }
  if (squares.length === 2) {
    return `${namePlural} on ${squares[0]} and ${squares[1]}`;
  }
  const last = squares[squares.length - 1];
  const prior = squares.slice(0, -1).join(', ');
  return `${namePlural} on ${prior}, and ${last}`;
}

export function describeChessPosition(
  chess: Chess,
  lastMoveSan?: string | null
): PositionDescriptionResult {
  const board = chess.board();
  const turn = chess.turn() === 'w' ? 'white' : 'black';
  const history = chess.history();
  const moveNumber = Math.floor(history.length / 2) + 1;
  const isCheck = chess.inCheck();

  const whitePieces = initPieceMap();
  const blackPieces = initPieceMap();

  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  for (let r = 0; r < 8; r++) {
    const rankNum = 8 - r;
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;

      const sq = `${files[c]}${rankNum}`;
      const targetMap = cell.color === 'w' ? whitePieces : blackPieces;

      switch (cell.type) {
        case 'k':
          targetMap.kings.push(sq);
          break;
        case 'q':
          targetMap.queens.push(sq);
          break;
        case 'r':
          targetMap.rooks.push(sq);
          break;
        case 'b':
          targetMap.bishops.push(sq);
          break;
        case 'n':
          targetMap.knights.push(sq);
          break;
        case 'p':
          targetMap.pawns.push(sq);
          break;
      }
    }
  }

  // Material summary
  const captured = calculateCapturedPieces(chess);
  let materialSummary = 'Material is equal.';
  if (captured.materialDiff.color && captured.materialDiff.diff > 0) {
    const leading = captured.materialDiff.color === 'w' ? 'White' : 'Black';
    materialSummary = `${leading} is up +${captured.materialDiff.diff} points in material.`;
  }

  // Construct White pieces phrase
  const whiteParts: string[] = [];
  if (whitePieces.kings.length) whiteParts.push(formatPieceList('King', 'Kings', whitePieces.kings));
  if (whitePieces.queens.length) whiteParts.push(formatPieceList('Queen', 'Queens', whitePieces.queens));
  if (whitePieces.rooks.length) whiteParts.push(formatPieceList('Rook', 'Rooks', whitePieces.rooks));
  if (whitePieces.bishops.length) whiteParts.push(formatPieceList('Bishop', 'Bishops', whitePieces.bishops));
  if (whitePieces.knights.length) whiteParts.push(formatPieceList('Knight', 'Knights', whitePieces.knights));
  if (whitePieces.pawns.length) whiteParts.push(formatPieceList('Pawn', 'Pawns', whitePieces.pawns));

  // Construct Black pieces phrase
  const blackParts: string[] = [];
  if (blackPieces.kings.length) blackParts.push(formatPieceList('King', 'Kings', blackPieces.kings));
  if (blackPieces.queens.length) blackParts.push(formatPieceList('Queen', 'Queens', blackPieces.queens));
  if (blackPieces.rooks.length) blackParts.push(formatPieceList('Rook', 'Rooks', blackPieces.rooks));
  if (blackPieces.bishops.length) blackParts.push(formatPieceList('Bishop', 'Bishops', blackPieces.bishops));
  if (blackPieces.knights.length) blackParts.push(formatPieceList('Knight', 'Knights', blackPieces.knights));
  if (blackPieces.pawns.length) blackParts.push(formatPieceList('Pawn', 'Pawns', blackPieces.pawns));

  const lastMoveSpoken = lastMoveSan ? moveToSpokenEnglish(lastMoveSan) : null;
  const lastMoveSentence = lastMoveSpoken ? ` Last move was ${lastMoveSpoken}.` : '';
  const checkSentence = isCheck ? ` ${turn === 'white' ? 'White' : 'Black'} is in check!` : '';

  const spokenConciseSummary = `Move ${moveNumber}. ${
    turn === 'white' ? 'White' : 'Black'
  } to move.${checkSentence} ${materialSummary}${lastMoveSentence}`;

  const spokenFullDescription = `Move ${moveNumber}. ${
    turn === 'white' ? 'White' : 'Black'
  } to move.${checkSentence} ${materialSummary} White pieces: ${whiteParts.join(
    ', '
  )}. Black pieces: ${blackParts.join(', ')}.${lastMoveSentence}`;

  return {
    moveNumber,
    turn,
    isCheck,
    materialSummary,
    whitePieces,
    blackPieces,
    lastMoveSpoken,
    spokenFullDescription,
    spokenConciseSummary,
  };
}

