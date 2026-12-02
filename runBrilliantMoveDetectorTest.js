// JavaScript runner for Brilliant Move detector tests (converted from TS)

import { Chess } from 'chess.js';
import assert from 'assert';

// Detector implementation (copy from brilliantMoveDetector.ts, adapted to JS)
const EngineService = {
  // placeholder, will be mocked in tests
  async analyzePosition(fen, depth, multiPV) {
    throw new Error('EngineService.analyzePosition not mocked');
  },
};

/** Cache key: `${fen}|${depth}|${multiPV}` */
function cacheKey(fen, depth, multiPV) {
  return `${fen}|${depth}|${multiPV}`;
}

function toPlayerScore(score, turn) {
  if (score === null || score === undefined) return null;
  return turn === 'w' ? score : -score;
}

async function getEval(fen, depth, multiPV, cache) {
  const key = cacheKey(fen, depth, multiPV);
  if (cache.has(key)) return cache.get(key);
  const ev = await EngineService.analyzePosition(fen, depth, multiPV);
  cache.set(key, ev);
  return ev;
}

async function detectBrilliantMoves(moves, depth = 15, satThreshold = 150, diffThreshold = 300) {
  const localCache = new Map();
  const brilliantIndices = [];
  for (const move of moves) {
    const { moveIndex, turn, fenBefore, fenAfter, uci } = move;
    const preEval = await getEval(fenBefore, depth, 2, localCache);
    if (preEval.mate !== null || preEval.score === null) continue;
    const opponentEval = await getEval(fenAfter, depth, 2, localCache);
    const topLine = opponentEval.lines.find(l => l.rank === 1);
    if (!topLine) continue;
    const captureUci = topLine.bestMove.uci;
    const toSq = uci.slice(2, 4);
    const boardAfter = new Chess(fenAfter);
    const legal = boardAfter.moves({ verbose: true });
    const captureMove = legal.find(m => m.from + m.to + (m.promotion || '') === captureUci && m.captured && m.to === toSq);
    if (!captureMove) continue;
    const moveObj = { from: captureMove.from, to: captureMove.to };
    if (captureMove.promotion) moveObj.promotion = captureMove.promotion;
    boardAfter.move(moveObj);
    const captureFen = boardAfter.fen();
    const captureEval = await getEval(captureFen, depth, 1, localCache);
    if (captureEval.mate !== null || captureEval.score === null) continue;
    const captureScore = toPlayerScore(captureEval.score, turn);
    if (captureScore === null) continue;
    const playerLine = preEval.lines.find(l => l.bestMove.uci === uci);
    if (!playerLine) continue;
    if (playerLine.rank !== 1) continue;
    if (playerLine.score === null) continue;
    const playerScore = toPlayerScore(playerLine.score, turn);
    if (playerScore === null) continue;
    const altLine = preEval.lines
      .filter(l => l.bestMove.uci !== uci && l.score !== null)
      .sort((a, b) => a.rank - b.rank)[0];
    if (!altLine) continue;
    const bestAltScore = toPlayerScore(altLine.score, turn);
    if (bestAltScore === null) continue;
    if (captureScore < bestAltScore - satThreshold) continue;
    const diff = playerScore - bestAltScore;
    if (diff < diffThreshold) continue;
    brilliantIndices.push(moveIndex);
  }
  return brilliantIndices;
}

// Mock store for engine evaluations
const mockStore = {};
let mockCallCount = 0;
EngineService.analyzePosition = async (fen, depth = 15, multiPV = 1) => {
  mockCallCount++;
  const key = `${fen}|${depth}|${multiPV}`;
  const ev = mockStore[key];
  if (!ev) throw new Error(`Missing mock for ${key}`);
  return ev;
};

function mockEval(score, mate, lines = []) {
  return { fen: '', depth: 15, nodes: 0, timeMs: 0, score, mate, winProbability: 0, bestMove: { uci: '', san: '' }, pv: [], pvUci: [], lines };
}

function makeMove(startFen, uci) {
  const board = new Chess(startFen);
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  const moveObj = { from, to };
  if (promotion) moveObj.promotion = promotion;
  const result = board.move(moveObj);
  if (!result) throw new Error(`Illegal move ${uci} on ${startFen}`);
  return { fenAfter: board.fen(), san: result.san };
}

(async () => {
  // 1. Qualifying rank-1 move (white)
  const startFenW = 'rnbqkbnr/pppppppp/8/8/4N3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1';
  const moveUciW = 'e4g5';
  const { fenAfter: fenAfterW } = makeMove(startFenW, moveUciW);
  const preLinesW = [
    { rank: 1, score: 400, mate: null, bestMove: { uci: moveUciW, san: 'Nxg5' }, pvUci: [], pvSan: [] },
    { rank: 2, score: 80, mate: null, bestMove: { uci: 'd2d4', san: 'd4' }, pvUci: [], pvSan: [] },
  ];
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW);
  const oppCaptureUci = 'h6g5';
  const oppLinesW = [{ rank: 1, score: 300, mate: null, bestMove: { uci: oppCaptureUci, san: 'hxg5' }, pvUci: [], pvSan: [] }];
  mockStore[`${fenAfterW}|15|2`] = mockEval(null, null, oppLinesW);
  const captureFenW = 'rnbqkbnr/pppppppp/8/8/4p3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
  mockStore[`${captureFenW}|15|1`] = mockEval(300, null);
  const move1 = { moveIndex: 0, moveNumber:1, turn:'w', san:'Nxg5', uci:moveUciW, fenBefore:startFenW, fenAfter:fenAfterW, evalBefore:{score:20,mate:null}, evalAfter:{score:0,mate:null}, centipawnLoss:0, classification:'Best', bestMove:{uci:'', san:''} };
  const res1 = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(res1, [0], 'Qualifying rank-1 move should be detected');

  // 2. Rank-2 move rejected
  const move2 = { ...move1, moveIndex:1, uci:'d2d4' };
  const preLinesW2 = [
    { rank: 1, score: 500, mate: null, bestMove: { uci: 'd2d4', san: 'd4' }, pvUci: [], pvSan: [] },
    { rank: 2, score: 200, mate: null, bestMove: { uci: 'e4g5', san: 'Nxg5' }, pvUci: [], pvSan: [] },
  ];
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW2);
  const res2 = await detectBrilliantMoves([move2]);
  assert.deepStrictEqual(res2, [], 'Rank-2 move must be rejected');

  // 3. Played move absent from MultiPV
  const move3 = { ...move1, moveIndex:2, uci:'a2a4' };
  const preLinesAbsent = [
    { rank:1, score:600, mate:null, bestMove:{ uci: 'b2b3', san: 'b3' }, pvUci: [], pvSan: [] },
  ];
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesAbsent);
  const res3 = await detectBrilliantMoves([move3]);
  assert.deepStrictEqual(res3, [], 'Missing move in MultiPV should not be brilliant');

  // 4. Unsound sacrifice
  mockStore[`${captureFenW}|15|1`] = mockEval(0, null);
  const res4 = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(res4, [], 'Unsound sacrifice should be rejected');

  // 5. Mate score rejection
  mockStore[`${captureFenW}|15|1`] = mockEval(null, 1);
  const res5 = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(res5, [], 'Mate scores must be rejected');

  // 6. Null score rejection
  mockStore[`${captureFenW}|15|1`] = mockEval(null, null);
  const res6 = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(res6, [], 'Null scores must be rejected');

  // 7. Opponent's best move does NOT capture
  const oppNoCapture = [{ rank:1, score:300, mate:null, bestMove:{ uci:'a7a6', san:'a6' }, pvUci: [], pvSan: [] }];
  mockStore[`${fenAfterW}|15|2`] = mockEval(null, null, oppNoCapture);
  const res7 = await detectBrilliantMoves([move1]);
  assert.deepStrictEqual(res7, [], 'If opponent does not capture, move is not brilliant');

  // 8. Simple checking move alone does not qualify (white)
  const startCheck = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const checkUci = 'e2e4';
  const { fenAfter: fenAfterCheck } = makeMove(startCheck, checkUci);
  mockStore[`${startCheck}|15|2`] = mockEval(10, null, []);
  mockStore[`${fenAfterCheck}|15|2`] = mockEval(null, null, []);
  mockStore[`${fenAfterCheck}|15|1`] = mockEval(10, null);
  const moveCheck = { moveIndex:3, moveNumber:1, turn:'w', san:'e4', uci:checkUci, fenBefore:startCheck, fenAfter:fenAfterCheck, evalBefore:{score:10,mate:null}, evalAfter:{score:0,mate:null}, centipawnLoss:0, classification:'Best', bestMove:{uci:'', san:''} };
  const res8 = await detectBrilliantMoves([moveCheck]);
  assert.deepStrictEqual(res8, [], 'A normal checking move should not be flagged');

  // 9. Cache reuse within a single detector invocation
  mockCallCount = 0;
  await detectBrilliantMoves([move1]);
  assert.strictEqual(mockCallCount, 3, 'Cache must prevent duplicate engine calls');

  // 10. Multiple moves, only one qualifies
  mockStore[`${captureFenW}|15|1`] = mockEval(300, null);
  mockStore[`${startFenW}|15|2`] = mockEval(20, null, preLinesW);
  mockStore[`${fenAfterW}|15|2`] = mockEval(null, null, oppLinesW);
  const anotherMove = { ...move2, moveIndex:4 };
  const res10 = await detectBrilliantMoves([move1, anotherMove, move3]);
  assert.deepStrictEqual(res10, [0], 'Only the qualifying move should be returned');

  // 11. Black to move handling
  const startFenB = 'rnbqkbnr/pppppppp/8/8/4n3/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
  const moveUciB = 'e4c5';
  const { fenAfter: fenAfterB } = makeMove(startFenB, moveUciB);
  const preLinesB = [
    { rank:1, score:-200, mate:null, bestMove:{ uci: moveUciB, san:'Nc5' }, pvUci: [], pvSan: [] },
    { rank:2, score:-50, mate:null, bestMove:{ uci:'d7d5', san:'d5' }, pvUci: [], pvSan: [] },
  ];
  mockStore[`${startFenB}|15|2`] = mockEval(-20, null, preLinesB);
  const oppCaptureUciB = 'f6e5';
  const oppLinesB = [{ rank:1, score:-150, mate:null, bestMove:{ uci: oppCaptureUciB, san:'fxe5' }, pvUci: [], pvSan: [] }];
  mockStore[`${fenAfterB}|15|2`] = mockEval(null, null, oppLinesB);
  const captureFenB = 'rnbqkbnr/pppppppp/8/8/4p3/8/PPPPPPPP/RNBQKBNR w KQkq - 0 2';
  mockStore[`${captureFenB}|15|1`] = mockEval(-150, null);
  const moveBlack = { moveIndex:5, moveNumber:1, turn:'b', san:'Nc5', uci:moveUciB, fenBefore:startFenB, fenAfter:fenAfterB, evalBefore:{score:-20,mate:null}, evalAfter:{score:0,mate:null}, centipawnLoss:0, classification:'Best', bestMove:{uci:'', san:''} };
  const res11 = await detectBrilliantMoves([moveBlack]);
  assert.deepStrictEqual(res11, [5], 'Black move should be handled correctly');

  console.log('All tests passed');
})();
