/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Chess, Move } from 'chess.js';
import { BotProfile } from '../types/bot';
import { EngineService } from './engineService';
import { EngineEvaluation } from '../types/engine';

export interface BotMoveResult {
  uci: string;
  san: string;
  from: string;
  to: string;
  promotion?: string;
  source: 'opening_book' | 'personality_engine' | 'stockfish';
  botComment?: string;
}

export class BotService {
  /**
   * Generates a normalized FEN key for opening book lookup (first 4 fields: pieces turn castling enpassant).
   */
  private static getNormalizedFen(game: Chess): string {
    const tokens = game.fen().split(' ');
    return tokens.slice(0, 4).join(' ');
  }

  /**
   * Determine bot's move using a 3-layer architecture:
   * 1. Repertoire / Opening Book check from real player PGNs.
   * 2. Personality-driven move selection: MultiPV candidates filtered for aggression, pawn storms, and queen trades.
   * 3. Skill-clamped Stockfish fallback with human-like latency.
   */
  public static async calculateBotMove(
    game: Chess,
    bot: BotProfile,
    signal?: AbortSignal
  ): Promise<BotMoveResult> {
    const fen = game.fen();
    const normalizedFen = this.getNormalizedFen(game);
    const legalMoves = game.moves({ verbose: true });

    if (legalMoves.length === 0) {
      throw new Error('No legal moves available in position.');
    }

    // 1. Layer 1: Opening Book Lookup
    let bookCandidates = bot.openingBook[normalizedFen];
    if (!bookCandidates) {
      const tokens = normalizedFen.split(' ');
      if (tokens.length >= 4) {
        const altTokens = [...tokens];
        altTokens[3] = altTokens[3] === '-' ? '' : '-';
        if (altTokens[3] === '-') {
          bookCandidates = bot.openingBook[altTokens.join(' ')];
        }
      }
    }
    if (bookCandidates && bookCandidates.length > 0) {
      // Pick a random book move from the bot's repertoire
      const chosenUci = bookCandidates[Math.floor(Math.random() * bookCandidates.length)];
      const matchingMove = legalMoves.find(
        (m) =>
          `${m.from}${m.to}${m.promotion || ''}`.toLowerCase() === chosenUci.toLowerCase() ||
          m.san.toLowerCase() === chosenUci.toLowerCase()
      );

      if (matchingMove) {
        // Simulated human delay for book moves
        await this.delay(600 + Math.random() * 500);
        return {
          uci: `${matchingMove.from}${matchingMove.to}${matchingMove.promotion || ''}`,
          san: matchingMove.san,
          from: matchingMove.from,
          to: matchingMove.to,
          promotion: matchingMove.promotion,
          source: 'opening_book',
          botComment: this.getOpeningComment(bot, matchingMove.san),
        };
      }
    }

    // 2. Layer 2: Personality-weighted Engine Selection
    // If the bot has higher tactical preference or blunder probability, we analyze MultiPV
    try {
      // For tactical / intermediate bots, request MultiPV 3-4 to evaluate personality candidates
      const multiPV = bot.rating <= 1300 ? 3 : 2;
      const evalResult: EngineEvaluation = await EngineService.analyzePosition(
        fen,
        bot.engineConfig.depth,
        multiPV,
        signal
      );

      if (evalResult && evalResult.lines && evalResult.lines.length > 0) {
        const selectedMove = this.selectPersonalityMove(game, bot, evalResult.lines, legalMoves);
        if (selectedMove) {
          // Human-like thinking delay
          const [minWait, maxWait] = bot.engineConfig.thinkingVarianceMs;
          const waitTime = minWait + Math.random() * (maxWait - minWait);
          await this.delay(waitTime);

          return {
            uci: selectedMove.uci,
            san: selectedMove.san,
            from: selectedMove.from,
            to: selectedMove.to,
            promotion: selectedMove.promotion,
            source: 'personality_engine',
            botComment: this.getInGameComment(bot, selectedMove, game),
          };
        }
      }
    } catch (err: any) {
      if (err.name === 'AbortError') throw err;
      console.warn('[BotService] MultiPV analysis fallback to single best move:', err.message);
    }

    // 3. Layer 3: Direct Best-Move Engine Fallback
    try {
      const bestMoveRes = await EngineService.getBestMove(
        fen,
        bot.engineConfig.skillLevel,
        bot.engineConfig.moveTimeMs,
        bot.engineConfig.depth,
        signal
      );

      // Human-like thinking delay
      const [minWait, maxWait] = bot.engineConfig.thinkingVarianceMs;
      const waitTime = minWait + Math.random() * (maxWait - minWait);
      await this.delay(waitTime);

      return {
        uci: bestMoveRes.bestMove.uci,
        san: bestMoveRes.bestMove.san,
        from: bestMoveRes.bestMove.from,
        to: bestMoveRes.bestMove.to,
        promotion: bestMoveRes.bestMove.promotion,
        source: 'stockfish',
        botComment: this.getInGameComment(bot, bestMoveRes.bestMove, game),
      };
    } catch (engineErr: any) {
      if (engineErr.name === 'AbortError') throw engineErr;
      console.warn('[BotService] Engine unreachable, playing best legal candidate:', engineErr.message);
      const fallbackLegal = legalMoves[Math.floor(Math.random() * legalMoves.length)];
      return {
        uci: `${fallbackLegal.from}${fallbackLegal.to}${fallbackLegal.promotion || ''}`,
        san: fallbackLegal.san,
        from: fallbackLegal.from,
        to: fallbackLegal.to,
        promotion: fallbackLegal.promotion,
        source: 'stockfish',
        botComment: this.getInGameComment(bot, fallbackLegal, game),
      };
    }
  }

  /**
   * Filters and scores candidate engine moves according to the bot's distinct personality:
   * - Kiefer (1100): Random tactical inaccuracy or check-hunting.
   * - Be Real (1300): Heavy bonus for pawn moves (g4, h4, f4) and queen trades.
   * - Fikaru (1750): Bonus for attacks near king, checks, captures, sharp sacrifices.
   * - Strix_Myth (1840): Strictly picks top evaluated positional moves with minimal error.
   */
  private static selectPersonalityMove(
    game: Chess,
    bot: BotProfile,
    lines: any[],
    legalMoves: Move[]
  ): { uci: string; san: string; from: string; to: string; promotion?: string } | null {
    // 1. Roll for blunder/inaccuracy based on blunder probability
    if (Math.random() < bot.personality.blunderProbability && lines.length > 1) {
      // Pick a slightly sub-optimal candidate line
      const subOptimal = lines[Math.min(lines.length - 1, 1)];
      if (subOptimal && subOptimal.bestMove) {
        return subOptimal.bestMove;
      }
    }

    // 2. Score candidate lines by personality tendencies
    let bestCandidate = lines[0]?.bestMove || null;
    let highestPersonalityScore = -99999;

    for (const line of lines) {
      if (!line.bestMove) continue;

      const moveDetails = legalMoves.find(
        (m) => `${m.from}${m.to}${m.promotion || ''}`.toLowerCase() === line.bestMove.uci.toLowerCase()
      );
      if (!moveDetails) continue;

      // Base score from engine centipawns
      const centipawnEval = line.score ?? 0;
      let personalityScore = centipawnEval;

      // Personality adjustments:
      // Pawn push bonus (Be Real loves pushing pawns forward)
      if (moveDetails.piece === 'p') {
        personalityScore += bot.personality.pawnPushPreference * 40;
      }

      // Queen trade adjustment
      if (moveDetails.captured === 'q') {
        if (bot.personality.queenTradePreference > 0.5) {
          personalityScore += 30; // Be Real & Strix_Myth welcome queen trades
        } else {
          personalityScore -= 60; // Fikaru avoids trading queens early
        }
      }

      // Check / Attack bonus (Fikaru & Kiefer love checks)
      if (moveDetails.san.includes('+')) {
        personalityScore += (bot.personality.tacticalPreference + bot.personality.aggression) * 50;
      }

      // Capture bonus for aggressive bots
      if (moveDetails.captured) {
        personalityScore += bot.personality.aggression * 25;
      }

      if (personalityScore > highestPersonalityScore) {
        highestPersonalityScore = personalityScore;
        bestCandidate = line.bestMove;
      }
    }

    return bestCandidate;
  }

  private static getOpeningComment(bot: BotProfile, san: string): string {
    switch (bot.id) {
      case 'shelby':
        return `I'll play ${san}! Let's have a fun game together!`;
      case 'kiefer':
        return `My trusted move ${san}. Let's see how you handle this!`;
      case 'be_real':
        return `Pushing with ${san}! Controlling the center early.`;
      case 'fikaru':
        return `${san}! Time to light some fireworks on the board.`;
      case 'strix_myth':
        return `Playing ${san} — solid development according to my preparation.`;
      default:
        return `${san}`;
    }
  }

  private static getInGameComment(
    bot: BotProfile,
    move: { san: string },
    game: Chess
  ): string {
    if (move.san.includes('#')) {
      return `Checkmate! Good game!`;
    }
    if (move.san.includes('+')) {
      switch (bot.id) {
        case 'shelby':
          return `Check! Oh wow, did I really do that?`;
        case 'fikaru':
          return `Check! Feel the pressure!`;
        case 'be_real':
          return `Check! Your king has nowhere safe to hide.`;
        case 'kiefer':
          return `Check! Watch out!`;
        case 'strix_myth':
          return `Check. Precision is key.`;
      }
    }
    if (move.san.includes('x')) {
      if (bot.id === 'shelby') return `I captured a piece! Hope that was a good idea!`;
      if (bot.id === 'fikaru') return `Taking your piece. Let's see your response!`;
      if (bot.id === 'be_real') return `A tactical capture. Step by step.`;
      if (bot.id === 'strix_myth') return `Simplifying the position favorably.`;
    }
    return '';
  }

  private static delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

