/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { spawn, ChildProcess } from 'child_process';
import { Chess } from 'chess.js';
import path from 'path';
import { OpeningBookService } from './openingBookService';

export interface EnginePVLine {
  rank: number;
  score: number | null; // Centipawns normalized to White perspective (+ White advantage, - Black advantage)
  mate: number | null;  // Mate in N plies (positive = White wins, negative = Black wins)
  relativeScore: number | null; // From side-to-move perspective
  relativeMate: number | null;
  bestMove: {
    uci: string;
    san: string;
    from: string;
    to: string;
    promotion?: string;
  };
  pvUci: string[];
  pvSan: string[];
  depth: number;
  nodes: number;
  nps: number;
  timeMs: number;
}

export interface EngineEvaluationResult {
  fen: string;
  depth: number;
  nodes: number;
  timeMs: number;
  score: number | null; // White perspective (+ White, - Black)
  mate: number | null;  // White perspective (+ White mates, - Black mates)
  winProbability: number; // 0 to 100% White win chance
  bestMove: {
    uci: string;
    san: string;
    from: string;
    to: string;
    promotion?: string;
  };
  pv: string[]; // SAN moves
  pvUci: string[];
  lines: EnginePVLine[];
}

export type MoveClassification =
  | 'Book'
  | 'Best'
  | 'Excellent'
  | 'Good'
  | 'Inaccuracy'
  | 'Mistake'
  | 'Blunder'
  | 'Forced';

export interface MoveAnalysis {
  moveIndex: number;
  moveNumber: number;
  turn: 'w' | 'b';
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: { score: number | null; mate: number | null };
  evalAfter: { score: number | null; mate: number | null };
  winProbabilityBefore: number;
  winProbabilityAfter: number;
  centipawnLoss: number;
  classification: MoveClassification;
  bestMove: { uci: string; san: string };
  comment?: string;
  explanation: string;
}

export interface CriticalMoment {
  moveIndex: number;
  moveNumber: number;
  turn: 'w' | 'b';
  san: string;
  classification: string;
  description: string;
  evalChange: number;
}

export interface GameAnalysisResult {
  success: boolean;
  totalMoves: number;
  moves: MoveAnalysis[];
  summary: {
    whiteAccuracy: number;
    blackAccuracy: number;
    whiteAvgCentipawnLoss: number;
    blackAvgCentipawnLoss: number;
    counts: {
      white: { best: number; excellent: number; good: number; inaccuracy: number; mistake: number; blunder: number; book: number; forced: number };
      black: { best: number; excellent: number; good: number; inaccuracy: number; mistake: number; blunder: number; book: number; forced: number };
    };
    criticalMoments: CriticalMoment[];
  };
}

interface QueuedTask<T> {
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: any) => void;
}

class StockfishService {
  private engineProcess: ChildProcess | null = null;
  private isReady = false;
  private initPromise: Promise<void> | null = null;
  private queue: QueuedTask<any>[] = [];
  private isProcessingQueue = false;
  private currentListener: ((line: string) => void) | null = null;
  private buffer = '';

  constructor() {
    this.initPromise = this.initEngine();
  }

  private async initEngine(): Promise<void> {
    try {
      // Find stockfish executable path via the npm stockfish package
      const findEngine = (await import('stockfish/scripts/findEngine.js' as any)).default || (await import('stockfish/scripts/findEngine.js' as any));
      const enginePath = typeof findEngine === 'function' ? findEngine() : path.resolve(process.cwd(), 'node_modules/stockfish/bin/stockfish-19.js');

      console.log('[StockfishService] Launching Stockfish engine from:', enginePath);
      this.engineProcess = spawn(process.execPath, [enginePath], {
        stdio: ['pipe', 'pipe', 'inherit'],
      });

      this.engineProcess.stdout?.on('data', (data: Buffer) => {
        this.buffer += data.toString();
        const lines = this.buffer.split('\n');
        this.buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          if (this.currentListener) {
            this.currentListener(trimmed);
          }
        }
      });

      this.engineProcess.on('error', (err) => {
        console.error('[StockfishService] Process error:', err);
        this.isReady = false;
      });

      this.engineProcess.on('exit', (code, signal) => {
        console.warn(`[StockfishService] Process exited with code ${code}, signal ${signal}`);
        this.isReady = false;
        this.engineProcess = null;
      });

      // Handshake UCI
      await this.sendCommandAndWait('uci', 'uciok', 10000);
      await this.sendCommand('setoption name Threads value 2');
      await this.sendCommand('setoption name Hash value 32');
      await this.sendCommandAndWait('isready', 'readyok', 5000);

      this.isReady = true;
      console.log('[StockfishService] Stockfish UCI engine ready for evaluation.');
    } catch (err) {
      console.error('[StockfishService] Failed to initialize engine:', err);
      this.isReady = false;
      throw err;
    }
  }

  private async ensureReady(): Promise<void> {
    if (this.initPromise) {
      await this.initPromise;
    }
    if (!this.engineProcess || !this.isReady) {
      this.initPromise = this.initEngine();
      await this.initPromise;
    }
  }

  private sendCommand(command: string): void {
    if (!this.engineProcess?.stdin?.writable) {
      throw new Error('Stockfish process is not writable.');
    }
    this.engineProcess.stdin.write(`${command}\n`);
  }

  private sendCommandAndWait(command: string, expectedReply: string, timeoutMs = 8000): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.currentListener = null;
        reject(new Error(`Timeout waiting for reply '${expectedReply}' to command '${command}'`));
      }, timeoutMs);

      this.currentListener = (line: string) => {
        if (line.includes(expectedReply)) {
          clearTimeout(timer);
          this.currentListener = null;
          resolve();
        }
      };

      this.sendCommand(command);
    });
  }

  /**
   * Enqueue task to prevent interleaved UCI communication.
   */
  private runExclusive<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        execute: task,
        resolve,
        reject,
      });
      this.processQueue();
    });
  }

  private async processQueue() {
    if (this.isProcessingQueue) return;
    this.isProcessingQueue = true;

    while (this.queue.length > 0) {
      const task = this.queue.shift();
      if (!task) break;

      try {
        await this.ensureReady();
        const result = await task.execute();
        task.resolve(result);
      } catch (err) {
        task.reject(err);
      }
    }

    this.isProcessingQueue = false;
  }

  /**
   * Analyze position with FEN, depth, and multiPV.
   */
  public async analyzePosition(
    fen: string,
    depth: number = 15,
    multiPV: number = 1
  ): Promise<EngineEvaluationResult> {
    const clampedDepth = Math.max(1, Math.min(depth, 30));
    const clampedPV = Math.max(1, Math.min(multiPV, 5));

    // Determine turn from FEN to normalize to White's perspective
    const chess = new Chess(fen);
    const turn = chess.turn(); // 'w' | 'b'

    return this.runExclusive(async () => {
      return new Promise<EngineEvaluationResult>((resolve, reject) => {
        const linesMap = new Map<number, EnginePVLine>();
        let overallDepth = 0;
        let overallNodes = 0;
        let overallTime = 0;

        const timeoutTimer = setTimeout(() => {
          this.sendCommand('stop');
          this.currentListener = null;
          reject(new Error(`Analysis timed out at depth ${clampedDepth}`));
        }, 30000);

        this.currentListener = (line: string) => {
          // Parse info lines
          if (line.startsWith('info ') && line.includes('score ')) {
            const parsed = this.parseUciInfoLine(line, fen, turn);
            if (parsed) {
              linesMap.set(parsed.rank, parsed);
              overallDepth = Math.max(overallDepth, parsed.depth);
              overallNodes = Math.max(overallNodes, parsed.nodes);
              overallTime = Math.max(overallTime, parsed.timeMs);
            }
          }

          // Best move signals finish
          if (line.startsWith('bestmove ')) {
            clearTimeout(timeoutTimer);
            this.currentListener = null;

            const parts = line.split(' ');
            const bestUci = parts[1];

            const sortedLines = Array.from(linesMap.values()).sort((a, b) => a.rank - b.rank);
            const primaryLine = sortedLines[0] || null;

            const bestMoveData = primaryLine
              ? primaryLine.bestMove
              : this.formatMove(fen, bestUci);

            const score = primaryLine ? primaryLine.score : 0;
            const mate = primaryLine ? primaryLine.mate : null;

            // Winning probability formula: standard Sigmoid over centipawns
            const winProb = this.calculateWinProbability(score, mate);

            resolve({
              fen,
              depth: overallDepth || clampedDepth,
              nodes: overallNodes,
              timeMs: overallTime,
              score,
              mate,
              winProbability: winProb,
              bestMove: bestMoveData,
              pv: primaryLine ? primaryLine.pvSan : (bestMoveData ? [bestMoveData.san] : []),
              pvUci: primaryLine ? primaryLine.pvUci : (bestUci ? [bestUci] : []),
              lines: sortedLines.length > 0 ? sortedLines : [
                {
                  rank: 1,
                  score,
                  mate,
                  relativeScore: primaryLine?.relativeScore ?? 0,
                  relativeMate: primaryLine?.relativeMate ?? null,
                  bestMove: bestMoveData,
                  pvUci: [bestUci],
                  pvSan: [bestMoveData.san],
                  depth: clampedDepth,
                  nodes: overallNodes,
                  nps: 0,
                  timeMs: overallTime,
                },
              ],
            });
          }
        };

        // Send UCI command sequence
        this.sendCommand('stop');
        this.sendCommand(`setoption name MultiPV value ${clampedPV}`);
        this.sendCommand(`position fen ${fen}`);
        this.sendCommand(`go depth ${clampedDepth}`);
      });
    });
  }

  /**
   * Get best move with optional skill level & movetime.
   */
  public async getBestMove(
    fen: string,
    skillLevel: number = 20,
    timeMs: number = 1000,
    depth?: number
  ) {
    const clampedSkill = Math.max(0, Math.min(skillLevel, 20));
    const clampedTime = Math.max(100, Math.min(timeMs, 10000));
    const chess = new Chess(fen);
    const turn = chess.turn();

    return this.runExclusive(async () => {
      return new Promise<any>((resolve, reject) => {
        let bestUci = '';
        let lastScore: number | null = 0;
        let lastMate: number | null = null;
        let lastPvSan: string[] = [];

        const timeout = setTimeout(() => {
          this.sendCommand('stop');
          this.currentListener = null;
          reject(new Error('Engine timed out getting best move'));
        }, clampedTime + 5000);

        this.currentListener = (line: string) => {
          if (line.startsWith('info ') && line.includes('score ')) {
            const parsed = this.parseUciInfoLine(line, fen, turn);
            if (parsed && parsed.rank === 1) {
              lastScore = parsed.score;
              lastMate = parsed.mate;
              lastPvSan = parsed.pvSan;
            }
          }

          if (line.startsWith('bestmove ')) {
            clearTimeout(timeout);
            this.currentListener = null;

            const parts = line.split(' ');
            bestUci = parts[1];

            const moveDetails = this.formatMove(fen, bestUci);
            resolve({
              success: true,
              bestMove: moveDetails,
              evaluation: {
                score: lastScore,
                mate: lastMate,
              },
              pv: lastPvSan.length > 0 ? lastPvSan : [moveDetails.san],
            });
          }
        };

        this.sendCommand('stop');
        this.sendCommand(`setoption name Skill Level value ${clampedSkill}`);
        this.sendCommand('setoption name MultiPV value 1');
        this.sendCommand(`position fen ${fen}`);

        if (depth) {
          this.sendCommand(`go depth ${Math.min(depth, 30)}`);
        } else {
          this.sendCommand(`go movetime ${clampedTime}`);
        }
      });
    });
  }

  /**
   * Full Chess.com-style move-by-move game analysis with Book, Forced, and quality classifications.
   */
  public async analyzeGame(pgn: string, depth: number = 12): Promise<GameAnalysisResult> {
    const game = new Chess();
    try {
      game.loadPgn(pgn);
    } catch (err: any) {
      throw new Error(`Invalid PGN provided: ${err.message}`);
    }

    const historyMoves = game.history({ verbose: true });
    if (historyMoves.length === 0) {
      throw new Error('PGN contains no moves.');
    }

    // Step through each position, evaluate before move and after move
    const replay = new Chess();
    const moveAnalyses: MoveAnalysis[] = [];

    let whiteLossTotal = 0;
    let blackLossTotal = 0;
    let whiteMovesCount = 0;
    let blackMovesCount = 0;
    const whiteAccuracies: number[] = [];
    const blackAccuracies: number[] = [];

    const counts = {
      white: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, book: 0, forced: 0 },
      black: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, book: 0, forced: 0 },
    };

    const criticalMoments: CriticalMoment[] = [];

    // Analyze initial starting position
    let prevEval = await this.analyzePosition(replay.fen(), Math.min(depth, 14), 1);

    // Track whether the game is currently within recognized opening book lines
    let inBook = true;

    for (let i = 0; i < historyMoves.length; i++) {
      const m = historyMoves[i];
      const fenBefore = replay.fen();
      const turn = m.color as 'w' | 'b';
      const moveNumber = Math.floor(i / 2) + 1;
      const uci = `${m.from}${m.to}${m.promotion || ''}`;

      // Check number of legal moves to detect Forced moves (e.g. only 1 legal escape from check)
      const legalMovesCount = replay.moves().length;
      const isForced = legalMovesCount === 1;

      // Check opening book membership using genuine opening database
      let isBook = false;
      let bookOpeningName: string | undefined;
      if (inBook) {
        const bookCheck = OpeningBookService.isBookMove(fenBefore, m.san, uci);
        if (bookCheck.isBook) {
          isBook = true;
          bookOpeningName = bookCheck.openingName;
        } else {
          // Once a player deviates from theory, remaining moves are evaluated by engine
          inBook = false;
        }
      }

      // Execute move on authoritative board
      replay.move(m);
      const fenAfter = replay.fen();

      // Analyze position after move with Stockfish
      const currEval = await this.analyzePosition(fenAfter, Math.min(depth, 14), 1);

      // Centipawn scores from White's perspective (+ White advantage, - Black advantage)
      const evalBeforeScore = this.normalizeEvalToCp(prevEval.score, prevEval.mate);
      const evalAfterScore = this.normalizeEvalToCp(currEval.score, currEval.mate);

      // Perspective scores for the side making the move
      const sideBeforeScore = turn === 'w' ? evalBeforeScore : -evalBeforeScore;
      const sideAfterScore = turn === 'w' ? evalAfterScore : -evalAfterScore;

      // Calculate win probabilities from active player's perspective (0.0 to 1.0)
      const winProbBefore = 1 / (1 + Math.pow(10, -sideBeforeScore / 400));
      const winProbAfter = 1 / (1 + Math.pow(10, -sideAfterScore / 400));
      const winProbLoss = Math.max(0, winProbBefore - winProbAfter);

      // Check if move matches engine top recommendation or ends game
      const wasEngineBest =
        prevEval.bestMove.san === m.san ||
        prevEval.bestMove.uci === uci ||
        (m.san === prevEval.bestMove.san.replace('+', '')) ||
        (m.san.startsWith(prevEval.bestMove.san));

      // Calculate raw centipawn loss from active player's perspective
      let cpLoss = 0;
      if (wasEngineBest || replay.isGameOver() || (sideBeforeScore > 25000 && sideAfterScore > 25000)) {
        cpLoss = 0;
      } else {
        cpLoss = Math.max(0, sideBeforeScore - sideAfterScore);
      }

      // Track losses for ACPL calculation
      if (turn === 'w') {
        whiteLossTotal += cpLoss;
        whiteMovesCount++;
      } else {
        blackLossTotal += cpLoss;
        blackMovesCount++;
      }

      // Classification using Chess.com-style thresholds and logic
      let classification: MoveClassification;

      if (isForced) {
        classification = 'Forced';
      } else if (isBook) {
        classification = 'Book';
      } else if (wasEngineBest || winProbLoss <= 0.005 || cpLoss <= 8) {
        classification = 'Best';
      } else if (winProbLoss <= 0.02 || cpLoss <= 25) {
        classification = 'Excellent';
      } else if (winProbLoss <= 0.05 || cpLoss <= 60) {
        classification = 'Good';
      } else if (winProbLoss <= 0.12 || cpLoss <= 140) {
        classification = 'Inaccuracy';
      } else if (winProbLoss <= 0.22 || cpLoss <= 270) {
        classification = 'Mistake';
      } else {
        classification = 'Blunder';
      }

      // Update counters
      const playerCounts = turn === 'w' ? counts.white : counts.black;
      if (classification === 'Forced') playerCounts.forced++;
      else if (classification === 'Book') playerCounts.book++;
      else if (classification === 'Best') playerCounts.best++;
      else if (classification === 'Excellent') playerCounts.excellent++;
      else if (classification === 'Good') playerCounts.good++;
      else if (classification === 'Inaccuracy') playerCounts.inaccuracy++;
      else if (classification === 'Mistake') playerCounts.mistake++;
      else if (classification === 'Blunder') playerCounts.blunder++;

      // Chess.com standard move accuracy formula based on win probability loss
      // Acc_i = 103.1668 * exp(-0.04354 * winProbLoss * 100) - 3.1668
      if (!isForced) {
        const moveAcc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * winProbLoss * 100) - 3.1668));
        if (turn === 'w') {
          whiteAccuracies.push(moveAcc);
        } else {
          blackAccuracies.push(moveAcc);
        }
      }

      // Generate insightful tactical explanation
      const explanation = this.generateMoveExplanation({
        classification,
        playedSan: m.san,
        bestSan: prevEval.bestMove.san,
        cpLoss,
        turn,
        evalBeforeScore,
        evalAfterScore,
        evalBeforeMate: prevEval.mate,
        evalAfterMate: currEval.mate,
        bookOpeningName,
      });

      // Critical moment detection for decisive swings
      if (
        classification === 'Blunder' ||
        classification === 'Mistake' ||
        (prevEval.mate && !currEval.mate) ||
        (!prevEval.mate && currEval.mate)
      ) {
        criticalMoments.push({
          moveIndex: i,
          moveNumber,
          turn,
          san: m.san,
          classification,
          description: explanation,
          evalChange: turn === 'w' ? -(cpLoss / 100) : (cpLoss / 100),
        });
      }

      moveAnalyses.push({
        moveIndex: i,
        moveNumber,
        turn,
        san: m.san,
        uci,
        fenBefore,
        fenAfter,
        evalBefore: { score: prevEval.score, mate: prevEval.mate },
        evalAfter: { score: currEval.score, mate: currEval.mate },
        winProbabilityBefore: Math.round(winProbBefore * 1000) / 10,
        winProbabilityAfter: Math.round(winProbAfter * 1000) / 10,
        centipawnLoss: cpLoss,
        classification,
        bestMove: { uci: prevEval.bestMove.uci, san: prevEval.bestMove.san },
        comment: classification === 'Blunder' ? `Blunder! Best was ${prevEval.bestMove.san}` : undefined,
        explanation,
      });

      prevEval = currEval;
    }

    const whiteAvgCp = whiteMovesCount > 0 ? Math.round(whiteLossTotal / whiteMovesCount) : 0;
    const blackAvgCp = blackMovesCount > 0 ? Math.round(blackLossTotal / blackMovesCount) : 0;

    // Calculate final overall player accuracies
    const whiteAccuracy = whiteAccuracies.length > 0
      ? Math.round((whiteAccuracies.reduce((a, b) => a + b, 0) / whiteAccuracies.length) * 10) / 10
      : 100;

    const blackAccuracy = blackAccuracies.length > 0
      ? Math.round((blackAccuracies.reduce((a, b) => a + b, 0) / blackAccuracies.length) * 10) / 10
      : 100;

    return {
      success: true,
      totalMoves: historyMoves.length,
      moves: moveAnalyses,
      summary: {
        whiteAccuracy,
        blackAccuracy,
        whiteAvgCentipawnLoss: whiteAvgCp,
        blackAvgCentipawnLoss: blackAvgCp,
        counts,
        criticalMoments: criticalMoments.slice(0, 8),
      },
    };
  }

  /**
   * Generates a clear, contextual human explanation for a move classification.
   */
  private generateMoveExplanation(params: {
    classification: MoveClassification;
    playedSan: string;
    bestSan: string;
    cpLoss: number;
    turn: 'w' | 'b';
    evalBeforeScore: number;
    evalAfterScore: number;
    evalBeforeMate: number | null;
    evalAfterMate: number | null;
    bookOpeningName?: string;
  }): string {
    const {
      classification,
      playedSan,
      bestSan,
      cpLoss,
      evalBeforeMate,
      evalAfterMate,
      bookOpeningName,
    } = params;

    switch (classification) {
      case 'Forced':
        return 'This was the only legal move available in the position.';

      case 'Book':
        return bookOpeningName
          ? `Standard opening book theory in the ${bookOpeningName}.`
          : 'Standard established opening book theory.';

      case 'Best':
        return `The engine's top choice (${playedSan}), maintaining optimal coordination and advantage.`;

      case 'Excellent':
        return `An excellent move that preserves the evaluation without conceding ground to ${bestSan}.`;

      case 'Good':
        return `A solid move, though ${bestSan} provided a slightly more ambitious continuation.`;

      case 'Inaccuracy':
        return `An inaccuracy. Playing ${bestSan} was more precise, keeping tighter central control.`;

      case 'Mistake':
        return `A mistake conceding ${(cpLoss / 100).toFixed(1)} pawns. Playing ${bestSan} was significantly better.`;

      case 'Blunder': {
        if (evalBeforeMate !== null && evalAfterMate === null) {
          return `Blunder! Missed a forced checkmate sequence with ${bestSan}.`;
        }
        if (evalBeforeMate === null && evalAfterMate !== null) {
          return `Blunder! ${playedSan} allows an unavoidable checkmating attack. ${bestSan} was required to defend.`;
        }
        const pawnDrop = (cpLoss / 100).toFixed(1);
        return `Blunder dropping ${pawnDrop} pawns of evaluation. Best move was ${bestSan} to maintain safety.`;
      }

      default:
        return `Played ${playedSan}. Stockfish suggested ${bestSan}.`;
    }
  }

  /**
   * Helper: Parses a UCI info string into an EnginePVLine.
   */
  private parseUciInfoLine(line: string, fen: string, sideToMove: 'w' | 'b'): EnginePVLine | null {
    const tokens = line.split(' ');
    let rank = 1;
    let depth = 0;
    let nodes = 0;
    let nps = 0;
    let timeMs = 0;
    let relativeScore: number | null = null;
    let relativeMate: number | null = null;
    const pvMoves: string[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token === 'multipv' && i + 1 < tokens.length) {
        rank = parseInt(tokens[i + 1], 10);
      } else if (token === 'depth' && i + 1 < tokens.length) {
        depth = parseInt(tokens[i + 1], 10);
      } else if (token === 'nodes' && i + 1 < tokens.length) {
        nodes = parseInt(tokens[i + 1], 10);
      } else if (token === 'nps' && i + 1 < tokens.length) {
        nps = parseInt(tokens[i + 1], 10);
      } else if (token === 'time' && i + 1 < tokens.length) {
        timeMs = parseInt(tokens[i + 1], 10);
      } else if (token === 'score') {
        const type = tokens[i + 1];
        const val = parseInt(tokens[i + 2], 10);
        if (type === 'cp') {
          relativeScore = val;
        } else if (type === 'mate') {
          relativeMate = val;
        }
      } else if (token === 'pv') {
        for (let j = i + 1; j < tokens.length; j++) {
          pvMoves.push(tokens[j]);
        }
        break;
      }
    }

    if (pvMoves.length === 0) return null;

    // Normalize to White's perspective (+ White advantage, - Black advantage)
    const normalizedScore = relativeScore !== null
      ? (sideToMove === 'w' ? relativeScore : -relativeScore)
      : null;

    const normalizedMate = relativeMate !== null
      ? (sideToMove === 'w' ? relativeMate : -relativeMate)
      : null;

    const bestUci = pvMoves[0];
    const bestMoveData = this.formatMove(fen, bestUci);
    const pvSan = this.convertPvToSan(fen, pvMoves);

    return {
      rank,
      score: normalizedScore,
      mate: normalizedMate,
      relativeScore,
      relativeMate,
      bestMove: bestMoveData,
      pvUci: pvMoves,
      pvSan,
      depth,
      nodes,
      nps,
      timeMs,
    };
  }

  /**
   * Helper: Convert UCI move to formatted object with SAN notation.
   */
  private formatMove(fen: string, uci: string) {
    if (!uci || uci.length < 4) {
      return { uci: '', san: '', from: '', to: '' };
    }
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;

    try {
      const c = new Chess(fen);
      const res = c.move({ from, to, promotion });
      return {
        uci,
        san: res ? res.san : uci,
        from,
        to,
        promotion,
      };
    } catch {
      return { uci, san: uci, from, to, promotion };
    }
  }

  /**
   * Helper: Convert array of UCI moves in PV to SAN string array.
   */
  private convertPvToSan(initialFen: string, pvUci: string[]): string[] {
    const sanList: string[] = [];
    try {
      const tempGame = new Chess(initialFen);
      for (const m of pvUci) {
        const from = m.slice(0, 2);
        const to = m.slice(2, 4);
        const promotion = m.length > 4 ? m[4] : undefined;
        const res = tempGame.move({ from, to, promotion });
        if (res) {
          sanList.push(res.san);
        } else {
          sanList.push(m);
          break;
        }
      }
    } catch {
      return pvUci;
    }
    return sanList;
  }

  /**
   * Calculates winning probability (0-100%) from White perspective.
   */
  private calculateWinProbability(score: number | null, mate: number | null): number {
    if (mate !== null) {
      return mate > 0 ? 100 : 0;
    }
    if (score === null) return 50;
    // Sigmoid formula: 1 / (1 + 10^(-score / 400))
    const prob = 1 / (1 + Math.pow(10, -score / 400));
    return Math.round(prob * 1000) / 10;
  }

  /**
   * Normalizes score or mate to numerical centipawn value for delta comparisons.
   */
  private normalizeEvalToCp(score: number | null, mate: number | null): number {
    if (mate !== null) {
      return mate > 0 ? 30000 - mate * 100 : -30000 - mate * 100;
    }
    return score ?? 0;
  }

  /**
   * Graceful cleanup.
   */
  public destroy(): void {
    if (this.engineProcess) {
      try {
        this.engineProcess.stdin?.write('quit\n');
        this.engineProcess.kill('SIGTERM');
      } catch {
        // ignore
      }
      this.engineProcess = null;
    }
  }
}

export const stockfishService = new StockfishService();

process.on('SIGTERM', () => stockfishService.destroy());
process.on('SIGINT', () => stockfishService.destroy());
