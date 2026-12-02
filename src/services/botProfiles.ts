import shelbyAvatar from '../assets/images/bots/shelby.png';
import kieferAvatar from '../assets/images/bots/kiefer.png';
import beRealAvatar from '../assets/images/bots/be-real.png';
import fikaruAvatar from '../assets/images/bots/fikaru.png';
import strixMythAvatar from '../assets/images/bots/strix-myth.png';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BotProfile, TimeControlOption } from '../types/bot';

export const TIME_CONTROLS: TimeControlOption[] = [
  { id: '3m', label: '3 min Blitz', minutes: 3, increment: 0 },
  { id: '5m', label: '5 min Blitz', minutes: 5, increment: 0 },
  { id: '10m', label: '10 min Rapid', minutes: 10, increment: 0 },
  { id: 'unlimited', label: 'No Clock', minutes: 0, increment: 0 },
];

/**
 * Four distinct AI bot profiles crafted directly from the real PGN games provided by the user:
 * 1. Kiefer (1100 Elo) - Amaan00098's games
 * 2. Be Real (1300 Elo) - MD_KAliM's games
 * 3. Fikaru (1750 Elo) - Fikaru25's games
 * 4. Strix_Myth (1840 Elo) - Strix_Myth's games
 */
export const BOT_PROFILES: BotProfile[] = [
  {
    id: 'shelby',
    name: 'Shelby',
    rating: 650,
    title: 'Beginner',
    avatar: shelbyAvatar,
    tagline: "I'm just getting started!",
    styleDescription:
      'Friendly and enthusiastic beginner who loves developing pieces and learning the board. Often overlooks pins, misses tactical shots, makes unforced pawn moves, and plays honest, simple chess.',
    styleTags: ['Beginner', 'Friendly', 'Developing Moves'],
    repertoireSummary: {
      asWhite: ['1.e4 (Simple Open Game: 2.Nf3 or 2.Bc4)', '1.d4 (Casual Queen Pawn)'],
      asBlack: ['1...e5 (Open Classical)', '1...d5 (Direct Center Response)'],
    },
    personality: {
      aggression: 0.30,
      tacticalPreference: 0.20,
      positionalPatience: 0.20,
      blunderProbability: 0.35, // ~650 Elo realistic beginner errors
      pawnPushPreference: 0.30,
      queenTradePreference: 0.50,
    },
    engineConfig: {
      skillLevel: 1,
      depth: 3,
      moveTimeMs: 300,
      thinkingVarianceMs: [400, 1200],
    },
    openingBook: {
      // 1st move as White
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4', 'd2d4'],
      // 1.e4 e5
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6': ['g1f3', 'b1c3', 'f1c4'],
      // 1.d4 d5
      'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq d6': ['g1f3', 'b1c3', 'e2e3'],
      // Black vs 1.e4
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['e7e5', 'd7d5'],
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -': ['e7e5', 'd7d5'],
      // Black vs 1.d4
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['d7d5', 'g8f6'],
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -': ['d7d5', 'g8f6'],
    },
  },

  {
    id: 'kiefer',
    name: 'Kiefer',
    rating: 1100,
    title: 'Club Novice',
    avatar: kieferAvatar,
    tagline: 'Direct, impulsive attacker with tactical swings',
    styleDescription:
      'Plays fast, direct tactical chess with frequent knight maneuvers and early piece trades. Highly opportunistic against unprotected pieces, but prone to tactical oversight and unprovoked king checks under pressure.',
    styleTags: ['Direct Attacker', 'Tactical Swings', 'Early Trades'],
    repertoireSummary: {
      asWhite: ['1.e4 (Italian & Bishop Game 2.Bc4)', '1.d4 (Direct Queen Pawn attacks)'],
      asBlack: ["1...Nf6 & 1...d5 (Slav setups)", "Early ...Bb4 & ...Bf5 pins"],
    },
    personality: {
      aggression: 0.65,
      tacticalPreference: 0.55,
      positionalPatience: 0.25,
      blunderProbability: 0.16, // Occasional inaccuracies matching ~1100 Elo
      pawnPushPreference: 0.40,
      queenTradePreference: 0.45,
    },
    engineConfig: {
      skillLevel: 4,
      depth: 5,
      moveTimeMs: 400,
      thinkingVarianceMs: [500, 1400],
    },
    openingBook: {
      // Starting position as White: prefers 1.e4 or 1.d4
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4', 'd2d4'],
      // 1.e4 e5
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6': ['f1c4', 'g1f3'],
      // 1.e4 e5 2.Bc4
      'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq -': ['g1f3', 'd2d3', 'd1h5'],
      // 1.d4 d5
      'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq d6': ['g1f3', 'c1f4', 'e2e3'],
      // As Black vs 1.e4: responds 1...e5 or 1...c6
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['e7e5', 'c7c6', 'g8f6'],
      // As Black vs 1.d4: responds 1...Nf6 or 1...d5
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['g8f6', 'd7d5'],
      // 1.d4 Nf6 2.c4
      'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3': ['e7e6', 'c7c6'],
      // 1.e4 c6 (Caro-Kann setup)
      'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d2d4'],
      'rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq d3': ['d7d5'],
    },
  },
  {
    id: 'be_real',
    name: 'Be Real',
    rating: 1300,
    title: 'Pawn Stormer',
    avatar: beRealAvatar,
    tagline: 'Aggressive pawn pushes and relentless queen hunter',
    styleDescription:
      'Loves aggressive flank pawn marches (g4, h4, f4) to pry open enemy kings. Welcomes early queen trades when owning central space, and pushes passed pawns relentlessly into endgames.',
    styleTags: ['Flank Pawn Storms', 'Queen Hunter', 'Active King'],
    repertoireSummary: {
      asWhite: ['1.e4 (Open games, French 3.Nc3 c5 4.dxc5)', '1.d4 (Early Bg5/Bb5 pin setups)'],
      asBlack: ['1...c6 (Caro-Kann Defense)', '1...d5 (Solid central pawn structure)'],
    },
    personality: {
      aggression: 0.82,
      tacticalPreference: 0.65,
      positionalPatience: 0.35,
      blunderProbability: 0.08, // Rare major blunders, occasional tactical oversight
      pawnPushPreference: 0.85,
      queenTradePreference: 0.70,
    },
    engineConfig: {
      skillLevel: 8,
      depth: 8,
      moveTimeMs: 600,
      thinkingVarianceMs: [600, 1600],
    },
    openingBook: {
      // White 1st move
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4', 'd2d4'],
      // 1.e4 e6 (vs French Defense: 2.d4 d5 3.Nc3 c5 4.dxc5)
      'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d2d4'],
      'rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq d6': ['b1c3'],
      'r1bqkbnr/pp3ppp/2n1p3/3p4/3PP3/2N5/PPP2PPP/R1BQKBNR w KQkq -': ['e4d5', 'g1f3'],
      // Black vs 1.e4: Caro-Kann 1...c6!
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['c7c6', 'e7e5'],
      'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d2d4'],
      'rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq d3': ['d7d5'],
      'rnbqkbnr/pp2pppp/2p5/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq -': ['c6d5'],
      'rnbqkbnr/pp2pppp/8/3p4/8/2N5/PPPP1PPP/R1BQKBNR b KQkq -': ['c8f5', 'g8f6'],
      // Black vs 1.d4: 1...d5
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['d7d5', 'g8f6'],
      'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3': ['c7c6', 'e7e6'],
    },
  },
  {
    id: 'fikaru',
    name: 'Fikaru',
    rating: 1750,
    title: 'Tactical Firebrand',
    avatar: fikaruAvatar,
    tagline: 'Sharp sacrifices, Smith-Morra gambits & lethal king hunts',
    styleDescription:
      'A ferocious attacking player inspired by tactical brilliance. Ready to sacrifice pawns and pieces for open attacking files (Smith-Morra gambits, rook lifts Rf3-Rh3). Ruthless in king hunts and pin exploits.',
    styleTags: ['Gambit Master', 'Kingside Storm', 'Piece Sacrifices'],
    repertoireSummary: {
      asWhite: ['1.e4 (Smith-Morra Gambit vs Sicilian: 2.d4 cxd4 3.c3)', '1.e4 e5 (Sharp Italian Game 3.Bc4 & 4.c3/d4)'],
      asBlack: ['1...c5 (Sicilian Defense: sharp counter-punching)', '1...c6 (Aggressive Caro-Kann setups)'],
    },
    personality: {
      aggression: 0.94,
      tacticalPreference: 0.90,
      positionalPatience: 0.45,
      blunderProbability: 0.02,
      pawnPushPreference: 0.60,
      queenTradePreference: 0.20, // Keeps queens on the board for checkmate attacks!
    },
    engineConfig: {
      skillLevel: 15,
      depth: 13,
      moveTimeMs: 900,
      thinkingVarianceMs: [700, 2000],
    },
    openingBook: {
      // 1.e4 opening
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4'],
      // 1.e4 c5 (Sicilian) -> Smith-Morra Gambit: 2.d4!
      'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6': ['d2d4', 'g1f3'],
      // 1.e4 c5 2.d4 cxd4 -> 3.c3!
      'rnbqkbnr/pp1ppppp/8/8/3pP3/8/PPP2PPP/RNBQKBNR w KQkq -': ['c2c3', 'g1f3'],
      // 1.e4 c5 2.d4 cxd4 3.c3 dxc3 -> 4.Nxc3!
      'rnbqkbnr/pp1ppppp/8/8/4P3/2p5/PP2PPPP/RNBQKBNR w KQkq -': ['b1c3'],
      // 1.e4 e5 -> 2.Nf3 Nc6 3.Bc4
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6': ['g1f3'],
      'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -': ['f1c4', 'd2d4'],
      // As Black vs 1.e4: Sicilian Defense 1...c5!
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['c7c5', 'c7c6'],
      'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': ['d7d6', 'b8c6', 'e7e6'],
      // As Black vs 1.d4: King's Indian / Grünfeld ideas
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['g8f6', 'd7d5'],
      'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3': ['g7g6', 'e7e6'],
    },
  },
  {
    id: 'strix_myth',
    name: 'Strix_Myth',
    rating: 1840,
    title: 'Positional Maestro',
    avatar: strixMythAvatar,
    tagline: "Clinical Queen's Gambit technician with surgical endgame conversion",
    styleDescription:
      "A disciplined, high-level strategist specializing in Queen's Gambit structures, subtle outposts, and flawless pawn structures. When an advantage is gained, ruthlessly liquidates into winning rook and pawn endgames.",
    styleTags: ["Queen's Gambit", 'Positional Squeeze', 'Endgame Master'],
    repertoireSummary: {
      asWhite: ["1.d4 (Queen's Gambit 1.d4 d5 2.c4 with Nc3/Nf3)", "Catalan & Queen's Gambit Accepted traps"],
      asBlack: ["1...Nf6 & 2...g6 (King's Indian Defense)", '1...e6 & 2...d5 (Solid QGD)'],
    },
    personality: {
      aggression: 0.50,
      tacticalPreference: 0.70,
      positionalPatience: 0.95,
      blunderProbability: 0.005, // Exceptionally clean play
      pawnPushPreference: 0.35,
      queenTradePreference: 0.65, // Happy to trade into favorable endgames
    },
    engineConfig: {
      skillLevel: 18,
      depth: 16,
      moveTimeMs: 1100,
      thinkingVarianceMs: [800, 2200],
    },
    openingBook: {
      // White 1st move: 1.d4!
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['d2d4'],
      // 1.d4 d5 -> 2.c4! (Queen's Gambit)
      'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq d6': ['c2c4'],
      // 1.d4 d5 2.c4 dxc4 (QGA) -> 3.e4 or 3.Nf3
      'rnbqkbnr/ppp1pppp/8/8/2pP4/8/PP2PPPP/RNBQKBNR w KQkq -': ['e2e4', 'g1f3'],
      // 1.d4 d5 2.c4 e6 (QGD) -> 3.Nc3 Nf6 4.Nf3
      'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq -': ['b1c3', 'g1f3'],
      // 1.d4 Nf6 -> 2.c4 g6 3.Nc3
      'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -': ['c2c4', 'g1f3'],
      // As Black vs 1.d4: King's Indian Defense 1...Nf6 2.c4 g6!
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['g8f6', 'd7d5'],
      'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3': ['g7g6', 'e7e6'],
      'rnbqkb1r/pppppp1p/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq -': ['f8g7', 'd7d5'],
      // As Black vs 1.e4: Pirc or solid 1...e6
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['e7e6', 'd7d6', 'c7c5'],
      'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d2d4'],
      'rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq d6': ['b1c3', 'e4d5'],
    },
  },
];

