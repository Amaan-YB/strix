// src/services/__tests__/brilliantMoveDetector.test.ts
// Comprehensive test suite for Brilliant Move detector covering sacrifices,
// declined sacrifices, deflection, zwischenzug, mate scores, incomplete MultiPV,
// Black/White perspectives, caching, cancellation, and the 10.Ne5+ sequence.

import assert from 'assert';
import { Chess } from 'chess.js';
import { detectBrilliantMoves } from '../brilliantMoveDetector';
import { EngineService } from '../engineService';
import type {
  MoveAnalysis,
  EngineEvaluation,
  EnginePVLine,
  MoveClassification,
} from '../../types/engine';

// ---------------------------------------------------------------------------
// Mock engine service
// ---------------------------------------------------------------------------
let mockStore: Record<string, EngineEvaluation> = {};
let mockCallCount = 0;

(EngineService as any).analyzePosition = async (
  fen: string,
  depth: number = 15,
  multiPV: number = 1,
  signal?: AbortSignal,
) => {
  if (signal?.aborted) {
    const err = new Error('Aborted');
    err.name = 'AbortError';
    throw err;
  }
  mockCallCount++;
  const key = `${fen}|${depth}|${multiPV}`;
  const ev = mockStore[key];
  if (!ev) throw new Error(`Missing mock for ${key}`);
  return ev;
};

function makeLine(
  rank: number,
  uci: string,
  san: string,
  score: number | null,
  mate: number | null = null,
  depth: number = 15,
): EnginePVLine {
  return {
    rank,
    score,
    mate,
    relativeScore: null,
    relativeMate: null,
    bestMove: {
      uci,
      san,
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    },
    pvUci: uci ? [uci] : [],
    pvSan: san ? [san] : [],
    depth,
    nodes: 0,
    nps: 0,
    timeMs: 0,
  };
}

function mockEval(
  score: number | null,
  mate: number | null,
  lines: EnginePVLine[] = [],
  bestMoveUci: string = '',
): EngineEvaluation {
  return {
    fen: '',
    depth: 15,
    nodes: 0,
    timeMs: 0,
    score,
    mate,
    winProbability: 0,
    bestMove: {
      uci: bestMoveUci,
      san: '',
      from: bestMoveUci ? bestMoveUci.slice(0, 2) : '',
      to: bestMoveUci ? bestMoveUci.slice(2, 4) : '',
    },
    pv: [],
    pvUci: [],
    lines,
  };
}

/** Apply a UCI move to a FEN and return the new board, SAN and resulting FEN. */
function applyMove(startFen: string, uci: string) {
  const board = new Chess(startFen);
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  const moveObj: any = { from, to };
  if (promotion) moveObj.promotion = promotion;
  const result = board.move(moveObj);
  if (!result) throw new Error(`Illegal move ${uci} on ${startFen}`);
  return { board, san: result.san, fenAfter: board.fen(), turn: result.color as 'w' | 'b' };
}

function buildMoveAnalysis(
  moveIndex: number,
  startFen: string,
  uci: string,
  classification: MoveClassification = 'Best',
  evalBefore: { score: number | null; mate: number | null } = { score: 20, mate: null },
  evalAfter: { score: number | null; mate: number | null } = { score: 0, mate: null },
): MoveAnalysis {
  const { fenAfter, san, turn } = applyMove(startFen, uci);
  return {
    moveIndex,
    moveNumber: Math.floor(moveIndex / 2) + 1,
    turn,
    san,
    uci,
    fenBefore: startFen,
    fenAfter,
    evalBefore,
    evalAfter,
    centipawnLoss: 0,
    classification,
    bestMove: { uci, san },
  };
}

/** Helper to set up mock for opponent capture and return the resulting capture FEN. */
function setupCaptureMock(
  preFen: string,
  playerUci: string,
  opponentCaptureUci: string,
  captureScore: number | null,
  captureMate: number | null = null,
) {
  const { board: afterBoard, fenAfter: fenAfterPlayer } = applyMove(preFen, playerUci);

  const legal = afterBoard.moves({ verbose: true }) as any[];
  const captureMove = legal.find(
    (m) => m.from + m.to + (m.promotion || '') === opponentCaptureUci && m.captured,
  );
  if (!captureMove) {
    throw new Error(`Opponent capture ${opponentCaptureUci} not legal on ${fenAfterPlayer}`);
  }

  const moveObj: any = { from: captureMove.from, to: captureMove.to };
  if (captureMove.promotion) moveObj.promotion = captureMove.promotion;
  afterBoard.move(moveObj);
  const captureFen = afterBoard.fen();

  const oppLines: EnginePVLine[] = [
    makeLine(1, opponentCaptureUci, captureMove.san, null, null),
  ];
  mockStore[`${fenAfterPlayer}|15|2`] = mockEval(null, null, oppLines);
  mockStore[`${captureFen}|15|1`] = mockEval(captureScore, captureMate);
  return { fenAfterPlayer, captureFen };
}

// ---------------------------------------------------------------------------
// Test execution (self-invoking async)
// ---------------------------------------------------------------------------
(async () => {
  // -----------------------------------------------------------------
  // 1. Sound piece sacrifice classified as brilliant (White)
  // -----------------------------------------------------------------
  mockStore = {};
  mockCallCount = 0;
  const startFenW = 'rnbqkbnr/ppppppp1/7p/8/4N3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1';
  const moveUciW = 'e4g5'; // Ng5 (attacked by h6 pawn)
  const preLinesW: EnginePVLine[] = [
    makeLine(1, moveUciW, 'Ng5', 400),
    makeLine(2, 'd2d4', 'd4', 80),
  ];
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW);
  const opponentCaptureUci = 'h6g5'; // hxg5
  setupCaptureMock(startFenW, moveUciW, opponentCaptureUci, 300);
  const move1 = buildMoveAnalysis(0, startFenW, moveUciW);
  const res1 = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(res1, [0], 'Sound rank-1 piece sacrifice should be brilliant');

  // -----------------------------------------------------------------
  // 2. Rank-2 move rejected (White)
  // -----------------------------------------------------------------
  mockStore = {};
  const preLinesW2: EnginePVLine[] = [
    makeLine(1, 'd2d4', 'd4', 500),
    makeLine(2, moveUciW, 'Ng5', 200),
  ];
  setupCaptureMock(startFenW, moveUciW, opponentCaptureUci, 300);
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW2);
  const move2 = buildMoveAnalysis(1, startFenW, moveUciW);
  const res2 = await detectBrilliantMoves([move2]);
  assert.deepStrictEqual(res2, [], 'Rank-2 move must be rejected');

  // -----------------------------------------------------------------
  // 3. Normal best move rejected (rank-1 with big gap, no sacrifice)
  // -----------------------------------------------------------------
  mockStore = {};
  const normalFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const normalUci = 'e2e4';
  mockStore[`${normalFen}|15|2`] = mockEval(30, null, [
    makeLine(1, normalUci, 'e4', 450),
    makeLine(2, 'a2a3', 'a3', 50),
  ]);
  const normalMove = buildMoveAnalysis(0, normalFen, normalUci);
  const resNormal = await detectBrilliantMoves([normalMove]);
  assert.deepStrictEqual(resNormal, [], 'Normal non-sacrificial best move must be rejected');

  // -----------------------------------------------------------------
  // 4. Equal trade / favorable SEE capture rejected (not a sacrifice)
  // -----------------------------------------------------------------
  // White has Knight on c3 and Queen on d1 attacking d5 pawn; Black Knight on f6 defends d5.
  // 1. Nxd5 Nxd5 2. Qxd5 simply wins a pawn (SEE = +100 >= 0).
  mockStore = {};
  const seeFen = 'r1bqkb1r/pppp1ppp/5n2/3p4/8/2N5/PPP1PPPP/R1BQKBNR w KQkq - 0 1';
  const seeMoveUci = 'c3d5'; // Nxd5
  mockStore[`${seeFen}|15|2`] = mockEval(20, null, [
    makeLine(1, seeMoveUci, 'Nxd5', 320),
    makeLine(2, 'e2e4', 'e4', 10),
  ]);
  const seeMove = buildMoveAnalysis(0, seeFen, seeMoveUci);
  const resSee = await detectBrilliantMoves([seeMove]);
  assert.deepStrictEqual(
    resSee,
    [],
    'Routine capture winning material via immediate recapture (SEE >= 0) is not a sacrifice',
  );

  // -----------------------------------------------------------------
  // 5. Unsound sacrifice rejected
  // -----------------------------------------------------------------
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW);
  setupCaptureMock(startFenW, moveUciW, opponentCaptureUci, -200);
  const resUnsound = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(resUnsound, [], 'Unsound sacrifice should be rejected');

  // -----------------------------------------------------------------
  // 6. Sacrifice that the opponent should decline (Deflection sacrifice)
  // -----------------------------------------------------------------
  // White plays Bc4! offering Bishop on c4 to Black's Queen on d5 (Qxc4 walks into Ne5+ fork).
  // Black's engine best response declines (Qe6+), yet both declining and accepting leave White winning.
  mockStore = {};
  const deflFen = 'r1b2b1r/pppp1kp1/4p2p/3q4/8/5N2/PPPP1PPP/R1BQKB1R w KQ - 0 9';
  const deflUci = 'f1c4'; // Bc4
  const { fenAfter: fenAfterDefl } = applyMove(deflFen, deflUci);
  mockStore[`${deflFen}|15|2`] = mockEval(100, null, [
    makeLine(1, deflUci, 'Bc4', 420),
    makeLine(2, 'b2b3', 'b3', 110),
  ]);
  // Black declines with Qe4/Qf5 as best move, Qxc4 is rank 2 and worse for Black
  mockStore[`${fenAfterDefl}|15|2`] = mockEval(410, null, [
    makeLine(1, 'd5f5', 'Qf5', 410),
    makeLine(2, 'd5c4', 'Qxc4', 650),
  ]);
  const { fenAfter: fenAfterDeflCap } = applyMove(fenAfterDefl, 'd5c4');
  mockStore[`${fenAfterDeflCap}|15|1`] = mockEval(650, null);
  const deflMove = buildMoveAnalysis(16, deflFen, deflUci);
  const resDeclined = await detectBrilliantMoves([deflMove]);
  assert.deepStrictEqual(
    resDeclined,
    [16],
    'Sound deflection sacrifice that opponent must decline should be brilliant',
  );

  // If accepting the declined sacrifice would actually refute it, reject!
  mockStore[`${fenAfterDeflCap}|15|1`] = mockEval(-250, null);
  const resDeclinedRefuted = await detectBrilliantMoves([deflMove]);
  assert.deepStrictEqual(
    resDeclinedRefuted,
    [],
    'Declined sacrifice where accepting actually wins for opponent must be rejected',
  );

  // -----------------------------------------------------------------
  // 7. Zwischenzug / ignored-threat sacrifice (leaving another piece en prise)
  // -----------------------------------------------------------------
  // White's Bishop on c4 is attacked by b5; instead of retreating, White plays Nd5!
  // leaving Bc4 hanging to bxc4 while seizing a decisive attack.
  mockStore = {};
  const zwFen = 'r1bqk2r/p1pp1ppp/2n2n2/1p2p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 6';
  const zwUci = 'c3d5'; // Nd5! leaving Bc4 hanging to bxc4
  const { fenAfter: fenAfterZw } = applyMove(zwFen, zwUci);
  mockStore[`${zwFen}|15|2`] = mockEval(40, null, [
    makeLine(1, zwUci, 'Nd5', 340),
    makeLine(2, 'c4b3', 'Bb3', 40),
  ]);
  setupCaptureMock(zwFen, zwUci, 'b5c4', 310);
  const zwMove = buildMoveAnalysis(10, zwFen, zwUci);
  const resZw = await detectBrilliantMoves([zwMove]);
  assert.deepStrictEqual(
    resZw,
    [10],
    'Zwischenzug leaving a piece en prise for a decisive sound attack should be brilliant',
  );
  // Sanity check that fenAfterZw was indeed used
  assert.ok(fenAfterZw.length > 0);

  // -----------------------------------------------------------------
  // 8. Forcing tactical moves: non-sacrificial check rejected vs sacrificial check accepted
  // -----------------------------------------------------------------
  // 8a. Non-sacrificial check Qh5+ rejected
  mockStore = {};
  const startCheck = '4k3/8/8/8/8/8/8/3QK3 w - - 0 1';
  const checkUci = 'd1h5'; // Qh5+
  mockStore[`${startCheck}|15|2`] = mockEval(10, null, [
    makeLine(1, checkUci, 'Qh5+', 500),
    makeLine(2, 'e1e2', 'Ke2', 90),
  ]);
  const moveCheck = buildMoveAnalysis(3, startCheck, checkUci);
  const resNonSacCheck = await detectBrilliantMoves([moveCheck]);
  assert.deepStrictEqual(
    resNonSacCheck,
    [],
    'A non-sacrificial forcing check must not be flagged as brilliant',
  );

  // 8b. Sacrificial forcing check Bxh7+ accepted (Greek Gift)
  mockStore = {};
  const ggFen = 'r1bq1rk1/pppn1ppp/4pn2/3p4/1b1P4/2NBPN2/PPPB1PPP/R2QK2R w KQ - 0 8';
  const ggUci = 'd3h7'; // Bxh7+
  mockStore[`${ggFen}|15|2`] = mockEval(50, null, [
    makeLine(1, ggUci, 'Bxh7+', 290),
    makeLine(2, 'e1g1', 'O-O', 50),
  ]);
  setupCaptureMock(ggFen, ggUci, 'g8h7', 270);
  const ggMove = buildMoveAnalysis(14, ggFen, ggUci);
  const resSacCheck = await detectBrilliantMoves([ggMove]);
  assert.deepStrictEqual(
    resSacCheck,
    [14],
    'Forcing sacrificial check (Greek Gift Bxh7+) should be brilliant',
  );

  // -----------------------------------------------------------------
  // 9. Black and White sacrifices (including Black mate conversion)
  // -----------------------------------------------------------------
  mockStore = {};
  const startFenB = 'rnbqkbnr/pppnpppp/8/4P3/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const moveUciB = 'd7f6'; // Black knight sacrifice
  const preLinesB: EnginePVLine[] = [
    makeLine(1, moveUciB, 'Nf6', -400),
    makeLine(2, 'd7c5', 'Nc5', -50),
  ];
  mockStore[`${startFenB}|15|2`] = mockEval(-20, null, preLinesB);
  setupCaptureMock(startFenB, moveUciB, 'e5f6', -150);
  const moveBlack = buildMoveAnalysis(5, startFenB, moveUciB);
  const resBlack = await detectBrilliantMoves([moveBlack]);
  assert.deepStrictEqual(resBlack, [5], 'Black sound sacrifice should be handled correctly');

  // Black sacrifice leading to Black mate in 2 (mate: -2 White-centric)
  mockStore = {};
  mockStore[`${startFenB}|15|2`] = mockEval(-20, null, [
    makeLine(1, moveUciB, 'Nf6', null, -3),
    makeLine(2, 'd7c5', 'Nc5', -50, null),
  ]);
  setupCaptureMock(startFenB, moveUciB, 'e5f6', null, -2);
  const resBlackMate = await detectBrilliantMoves([moveBlack]);
  assert.deepStrictEqual(resBlackMate, [5], 'Black mating sacrifice should be detected');

  // -----------------------------------------------------------------
  // 10. Mate-score positions (White winning mate vs losing mate vs already-mating alt)
  // -----------------------------------------------------------------
  // 10a. Sacrifice leading to White Mate in 1 after opponent captures -> brilliant
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, [
    makeLine(1, moveUciW, 'Ng5', null, 2),
    makeLine(2, 'd2d4', 'd4', 80, null),
  ]);
  setupCaptureMock(startFenW, moveUciW, opponentCaptureUci, null, 1);
  const resMateWin = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(resMateWin, [0], 'Sacrifice leading to forced mate should be brilliant');

  // 10b. Sacrifice where opponent's capture gives opponent Mate in 1 (mate: -1) -> rejected
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW);
  setupCaptureMock(startFenW, moveUciW, opponentCaptureUci, null, -1);
  const resMateLose = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(resMateLose, [], 'Sacrifice allowing opponent mate must be rejected');

  // 10c. Position where alternative already has short forced mate (mate: 2) -> rejected
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(null, 2, [
    makeLine(1, moveUciW, 'Ng5', null, 2),
    makeLine(2, 'd2d4', 'd4', null, 2),
  ]);
  setupCaptureMock(startFenW, moveUciW, opponentCaptureUci, null, 1);
  const resAltMate = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(
    resAltMate,
    [],
    'Move when non-sacrificial alternative already has short forced mate should be rejected',
  );

  // -----------------------------------------------------------------
  // 11. Missing or incomplete MultiPV data & null evaluations
  // -----------------------------------------------------------------
  // 11a. Null score & null mate in captureEval
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW);
  setupCaptureMock(startFenW, moveUciW, opponentCaptureUci, null, null);
  assert.deepStrictEqual(await detectBrilliantMoves([move1]), [], 'Null capture eval rejected');

  // 11b. Incomplete MultiPV (only 1 line returned)
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, [makeLine(1, moveUciW, 'Ng5', 400)]);
  assert.deepStrictEqual(
    await detectBrilliantMoves([move1]),
    [],
    'Incomplete MultiPV with only 1 line must be rejected',
  );

  // 11c. Empty preEval lines
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, []);
  assert.deepStrictEqual(
    await detectBrilliantMoves([move1]),
    [],
    'Empty MultiPV lines must be rejected',
  );

  // 11d. Missing opponent response lines
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW);
  const { fenAfter: fenAfterW } = applyMove(startFenW, moveUciW);
  mockStore[`${fenAfterW}|15|2`] = mockEval(null, null, []);
  assert.deepStrictEqual(
    await detectBrilliantMoves([move1]),
    [],
    'Missing opponent PV lines must be rejected safely',
  );

  // 11e. Inconsistent top-level bestMove vs rank-1 line
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW, 'd2d4');
  assert.deepStrictEqual(
    await detectBrilliantMoves([move1]),
    [],
    'Inconsistent bestMove vs MultiPV rank-1 must be rejected',
  );

  // -----------------------------------------------------------------
  // 12. Book and Forced moves rejected without extra engine calls
  // -----------------------------------------------------------------
  mockStore = {};
  mockCallCount = 0;
  const bookMove = buildMoveAnalysis(0, startFenW, moveUciW, 'Book');
  const forcedMove = buildMoveAnalysis(1, startFenW, moveUciW, 'Forced');
  assert.deepStrictEqual(await detectBrilliantMoves([bookMove, forcedMove]), []);
  assert.strictEqual(mockCallCount, 0, 'Book and Forced moves should be skipped before engine calls');

  // -----------------------------------------------------------------
  // 13. Cache reuse within a single detector invocation & multi-move filtering
  // -----------------------------------------------------------------
  mockStore = {};
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW);
  setupCaptureMock(startFenW, moveUciW, opponentCaptureUci, 300);
  mockCallCount = 0;
  assert.deepStrictEqual(await detectBrilliantMoves([move1]), [0]);
  assert.strictEqual(mockCallCount, 3, 'Cache must prevent duplicate engine calls');

  const anotherMove = buildMoveAnalysis(4, startFenW, 'a2a3');
  const missingMove = buildMoveAnalysis(2, startFenW, 'a2a4');
  const resMulti = await detectBrilliantMoves([move1, anotherMove, missingMove]);
  assert.deepStrictEqual(resMulti, [0], 'Only the qualifying move should be returned');

  // -----------------------------------------------------------------
  // 14. Cancellation via AbortSignal
  // -----------------------------------------------------------------
  const controller = new AbortController();
  controller.abort();
  mockCallCount = 0;
  await assert.rejects(
    detectBrilliantMoves([move1], 15, 150, 120, { signal: controller.signal }),
    (err: any) => err?.name === 'AbortError',
    'Aborted detection should throw AbortError without calling engine',
  );
  assert.strictEqual(mockCallCount, 0, 'Aborted call must not invoke engine');

  // -----------------------------------------------------------------
  // 15. Supplied 10.Ne5+ game sequence (and earlier 6.Nxf7)
  // -----------------------------------------------------------------
  // Legal game matching the supplied sequence:
  // 5. Ng5 h6 6. Nxf7 Kxf7 ... 8. d5 Qxd5 9. Bc4 Qxc4 10. Ne5+ Kg8 11. Nxc4
  mockStore = {};
  const game = new Chess();
  game.loadPgn(
    '1. e4 e6 2. d4 Qf6 3. Nf3 Bc5 4. Nbd2 Ne7 5. Ng5 h6 6. Nxf7 Kxf7 7. Nf3 Qf5 8. d5 Qxd5 9. Bc4 Qxc4 10. Ne5+ Kg8 11. Nxc4',
  );
  const hist = game.history({ verbose: true });
  const replay = new Chess();
  const analyzedMoves: MoveAnalysis[] = [];

  for (let i = 0; i < hist.length; i++) {
    const m = hist[i];
    const fenBefore = replay.fen();
    const uci = `${m.from}${m.to}${m.promotion || ''}`;
    replay.move(m);
    const fenAfter = replay.fen();
    analyzedMoves.push({
      moveIndex: i,
      moveNumber: Math.floor(i / 2) + 1,
      turn: m.color as 'w' | 'b',
      san: m.san,
      uci,
      fenBefore,
      fenAfter,
      evalBefore: { score: 0, mate: null },
      evalAfter: { score: 0, mate: null },
      centipawnLoss: 0,
      classification: 'Best',
      bestMove: { uci, san: m.san },
    });

    // Populate realistic Stockfish MultiPV mocks for every ply
    if (i === 10) {
      // 6. Nxf7 (rank 3 speculative knight sacrifice, loses to d2f3 / g5f3)
      mockStore[`${fenBefore}|15|2`] = mockEval(42, null, [
        makeLine(1, 'd2f3', 'Nf3', 42),
        makeLine(2, 'g5f3', 'Ngf3', 21),
      ]);
    } else if (i === 18) {
      // 10. Ne5+ (rank 1 Royal Fork: +610 vs -710, Black is in check with no capture on e5)
      mockStore[`${fenBefore}|15|2`] = mockEval(610, null, [
        makeLine(1, 'f3e5', 'Ne5+', 610),
        makeLine(2, 'f3d2', 'Nd2', -710),
      ], 'f3e5');
      mockStore[`${fenAfter}|15|2`] = mockEval(616, null, [
        makeLine(1, 'f7e8', 'Ke8', 616),
        makeLine(2, 'f7g8', 'Kg8', 645),
      ]);
    } else {
      // Other moves in the game: standard best/normal moves with small gap or non-rank-1
      const otherLegal = new Chess(fenBefore).moves({ verbose: true }) as any[];
      const alt = otherLegal.find((lm) => lm.from + lm.to + (lm.promotion || '') !== uci);
      const altUci = alt ? alt.from + alt.to + (alt.promotion || '') : 'a2a3';
      const altSan = alt ? alt.san : 'a3';
      mockStore[`${fenBefore}|15|2`] = mockEval(30, null, [
        makeLine(1, uci, m.san, 40),
        makeLine(2, altUci, altSan, 20),
      ]);
    }
  }

  const resSupplied = await detectBrilliantMoves(analyzedMoves);
  assert.deepStrictEqual(
    resSupplied,
    [],
    '10.Ne5+ (non-sacrificial Royal Fork) and 6.Nxf7 (speculative/rank-3 sac) must not be falsely flagged as !!',
  );

  console.log('All brilliantMoveDetector tests passed');
})();
