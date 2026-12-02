// src/services/brilliantMoveDetector.ts
// Detects "brilliant" (!!) sacrificial moves based on Stockfish MultiPV analysis
// and chess.js legal-move / Static Exchange Evaluation (SEE) verification.
// Returns an array of moveIndex values satisfying the criteria.

import { Chess, Move, PieceSymbol } from 'chess.js';
import { EngineService } from './engineService';
import { MoveAnalysis, EngineEvaluation, EnginePVLine } from '../types/engine';

export interface BrilliantDetectionOptions {
  /** Optional abort signal to cancel in-flight engine evaluations. */
  signal?: AbortSignal;
  /** Minimum net material (centipawns after SEE) that must be risked/sacrificed. */
  minSacrificeCp?: number;
  /** Reject sacrifices when the best alternative already holds at least this advantage (unless finding a mate). */
  maxAltWinningCp?: number;
  /** Minimum evaluation (from moving player's view) required for a sacrifice to be considered sound. */
  minSoundScoreCp?: number;
  /** Tolerance when comparing declined-sacrifice eval to accepted-sacrifice eval. */
  declinedCaptureToleranceCp?: number;
}

interface SacrificeCandidate {
  uci: string;
  to: string;
  capturedPiece: PieceSymbol;
  captureFen: string;
  netSacrifice: number;
  isMovedPieceCapture: boolean;
}

const PIECE_VALUE_CP: Record<PieceSymbol, number> = {
  p: 100,
  n: 300,
  b: 300,
  r: 500,
  q: 900,
  k: 0,
};

const MATE_BASE_CP = 30000;
const MATE_STEP_CP = 100;
const DEFAULT_MIN_SACRIFICE_CP = 100;
const DEFAULT_MAX_ALT_WINNING_CP = 650;
const DEFAULT_MIN_SOUND_SCORE_CP = -100;
const DEFAULT_DECLINED_TOLERANCE_CP = 50;
const DEFAULT_MIN_DEPTH = 4;

/** Cache key: `${fen}|${depth}|${multiPV}` */
function cacheKey(fen: string, depth: number, multiPV: number): string {
  return `${fen}|${depth}|${multiPV}`;
}

function createAbortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('Brilliant move detection aborted', 'AbortError');
  }
  const err = new Error('Brilliant move detection aborted');
  err.name = 'AbortError';
  return err;
}

/**
 * Convert a White-centric score/mate pair into a numeric centipawn score
 * from the moving player's perspective. Returns null if both are missing.
 */
function toPlayerEvalCp(
  score: number | null | undefined,
  mate: number | null | undefined,
  turn: 'w' | 'b',
): number | null {
  if (mate !== null && mate !== undefined) {
    if (mate === 0) return null;
    const whiteMateCp =
      mate > 0 ? MATE_BASE_CP - mate * MATE_STEP_CP : -MATE_BASE_CP - mate * MATE_STEP_CP;
    return turn === 'w' ? whiteMateCp : -whiteMateCp;
  }
  if (score === null || score === undefined || Number.isNaN(score)) return null;
  return turn === 'w' ? score : -score;
}

/** Compute material balance (centipawns) from `perspective`'s point of view. */
function materialBalance(board: Chess, perspective: 'w' | 'b'): number {
  let total = 0;
  for (const row of board.board()) {
    for (const sq of row) {
      if (!sq) continue;
      const val = PIECE_VALUE_CP[sq.type];
      total += sq.color === perspective ? val : -val;
    }
  }
  return total;
}

/**
 * Legal-move Static Exchange Evaluation (SEE) on `targetSq` starting from `board`.
 * Returns the maximum net material gain (centipawns) the side to move can achieve on `targetSq`.
 */
function seeGainOnSquare(board: Chess, targetSq: string, depthRemaining = 12): number {
  if (depthRemaining <= 0) return 0;
  const legalCaptures = (board.moves({ verbose: true }) as Move[]).filter(
    (m) => m.to === targetSq && Boolean(m.captured),
  );
  if (legalCaptures.length === 0) return 0;

  legalCaptures.sort((a, b) => {
    const valDiff = PIECE_VALUE_CP[a.piece] - PIECE_VALUE_CP[b.piece];
    if (valDiff !== 0) return valDiff;
    const promoA = a.promotion ? PIECE_VALUE_CP[a.promotion] : 0;
    const promoB = b.promotion ? PIECE_VALUE_CP[b.promotion] : 0;
    return promoB - promoA;
  });

  const bestCapture = legalCaptures[0];
  const capturedVal = bestCapture.captured ? PIECE_VALUE_CP[bestCapture.captured] : 0;
  const promoBonus = bestCapture.promotion
    ? PIECE_VALUE_CP[bestCapture.promotion] - PIECE_VALUE_CP.p
    : 0;
  const gain = capturedVal + promoBonus;

  const nextBoard = new Chess(board.fen());
  nextBoard.move({
    from: bestCapture.from,
    to: bestCapture.to,
    promotion: bestCapture.promotion,
  });

  const opponentReply = seeGainOnSquare(nextBoard, targetSq, depthRemaining - 1);
  return Math.max(0, gain - opponentReply);
}

/**
 * Identify all legal opponent captures after the move that inflict a net material loss
 * (after immediate legal recaptures on the capture square) relative to `fenBefore`.
 */
function findSacrificeCandidates(
  boardBefore: Chess,
  boardAfter: Chess,
  moveUci: string,
  turn: 'w' | 'b',
  minSacrificeCp: number,
): SacrificeCandidate[] {
  const matBefore = materialBalance(boardBefore, turn);
  const toSq = moveUci.slice(2, 4);
  const legalOppCaptures = (boardAfter.moves({ verbose: true }) as Move[]).filter((m) =>
    Boolean(m.captured),
  );

  const candidates: SacrificeCandidate[] = [];
  for (const capMove of legalOppCaptures) {
    const boardAtCap = new Chess(boardAfter.fen());
    const executed = boardAtCap.move({
      from: capMove.from,
      to: capMove.to,
      promotion: capMove.promotion,
    });
    if (!executed || !capMove.captured) continue;

    const matAtCap = materialBalance(boardAtCap, turn);
    const recaptureGain = seeGainOnSquare(boardAtCap, capMove.to);
    const netMaterialDelta = matAtCap - matBefore + recaptureGain;
    const netSacrifice = -netMaterialDelta;

    if (netSacrifice >= minSacrificeCp) {
      candidates.push({
        uci: `${capMove.from}${capMove.to}${capMove.promotion || ''}`,
        to: capMove.to,
        capturedPiece: capMove.captured,
        captureFen: boardAtCap.fen(),
        netSacrifice,
        isMovedPieceCapture: capMove.to === toSq,
      });
    }
  }

  return candidates;
}

/** Retrieve an engine evaluation (cached per invocation) with abort support. */
async function getEval(
  fen: string,
  depth: number,
  multiPV: number,
  cache: Map<string, EngineEvaluation>,
  signal?: AbortSignal,
): Promise<EngineEvaluation> {
  if (signal?.aborted) {
    throw createAbortError();
  }
  const key = cacheKey(fen, depth, multiPV);
  if (cache.has(key)) return cache.get(key)!;
  const ev = signal
    ? await EngineService.analyzePosition(fen, depth, multiPV, signal)
    : await EngineService.analyzePosition(fen, depth, multiPV);
  cache.set(key, ev);
  return ev;
}

/** Pick the strongest opponent capture candidate to test when the engine declines the sacrifice. */
function selectDeclinedCaptureCandidate(
  candidates: SacrificeCandidate[],
  oppLines: EnginePVLine[],
): SacrificeCandidate {
  for (const line of [...oppLines].sort((a, b) => a.rank - b.rank)) {
    const match = candidates.find((c) => c.uci === line.bestMove?.uci);
    if (match) return match;
  }
  return [...candidates].sort((a, b) => {
    if (a.isMovedPieceCapture !== b.isMovedPieceCapture) {
      return a.isMovedPieceCapture ? -1 : 1;
    }
    return b.netSacrifice - a.netSacrifice;
  })[0];
}

/**
 * Detect brilliant sacrificial moves from analyzed game moves.
 *
 * Criteria:
 * 1. Move is not Book or Forced (more than 1 legal move available).
 * 2. Move is rank-1 in pre-move MultiPV analysis with a clear advantage over the best
 *    alternative (`diff >= diffThreshold`), and the alternative isn't already trivially winning.
 * 3. Move offers a genuine material sacrifice (`netSacrifice >= minSacrificeCp` after SEE),
 *    either on the destination square or by leaving another piece en prise (deflection/zwischenzug).
 * 4. The sacrifice is objectively sound both against the opponent's best response (which may
 *    decline the sacrifice) and against accepting the sacrifice.
 */
export async function detectBrilliantMoves(
  moves: MoveAnalysis[],
  depth = 15,
  satThreshold = 150,
  diffThreshold = 120,
  options: BrilliantDetectionOptions = {},
): Promise<number[]> {
  const {
    signal,
    minSacrificeCp = DEFAULT_MIN_SACRIFICE_CP,
    maxAltWinningCp = DEFAULT_MAX_ALT_WINNING_CP,
    minSoundScoreCp = DEFAULT_MIN_SOUND_SCORE_CP,
    declinedCaptureToleranceCp = DEFAULT_DECLINED_TOLERANCE_CP,
  } = options;

  const localCache = new Map<string, EngineEvaluation>();
  const brilliantIndices: number[] = [];

  for (const move of moves) {
    if (signal?.aborted) {
      throw createAbortError();
    }

    const { moveIndex, turn, fenBefore, fenAfter, uci, classification } = move;
    if (classification === 'Book' || classification === 'Forced') continue;

    let boardBefore: Chess;
    let boardAfter: Chess;
    try {
      boardBefore = new Chess(fenBefore);
      boardAfter = new Chess(fenAfter);
    } catch {
      continue;
    }

    // Forced single-move positions cannot be brilliant.
    if (boardBefore.moves().length <= 1) continue;

    // ----- 1. Pre-move evaluation (MultiPV=2) -----
    const preEval = await getEval(fenBefore, depth, 2, localCache, signal);
    if (!preEval || !Array.isArray(preEval.lines) || preEval.lines.length < 2) continue;

    // Consistency check when top-level bestMove.uci is populated.
    if (preEval.bestMove?.uci && preEval.bestMove.uci !== uci) continue;

    // ----- 2. Identify the player's line (must be rank-1 with valid depth & score) -----
    const playerLine = preEval.lines.find((l) => l.bestMove?.uci === uci);
    if (!playerLine || playerLine.rank !== 1) continue;
    if (playerLine.depth > 0 && playerLine.depth < Math.min(DEFAULT_MIN_DEPTH, depth)) continue;

    const playerScore = toPlayerEvalCp(playerLine.score, playerLine.mate, turn);
    if (playerScore === null) continue;

    // ----- 3. Select best alternative line (excluding played move) -----
    const scoredAlts = preEval.lines
      .filter(
        (l) =>
          l.bestMove?.uci &&
          l.bestMove.uci !== uci &&
          toPlayerEvalCp(l.score, l.mate, turn) !== null,
      )
      .sort((a, b) => {
        const scoreA = toPlayerEvalCp(a.score, a.mate, turn)!;
        const scoreB = toPlayerEvalCp(b.score, b.mate, turn)!;
        return scoreB - scoreA || a.rank - b.rank;
      });

    const altLine = scoredAlts[0];
    if (!altLine) continue;

    const bestAltScore = toPlayerEvalCp(altLine.score, altLine.mate, turn)!;

    // Skip if the alternative already achieves a short forced mate or crushing advantage
    // (unless the sacrifice finds a forced mate where the alternative did not).
    if (altLine.mate !== null && bestAltScore > 0 && Math.abs(altLine.mate) <= 6) continue;
    if (bestAltScore >= maxAltWinningCp && playerLine.mate === null) continue;

    // ----- 4. Difficulty / advantage-gap check -----
    const diff = playerScore - bestAltScore;
    if (diff < diffThreshold) continue;

    // ----- 5. Verify genuine material sacrifice using chess.js + SEE -----
    const candidates = findSacrificeCandidates(boardBefore, boardAfter, uci, turn, minSacrificeCp);
    if (candidates.length === 0) continue;

    // Pure 1-pawn sacrifices require either a larger evaluation jump or a forced mate.
    const involvesPieceSacrifice = candidates.some(
      (c) => c.capturedPiece !== 'p' || c.netSacrifice >= 200,
    );
    if (!involvesPieceSacrifice && diff < Math.max(diffThreshold, 200) && playerLine.mate === null) {
      continue;
    }

    // ----- 6. Evaluate opponent's best response (MultiPV=2) -----
    const opponentEval = await getEval(fenAfter, depth, 2, localCache, signal);
    if (!opponentEval) continue;

    const oppLines = Array.isArray(opponentEval.lines) ? opponentEval.lines : [];
    const oppTopLine = oppLines.find((l) => l.rank === 1) ?? oppLines[0];
    const oppTopUci = oppTopLine?.bestMove?.uci || opponentEval.bestMove?.uci || '';
    if (!oppTopUci) continue;

    const acceptedCandidate = candidates.find((c) => c.uci === oppTopUci);

    if (acceptedCandidate) {
      // Opponent's best move accepts the sacrifice: verify capture position is sound.
      const captureEval = await getEval(
        acceptedCandidate.captureFen,
        depth,
        1,
        localCache,
        signal,
      );
      const captureScore = toPlayerEvalCp(captureEval?.score, captureEval?.mate, turn);
      if (captureScore === null) continue;

      if (captureScore < bestAltScore - satThreshold) continue;
      if (captureScore < minSoundScoreCp) continue;

      brilliantIndices.push(moveIndex);
    } else {
      // Opponent's best move declines the sacrifice: verify both declining and accepting fail.
      const oppScore =
        toPlayerEvalCp(oppTopLine?.score, oppTopLine?.mate, turn) ??
        toPlayerEvalCp(opponentEval.score, opponentEval.mate, turn);
      if (oppScore === null) continue;

      if (oppScore < bestAltScore - satThreshold) continue;
      if (oppScore < minSoundScoreCp) continue;

      const captureCandidate = selectDeclinedCaptureCandidate(candidates, oppLines);
      const captureEval = await getEval(captureCandidate.captureFen, depth, 1, localCache, signal);
      const captureScore = toPlayerEvalCp(captureEval?.score, captureEval?.mate, turn);
      if (captureScore === null) continue;

      if (captureScore < bestAltScore - satThreshold) continue;
      if (captureScore < minSoundScoreCp) continue;
      if (captureScore < oppScore - declinedCaptureToleranceCp) continue;

      brilliantIndices.push(moveIndex);
    }
  }

  return brilliantIndices;
}
