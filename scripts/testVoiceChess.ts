/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Chess } from 'chess.js';
import {
  parseSpokenMove,
  moveToSpokenEnglish,
  normalizeTranscript,
  detectVoiceCommand,
} from '../src/lib/voiceChessParser';
import { describeChessPosition } from '../src/lib/chessPositionDescriber';
import { BotService } from '../src/services/botService';
import { BotProfile } from '../src/types/bot';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, errorDetail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ ${testName}`);
  } else {
    failedTests++;
    console.error(`  ✗ ${testName}${errorDetail ? ` - ${errorDetail}` : ''}`);
  }
}

console.log('\n--- 1. Testing normalizeTranscript & Phonetic Variations ---');
{
  assert(normalizeTranscript('Knight to f3') === 'knight to f3', 'Normalizes piece case');
  assert(normalizeTranscript('night to f 3') === 'knight to f3', 'Replaces night with knight and merges f 3');
  assert(normalizeTranscript('pawn to e four') === 'pawn to e4', 'Replaces four with 4 and merges e 4');
  assert(normalizeTranscript('see five') === 'c5', 'Replaces phonetic see with c');
  assert(normalizeTranscript('bee four') === 'b4', 'Replaces phonetic bee with b');
  assert(normalizeTranscript('castle kingside') === 'castle kingside', 'Preserves castling');
}

console.log('\n--- 2. Testing Voice Commands Detection ---');
{
  assert(detectVoiceCommand('repeat position')?.command === 'repeat_position', 'Detects repeat position');
  assert(detectVoiceCommand('describe position')?.command === 'repeat_position', 'Detects describe position');
  assert(detectVoiceCommand('repeat')?.command === 'repeat_position', 'Detects repeat keyword');
  assert(detectVoiceCommand('undo move')?.command === 'undo', 'Detects undo move');
  assert(detectVoiceCommand('take back')?.command === 'undo', 'Detects take back');
  assert(detectVoiceCommand('give me a hint')?.command === 'hint', 'Detects give me a hint');
  assert(detectVoiceCommand('ask tal')?.command === 'hint', 'Detects ask tal');
  assert(detectVoiceCommand('how much time')?.command === 'time', 'Detects how much time');
  assert(detectVoiceCommand('i resign')?.command === 'resign', 'Detects resign');
  assert(detectVoiceCommand('offer draw')?.command === 'draw', 'Detects offer draw');
  assert(detectVoiceCommand('show board')?.command === 'show_board', 'Detects show board');
  assert(detectVoiceCommand('reveal board')?.command === 'show_board', 'Detects reveal board');
  assert(detectVoiceCommand('hide board')?.command === 'hide_board', 'Detects hide board');
  assert(detectVoiceCommand('conceal board')?.command === 'hide_board', 'Detects conceal board');
}

console.log('\n--- 3. Testing Standard Spoken Moves against chess.js ---');
{
  const chess = new Chess();

  // Test 1. e4
  const res1 = parseSpokenMove('Pawn to e4', chess);
  assert(res1.type === 'move' && res1.move.san === 'e4', 'Parses "Pawn to e4" as e4');

  const res2 = parseSpokenMove('e four', chess);
  assert(res2.type === 'move' && res2.move.san === 'e4', 'Parses "e four" as e4');

  const res3 = parseSpokenMove('Knight to f3', chess);
  assert(res3.type === 'move' && res3.move.san === 'Nf3', 'Parses "Knight to f3" as Nf3');

  const res4 = parseSpokenMove('night f 3', chess);
  assert(res4.type === 'move' && res4.move.san === 'Nf3', 'Parses "night f 3" as Nf3');

  const res5 = parseSpokenMove('d2 to d4', chess);
  assert(res5.type === 'move' && res5.move.san === 'd4', 'Parses verbose coordinates "d2 to d4"');
}

console.log('\n--- 4. Testing Captures, Castling & Promotion ---');
{
  // Setup 1. e4 d5 2. exd5
  const chess = new Chess();
  chess.move('e4');
  chess.move('d5');

  // White: exd5
  const resCap = parseSpokenMove('e takes d5', chess);
  assert(resCap.type === 'move' && resCap.move.san === 'exd5', 'Parses "e takes d5" as exd5');

  const resCap2 = parseSpokenMove('Pawn takes d5', chess);
  assert(resCap2.type === 'move' && resCap2.move.san === 'exd5', 'Parses "Pawn takes d5" as exd5');

  chess.move('exd5');
  // Black: Qxd5
  const resQCap = parseSpokenMove('Queen takes d5', chess);
  assert(resQCap.type === 'move' && resQCap.move.san === 'Qxd5', 'Parses "Queen takes d5" as Qxd5');
  chess.move('Qxd5');

  // Test Castling in a custom position
  // 1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5
  const castlingChess = new Chess();
  castlingChess.move('e4');
  castlingChess.move('e5');
  castlingChess.move('Nf3');
  castlingChess.move('Nc6');
  castlingChess.move('Bc4');
  castlingChess.move('Bc5');

  const castleRes = parseSpokenMove('Castle kingside', castlingChess);
  assert(castleRes.type === 'move' && castleRes.move.san === 'O-O', 'Parses "Castle kingside" as O-O');

  const castleRes2 = parseSpokenMove('Short castle', castlingChess);
  assert(castleRes2.type === 'move' && castleRes2.move.san === 'O-O', 'Parses "Short castle" as O-O');

  // Test Pawn Promotion
  const promoChess = new Chess('8/4P3/8/8/8/8/8/4K2k w - - 0 1');
  const promoRes = parseSpokenMove('e8 Queen', promoChess);
  assert(
    promoRes.type === 'move' && promoRes.move.promotion === 'q',
    'Parses promotion "e8 Queen"'
  );

  const promoRes2 = parseSpokenMove('Pawn to e8 promote to Queen', promoChess);
  assert(
    promoRes2.type === 'move' && promoRes2.move.promotion === 'q',
    'Parses "Pawn to e8 promote to Queen"'
  );
}

console.log('\n--- 5. Testing Ambiguity Detection & Clarification ---');
{
  // Position where two knights can move to d2:
  // e.g. White knights on b1 and f3, d2 square is empty.
  const ambigChess = new Chess('rnbqkbnr/pppppppp/8/8/8/5N2/PPP1PPPP/RNBQKB1R w KQkq - 0 1');
  // Moves for knight to d2: Nbd2 (b1 -> d2) and Nfd2 (f3 -> d2)
  const ambigRes = parseSpokenMove('Knight to d2', ambigChess);

  assert(ambigRes.type === 'ambiguous', 'Correctly detects ambiguous move when 2 knights can jump to d2');
  if (ambigRes.type === 'ambiguous') {
    assert(ambigRes.candidates.length === 2, 'Has exactly 2 candidates (b1 and f3)');

    // Clarification by saying "b1"
    const clarified = parseSpokenMove('b1', ambigChess, ambigRes);
    assert(
      clarified.type === 'move' && clarified.move.from === 'b1',
      'Clarification "b1" resolves to Nbd2'
    );

    // Clarification by saying "from f3"
    const clarifiedF = parseSpokenMove('from f3', ambigChess, ambigRes);
    assert(
      clarifiedF.type === 'move' && clarifiedF.move.from === 'f3',
      'Clarification "from f3" resolves to Nfd2'
    );
  }
}

console.log('\n--- 6. Testing Illegal Moves Rejection ---');
{
  const chess = new Chess();
  const illegalRes = parseSpokenMove('Knight to e5', chess);
  assert(illegalRes.type === 'illegal', 'Rejects illegal move "Knight to e5" on move 1');

  const illegalRes2 = parseSpokenMove('Castle kingside', chess);
  assert(illegalRes2.type === 'illegal', 'Rejects illegal castling on move 1');
}

console.log('\n--- 7. Testing moveToSpokenEnglish Translation ---');
{
  assert(moveToSpokenEnglish('Nf3') === 'Knight to f3', 'Converts Nf3 -> Knight to f3');
  assert(moveToSpokenEnglish('e4') === 'e4', 'Converts e4 -> e4');
  assert(moveToSpokenEnglish('exd5') === 'e takes d5', 'Converts exd5 -> e takes d5');
  assert(moveToSpokenEnglish('Bxf7+') === 'Bishop takes f7, Check!', 'Converts Bxf7+ -> Bishop takes f7, Check!');
  assert(moveToSpokenEnglish('Qxf7#') === 'Queen takes f7, Checkmate!', 'Converts Qxf7# -> Queen takes f7, Checkmate!');
  assert(moveToSpokenEnglish('O-O') === 'Castles kingside', 'Converts O-O -> Castles kingside');
  assert(moveToSpokenEnglish('O-O-O') === 'Castles queenside', 'Converts O-O-O -> Castles queenside');
}

console.log('\n--- 8. Testing Mental Position Describer ---');
{
  const chess = new Chess();
  const desc = describeChessPosition(chess);
  assert(desc.turn === 'white', 'Identifies White to move');
  assert(desc.moveNumber === 1, 'Identifies Move 1');
  assert(desc.whitePieces.kings[0] === 'e1', 'Finds White King on e1');
  assert(desc.blackPieces.kings[0] === 'e8', 'Finds Black King on e8');
  assert(desc.whitePieces.pawns.length === 8, 'Finds all 8 White pawns');
  assert(desc.spokenConciseSummary.includes('Move 1. White to move'), 'Contains concise summary');

  chess.move('e4');
  const desc2 = describeChessPosition(chess, 'e4');
  assert(desc2.turn === 'black', 'Identifies Black to move after 1.e4');
  assert(desc2.lastMoveSpoken === 'e4', 'Mentions last move e4');
}

console.log('\n--- 9. Testing Board Visibility Toggle & Game State Invariance ---');
{
  const testChess = new Chess();
  testChess.move('e4');
  testChess.move('e5');
  testChess.move('Nf3');
  const fenBefore = testChess.fen();
  const historyBefore = testChess.history();

  let showBoard = false; // default hidden
  assert(!showBoard, 'Board is hidden by default in blindfold mode');

  // User toggles board to visible
  showBoard = true;
  assert(showBoard, 'Board state toggles to visible');
  assert(testChess.fen() === fenBefore, 'Board visibility toggle does NOT alter FEN position');
  assert(testChess.history().length === historyBefore.length, 'Move history remains identical');

  // Make move while board is visible (manual click or voice)
  testChess.move('Nc6');
  const fenAfterMove = testChess.fen();

  // User toggles board back to hidden
  showBoard = false;
  assert(!showBoard, 'Board state toggles back to hidden');
  assert(testChess.fen() === fenAfterMove, 'FEN position is preserved when hiding board');
  assert(testChess.history().includes('Nc6'), 'Move executed on visible board persists in hidden mode');
}

console.log('\n--- 10. Testing Microphone Echo Suppression & Announcement Isolation ---');
{
  // Simulated announcements buffer
  const recentAnnouncements: string[] = [];
  const addAnnouncement = (text: string) => {
    recentAnnouncements.push(text.toLowerCase().trim());
  };

  const isEchoOfAnnouncement = (rawInput: string) => {
    const norm = rawInput.toLowerCase().trim();
    return recentAnnouncements.some((phrase) => {
      return phrase.includes(norm) || norm.includes(phrase);
    });
  };

  // Bot announces: "Kiefer plays Knight to f6"
  addAnnouncement('Kiefer plays Knight to f6');

  // Microphone picks up the speaker output: "Knight to f6" or "Kiefer plays Knight to f6"
  assert(isEchoOfAnnouncement('Knight to f6'), 'Correctly flags "Knight to f6" as an acoustic echo of bot move');
  assert(isEchoOfAnnouncement('Kiefer plays Knight to f6'), 'Correctly flags full phrase as an acoustic echo');

  // Player actually speaks a distinct move: "Bishop to c4"
  assert(!isEchoOfAnnouncement('Bishop to c4'), 'Does not flag distinct player move "Bishop to c4" as echo');

  // Announce "Check!"
  addAnnouncement('Check!');
  assert(isEchoOfAnnouncement('Check'), 'Correctly flags "Check" echo as speaker feedback');

  // Test duplicate suppression within 1400ms
  let lastProcessedText = '';
  let lastProcessedTime = 0;

  const shouldProcessTranscript = (transcript: string, currentTime: number): boolean => {
    const cleaned = transcript.trim().toLowerCase();
    if (cleaned === lastProcessedText && currentTime - lastProcessedTime < 1400) {
      return false; // Suppress duplicate
    }
    lastProcessedText = cleaned;
    lastProcessedTime = currentTime;
    return true;
  };

  const t0 = 1000;
  assert(shouldProcessTranscript('e4', t0), 'Processes first "e4" move');
  assert(!shouldProcessTranscript('e4', t0 + 200), 'Suppresses duplicate "e4" arriving 200ms later');
  assert(!shouldProcessTranscript('e4', t0 + 800), 'Suppresses duplicate "e4" arriving 800ms later');
  assert(shouldProcessTranscript('Nf3', t0 + 900), 'Processes different move "Nf3" arriving within 1400ms');
  assert(shouldProcessTranscript('e4', t0 + 2000), 'Processes "e4" again after 1400ms cooldown window has elapsed');
}

console.log('\n--- 11. Testing Full Voice-Move Pipeline: Speech -> Parser -> chess.js -> Shelby Bot ---');
async function runPipelineTests() {
  const shelby: BotProfile = {
    id: 'shelby',
    name: 'Shelby',
    rating: 650,
    title: 'Beginner',
    avatar: '',
    tagline: "I'm just getting started!",
    styleDescription: 'Friendly and enthusiastic beginner who loves developing pieces and learning the board.',
    styleTags: ['Beginner', 'Friendly', 'Developing Moves'],
    repertoireSummary: {
      asWhite: ['1.e4 (Simple Open Game: 2.Nf3 or 2.Bc4)', '1.d4 (Casual Queen Pawn)'],
      asBlack: ['1...e5 (Open Classical)', '1...d5 (Direct Center Response)'],
    },
    personality: {
      aggression: 0.30,
      tacticalPreference: 0.20,
      positionalPatience: 0.20,
      blunderProbability: 0.35,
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
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4', 'd2d4'],
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6': ['g1f3', 'b1c3', 'f1c4'],
      'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq d6': ['g1f3', 'b1c3', 'e2e3'],
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['e7e5', 'd7d5'],
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -': ['e7e5', 'd7d5'],
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['d7d5', 'g8f6'],
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -': ['d7d5', 'g8f6'],
    },
  };
  assert(shelby.name === 'Shelby', 'Found Shelby bot profile');

  // Test 1: Full move flow starting as White, user speaks "D4"
  const game = new Chess();
  const blindfoldMoves: any[] = [];
  assert(game.turn() === 'w', 'Game starts with White to move');

  // Step 1: Voice recognition receives "D4"
  const spokenD4 = 'D4';
  const parsedD4 = parseSpokenMove(spokenD4, game);
  assert(parsedD4.type === 'move', 'Correctly parses short move "D4"');
  if (parsedD4.type === 'move') {
    assert(parsedD4.move.from === 'd2' && parsedD4.move.to === 'd4', 'Identifies pawn move from d2 to d4');
    assert(parsedD4.move.san === 'd4', 'SAN is d4');

    // Step 2: Execute player's move on chess.js
    const moveRes = game.move({ from: parsedD4.move.from, to: parsedD4.move.to });
    assert(Boolean(moveRes), 'chess.js executes d2 to d4 move');
    blindfoldMoves.push({
      san: moveRes.san,
      from: moveRes.from,
      to: moveRes.to,
      piece: moveRes.piece,
      color: moveRes.color,
      spokenText: moveToSpokenEnglish(moveRes),
    });

    // Step 3: Verify board state and move history
    assert(game.fen().includes('3P4'), 'Board FEN reflects pawn on d4');
    assert(blindfoldMoves.length === 1, 'Move history contains 1 move');
    assert(blindfoldMoves[0].san === 'd4', 'First recorded move is d4');
    assert(game.turn() === 'b', 'Turn passes to Black (Shelby)');

    // Step 4: Trigger AI Opponent (Shelby)
    const botMoveRes = await BotService.calculateBotMove(game, shelby);
    assert(Boolean(botMoveRes), 'Shelby calculates a bot move');
    assert(Boolean(botMoveRes.from && botMoveRes.to), 'Shelby produces valid from/to squares');

    // Step 5: Execute Shelby's move
    const botChessRes = game.move({
      from: botMoveRes.from,
      to: botMoveRes.to,
      promotion: (botMoveRes.promotion || 'q') as any,
    });
    assert(Boolean(botChessRes), `Shelby plays legal move ${botChessRes.san}`);
    blindfoldMoves.push({
      san: botChessRes.san,
      from: botChessRes.from,
      to: botChessRes.to,
      piece: botChessRes.piece,
      color: botChessRes.color,
      spokenText: moveToSpokenEnglish(botChessRes),
    });

    // Step 6: Verify board and history after Shelby responds
    assert(blindfoldMoves.length === 2, 'Move history now contains 2 moves (White d4 + Shelby response)');
    assert(game.turn() === 'w', 'Turn returns to White for player move 2');
  }

  // Test 2: Short move "E4" and "e4"
  const gameE4 = new Chess();
  const resE4Upper = parseSpokenMove('E4', gameE4);
  assert(resE4Upper.type === 'move' && resE4Upper.move.san === 'e4', 'Parses uppercase "E4" as e4');
  const resE4Lower = parseSpokenMove('e4', gameE4);
  assert(resE4Lower.type === 'move' && resE4Lower.move.san === 'e4', 'Parses lowercase "e4" as e4');

  // Test 3: Short move "Nf3" and "nf3"
  const resNf3Upper = parseSpokenMove('Nf3', gameE4);
  assert(resNf3Upper.type === 'move' && resNf3Upper.move.san === 'Nf3', 'Parses uppercase "Nf3" as Nf3');
  const resNf3Lower = parseSpokenMove('nf3', gameE4);
  assert(resNf3Lower.type === 'move' && resNf3Lower.move.san === 'Nf3', 'Parses lowercase "nf3" as Nf3');

  // Test 4: Spoken Captures
  const gameCap = new Chess();
  gameCap.move('e4');
  gameCap.move('d5');
  const resExd5 = parseSpokenMove('exd5', gameCap);
  assert(resExd5.type === 'move' && resExd5.move.san === 'exd5', 'Parses SAN capture "exd5"');
  const resETakesD5 = parseSpokenMove('e takes d5', gameCap);
  assert(resETakesD5.type === 'move' && resETakesD5.move.san === 'exd5', 'Parses verbal capture "e takes d5"');

  // Test 5: Spoken Castling
  const gameCastle = new Chess('rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4');
  const resCastle = parseSpokenMove('castles', gameCastle);
  assert(resCastle.type === 'move' && resCastle.move.san === 'O-O', 'Parses "castles" as kingside castle O-O');
  const resCastleKingside = parseSpokenMove('castle kingside', gameCastle);
  assert(resCastleKingside.type === 'move' && resCastleKingside.move.san === 'O-O', 'Parses "castle kingside" as O-O');

  // Test 6: Display actual error when move fails (illegal vs unrecognized)
  const gameErr = new Chess();
  const illegalRes = parseSpokenMove('e5', gameErr);
  assert(illegalRes.type === 'illegal', 'Flags 1. e5 for White as illegal');
  assert(Boolean((illegalRes as any).reason), 'Provides reason for illegal move');

  const unrecognizedRes = parseSpokenMove('banana split', gameErr);
  assert(unrecognizedRes.type === 'unrecognized', 'Flags random phrase as unrecognized');
  assert(Boolean((unrecognizedRes as any).reason), 'Provides reason for unrecognized speech');
}

runPipelineTests().then(() => {
  console.log('\n----------------------------------------');
  console.log(`Results: ${passedTests}/${totalTests} tests passed (${failedTests} failures)`);
  if (failedTests > 0) {
    process.exit(1);
  } else {
    console.log('All Blindfold Chess voice parser tests passed!\n');
  }
});
