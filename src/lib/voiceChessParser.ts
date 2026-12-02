/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Chess, Move } from 'chess.js';

export type VoiceCommand =
  | 'repeat_position'
  | 'undo'
  | 'hint'
  | 'time'
  | 'resign'
  | 'draw'
  | 'show_board'
  | 'hide_board';

export interface AmbiguousMoveInfo {
  type: 'ambiguous';
  candidates: Move[];
  prompt: string;
  spokenPrompt: string;
}

export interface IllegalMoveInfo {
  type: 'illegal';
  original: string;
  reason: string;
}

export interface UnrecognizedMoveInfo {
  type: 'unrecognized';
  original: string;
  reason: string;
}

export interface CommandMoveInfo {
  type: 'command';
  command: VoiceCommand;
  label: string;
}

export interface ValidMoveInfo {
  type: 'move';
  move: Move;
  spokenSAN: string;
}

export type ParseMoveResult =
  | ValidMoveInfo
  | CommandMoveInfo
  | AmbiguousMoveInfo
  | IllegalMoveInfo
  | UnrecognizedMoveInfo;

const PIECE_NAMES: Record<string, 'p' | 'n' | 'b' | 'r' | 'q' | 'k'> = {
  pawn: 'p',
  pawns: 'p',
  knight: 'n',
  knights: 'n',
  night: 'n',
  nights: 'n',
  nite: 'n',
  horse: 'n',
  horses: 'n',
  bishop: 'b',
  bishops: 'b',
  rook: 'r',
  rooks: 'r',
  castle: 'r',
  tower: 'r',
  queen: 'q',
  queens: 'q',
  king: 'k',
  kings: 'k',
};

const PROMOTION_PIECES: Record<string, 'q' | 'r' | 'b' | 'n'> = {
  queen: 'q',
  q: 'q',
  rook: 'r',
  r: 'r',
  bishop: 'b',
  b: 'b',
  knight: 'n',
  night: 'n',
  n: 'n',
};

const NUMBER_WORDS: Record<string, string> = {
  zero: '0',
  oh: '0',
  one: '1',
  won: '1',
  two: '2',
  too: '2',
  three: '3',
  tree: '3',
  four: '4',
  fore: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  ate: '8',
};

/**
 * Normalizes speech transcript into clean tokens, replacing common speech-to-text
 * errors, homophones, number words, and chess phonetics.
 */
export function normalizeTranscript(text: string): string {
  if (!text) return '';

  let s = text
    .toLowerCase()
    .trim()
    .replace(/[.,/#!$%^&*;:{}=_`~?]/g, ' ')
    .replace(/\s+/g, ' ');

  // Fix knight homophones early: "night" / "nite" -> "knight"
  s = s.replace(/\b(night|nite)\b/g, 'knight');

  // Letter phonetics when isolated
  s = s
    .replace(/\b(see|sea)\b/g, 'c')
    .replace(/\b(bee|be)\b/g, 'b')
    .replace(/\b(dee)\b/g, 'd')
    .replace(/\b(eff)\b/g, 'f')
    .replace(/\b(gee)\b/g, 'g')
    .replace(/\b(aitch|age)\b/g, 'h');

  // Replace coordinate number words when preceded by file [a-h], e.g. "e four" -> "e4"
  for (const [word, digit] of Object.entries(NUMBER_WORDS)) {
    const fileWordRegex = new RegExp(`\\b([a-h])\\s+${word}\\b`, 'g');
    s = s.replace(fileWordRegex, `$1${digit}`);
  }

  // Standalone number words conversion (except "to" which is a preposition)
  s = s
    .replace(/\b(zero)\b/g, '0')
    .replace(/\b(one|won)\b/g, '1')
    .replace(/\b(two|too)\b/g, '2')
    .replace(/\b(three|tree)\b/g, '3')
    .replace(/\b(four|fore)\b/g, '4')
    .replace(/\b(five)\b/g, '5')
    .replace(/\b(six)\b/g, '6')
    .replace(/\b(seven)\b/g, '7')
    .replace(/\b(eight|ate)\b/g, '8');

  // Fix separated coordinates like "e 4" -> "e4", "c 5" -> "c5"
  s = s.replace(/\b([a-h])\s+([1-8])\b/g, '$1$2');

  return s.trim();
}

/**
 * Checks if the spoken transcript is a voice command
 */
export function detectVoiceCommand(transcript: string): CommandMoveInfo | null {
  const norm = normalizeTranscript(transcript);

  // Repeat position
  if (
    /^(repeat|repeat position|describe position|where are the pieces|tell me the position|board status|position)$/i.test(
      norm
    ) ||
    norm.includes('repeat position') ||
    norm.includes('describe position') ||
    norm.includes('what is the position') ||
    norm === 'repeat'
  ) {
    return {
      type: 'command',
      command: 'repeat_position',
      label: 'Repeat Position',
    };
  }

  // Undo
  if (
    /^(undo|undo move|take back|takeback|revert|revert move)$/i.test(norm) ||
    norm.includes('take back') ||
    norm.includes('undo move') ||
    norm === 'undo'
  ) {
    return {
      type: 'command',
      command: 'undo',
      label: 'Undo Move',
    };
  }

  // AI Hint / Tal Advice
  if (
    /^(hint|ai hint|best move|help|what should i play|give me a hint|ask tal|tal hint|coach hint|advice)$/i.test(
      norm
    ) ||
    norm.includes('best move') ||
    norm.includes('give me a hint') ||
    norm.includes('ask tal') ||
    norm === 'hint'
  ) {
    return {
      type: 'command',
      command: 'hint',
      label: 'AI Coach Hint',
    };
  }

  // Clock / Time
  if (
    /^(time|clock|check time|remaining time|how much time|what is the time)$/i.test(norm) ||
    norm.includes('how much time') ||
    norm.includes('remaining time') ||
    norm === 'time' ||
    norm === 'clock'
  ) {
    return {
      type: 'command',
      command: 'time',
      label: 'Check Clock',
    };
  }

  // Show Board
  if (
    /^(show board|reveal board|display board|see board|open board|turn on board)$/i.test(norm) ||
    norm.includes('show board') ||
    norm.includes('reveal board')
  ) {
    return {
      type: 'command',
      command: 'show_board',
      label: 'Show Chessboard',
    };
  }

  // Hide Board
  if (
    /^(hide board|conceal board|close board|turn off board|blindfold mode|hide the board)$/i.test(norm) ||
    norm.includes('hide board') ||
    norm.includes('conceal board')
  ) {
    return {
      type: 'command',
      command: 'hide_board',
      label: 'Hide Chessboard',
    };
  }

  // Resignation
  if (
    /^(resign|i resign|surrender|give up|concede)$/i.test(norm) ||
    norm.includes('i resign') ||
    norm === 'resign'
  ) {
    return {
      type: 'command',
      command: 'resign',
      label: 'Resign Game',
    };
  }

  // Offer draw
  if (
    /^(draw|offer draw|propose draw|i offer a draw|can we draw)$/i.test(norm) ||
    norm.includes('offer draw') ||
    norm === 'draw'
  ) {
    return {
      type: 'command',
      command: 'draw',
      label: 'Offer Draw',
    };
  }

  return null;
}

/**
 * Converts a chess.js Move or SAN string into natural spoken English.
 * e.g. "Nf3" -> "Knight to f3"
 * "exd5" -> "e takes d5"
 * "O-O" -> "Castles kingside"
 */
export function moveToSpokenEnglish(move: Move | string): string {
  const san = typeof move === 'string' ? move : move.san;

  if (san === 'O-O' || san === '0-0') return 'Castles kingside';
  if (san === 'O-O-O' || san === '0-0-0') return 'Castles queenside';

  let clean = san.replace(/[+#!?]/g, '');
  let suffix = '';
  if (san.includes('#')) suffix = ', Checkmate!';
  else if (san.includes('+')) suffix = ', Check!';

  // Pawn promotion: e8=Q or e8Q
  let promotionSuffix = '';
  const promoMatch = clean.match(/=([QRBN])/i) || clean.match(/([a-h][18])([qrbn])/i);
  if (promoMatch) {
    const promoLetter = (promoMatch[1].length === 1 ? promoMatch[1] : promoMatch[2]).toUpperCase();
    const promoName = promoLetter === 'Q' ? 'Queen' : promoLetter === 'R' ? 'Rook' : promoLetter === 'B' ? 'Bishop' : 'Knight';
    promotionSuffix = ` promoting to ${promoName}`;
    clean = clean.replace(/=?[QRBN]/i, '');
  }

  // Castling again in case of check: O-O+
  if (clean === 'O-O') return `Castles kingside${suffix}`;
  if (clean === 'O-O-O') return `Castles queenside${suffix}`;

  // Piece letter: N, B, R, Q, K
  let pieceName = 'Pawn';
  let rest = clean;
  if (/^[NBRQK]/.test(clean)) {
    const letter = clean[0];
    rest = clean.slice(1);
    if (letter === 'N') pieceName = 'Knight';
    else if (letter === 'B') pieceName = 'Bishop';
    else if (letter === 'R') pieceName = 'Rook';
    else if (letter === 'Q') pieceName = 'Queen';
    else if (letter === 'K') pieceName = 'King';
  }

  // Capture: contains 'x'
  if (rest.includes('x')) {
    const parts = rest.split('x');
    const fromSpec = parts[0];
    const targetSquare = parts[1];
    const fromStr = fromSpec ? ` from ${fromSpec}` : '';
    if (pieceName === 'Pawn') {
      return `${fromSpec || 'Pawn'} takes ${targetSquare}${promotionSuffix}${suffix}`;
    }
    return `${pieceName}${fromStr} takes ${targetSquare}${promotionSuffix}${suffix}`;
  }

  // Non-capture: e.g. e4, Nf3, Nbd2
  const targetSquareMatch = rest.match(/([a-h][1-8])$/);
  if (targetSquareMatch) {
    const target = targetSquareMatch[1];
    const disambig = rest.slice(0, -2);
    const fromStr = disambig ? ` from ${disambig}` : '';
    if (pieceName === 'Pawn' && !disambig) {
      return `${target}${promotionSuffix}${suffix}`;
    }
    return `${pieceName}${fromStr} to ${target}${promotionSuffix}${suffix}`;
  }

  return `${san}${suffix}`;
}

/**
 * Main Move Parser: Matches voice transcript against legal moves in the chess position.
 * Handles ambiguity, illegal moves, castling, promotion, and natural speech phrases.
 */
export function parseSpokenMove(
  rawTranscript: string,
  chess: Chess,
  pendingClarification?: AmbiguousMoveInfo | null
): ParseMoveResult {
  const norm = normalizeTranscript(rawTranscript);
  if (!norm) {
    return {
      type: 'unrecognized',
      original: rawTranscript,
      reason: 'Empty speech received. Please speak a chess move.',
    };
  }

  // 1. Check for Voice Commands
  const commandResult = detectVoiceCommand(rawTranscript);
  if (commandResult) {
    return commandResult;
  }

  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) {
    return {
      type: 'illegal',
      original: rawTranscript,
      reason: 'No legal moves available in this position.',
    };
  }

  // 2. If we had a pending clarification (ambiguous move):
  if (pendingClarification && pendingClarification.candidates.length > 0) {
    const resolved = resolveAmbiguity(norm, pendingClarification.candidates);
    if (resolved) {
      return {
        type: 'move',
        move: resolved,
        spokenSAN: moveToSpokenEnglish(resolved),
      };
    }
  }

  // 3. Castling Check
  const isKingsideCastle =
    /^(castle|castles|castle kingside|castles kingside|short castle|castle king side|king castle|king side castle|o o|0 0|zero zero)$/i.test(
      norm
    );
  const isQueensideCastle =
    /^(castle queenside|castles queenside|long castle|castle queen side|queen castle|queen side castle|o o o|0 0 0|zero zero zero)$/i.test(
      norm
    );

  if (isKingsideCastle || isQueensideCastle) {
    const targetSan = isQueensideCastle ? 'O-O-O' : 'O-O';
    const castleMove = legalMoves.find((m) => m.san.startsWith(targetSan));
    if (castleMove) {
      return {
        type: 'move',
        move: castleMove,
        spokenSAN: moveToSpokenEnglish(castleMove),
      };
    } else {
      return {
        type: 'illegal',
        original: rawTranscript,
        reason: `${isQueensideCastle ? 'Queenside' : 'Kingside'} castling is not legal in this position.`,
      };
    }
  }

  // 4. Exact SAN / UCI Direct Match
  const compact = norm.replace(/\s+/g, '');
  const directSanMove = legalMoves.find(
    (m) =>
      m.san.toLowerCase().replace(/[+#!?]/g, '') === compact ||
      m.san.toLowerCase() === compact ||
      `${m.from}${m.to}${m.promotion || ''}`.toLowerCase() === compact
  );

  if (directSanMove) {
    return {
      type: 'move',
      move: directSanMove,
      spokenSAN: moveToSpokenEnglish(directSanMove),
    };
  }

  // 5. Verbose Coordinate Match: e.g. "e2 to e4", "e2 e4", "from e2 to e4"
  const coordMatch = norm.match(/\b([a-h][1-8])\s*(?:to)?\s*([a-h][1-8])\b/);
  if (coordMatch) {
    const fromSq = coordMatch[1];
    const toSq = coordMatch[2];
    const promoMatch = norm.match(/\b(?:queen|rook|bishop|knight)\b/);
    const promo = promoMatch ? PROMOTION_PIECES[promoMatch[0]] : 'q';

    const coordMove = legalMoves.find(
      (m) => m.from === fromSq && m.to === toSq && (!m.promotion || m.promotion === promo)
    );
    if (coordMove) {
      return {
        type: 'move',
        move: coordMove,
        spokenSAN: moveToSpokenEnglish(coordMove),
      };
    }
  }

  // 6. Natural Language Linguistic Parsing
  const parsedNL = extractNaturalLanguageComponents(norm);

  if (parsedNL.targetSquare) {
    // Filter legal moves by target square
    let candidates = legalMoves.filter((m) => m.to === parsedNL.targetSquare);

    // Filter by piece type if piece was specified
    if (parsedNL.piece) {
      candidates = candidates.filter((m) => m.piece === parsedNL.piece);
    }

    // Filter by origin square or file if specified
    if (parsedNL.fromSquare) {
      candidates = candidates.filter((m) => m.from === parsedNL.fromSquare);
    } else if (parsedNL.fromFile) {
      candidates = candidates.filter((m) => m.from.startsWith(parsedNL.fromFile!));
    } else if (parsedNL.fromRank) {
      candidates = candidates.filter((m) => m.from.endsWith(parsedNL.fromRank!));
    }

    // Filter by promotion if specified
    if (parsedNL.promotion) {
      candidates = candidates.filter((m) => m.promotion === parsedNL.promotion);
    }

    // Filter by capture if explicitly mentioned AND we have multiple candidates
    if (parsedNL.isCapture && candidates.length > 1) {
      const captureCandidates = candidates.filter((m) => Boolean(m.captured) || m.flags.includes('e'));
      if (captureCandidates.length > 0) {
        candidates = captureCandidates;
      }
    }

    // Evaluate Candidates
    if (candidates.length === 1) {
      return {
        type: 'move',
        move: candidates[0],
        spokenSAN: moveToSpokenEnglish(candidates[0]),
      };
    }

    // Ambiguity Check: Multiple pieces can move to targetSquare!
    if (candidates.length > 1) {
      const pieceName = getPieceFullName(candidates[0].piece);
      const origins = candidates.map((m) => m.from).join(' or ');
      const spokenOrigins = candidates.map((m) => m.from.split('').join(' ')).join(' or ');

      return {
        type: 'ambiguous',
        candidates,
        prompt: `Ambiguous move: ${pieceName} from ${origins} to ${parsedNL.targetSquare}? Specify origin square.`,
        spokenPrompt: `Ambiguous move. ${pieceName} from ${spokenOrigins} to ${parsedNL.targetSquare}? Please specify the starting square.`,
      };
    }

    // Target square exists, but no candidate move matched
    return {
      type: 'illegal',
      original: rawTranscript,
      reason: `No legal move found for "${rawTranscript}" to ${parsedNL.targetSquare}.`,
    };
  }

  // 7. Fallback: Fuzzy search in legal moves SAN
  const fuzzyMatch = legalMoves.find((m) => {
    const moveWords = moveToSpokenEnglish(m).toLowerCase();
    return norm.includes(moveWords) || moveWords.includes(norm);
  });

  if (fuzzyMatch) {
    return {
      type: 'move',
      move: fuzzyMatch,
      spokenSAN: moveToSpokenEnglish(fuzzyMatch),
    };
  }

  return {
    type: 'unrecognized',
    original: rawTranscript,
    reason: `Could not understand move "${rawTranscript}". Try saying e.g. "Knight to f3" or "e4".`,
  };
}

/**
 * Extracts structured components from natural language phrase
 */
interface NLComponents {
  piece?: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  targetSquare?: string;
  fromSquare?: string;
  fromFile?: string;
  fromRank?: string;
  isCapture: boolean;
  promotion?: 'q' | 'r' | 'b' | 'n';
}

function extractNaturalLanguageComponents(norm: string): NLComponents {
  let piece: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' | undefined;
  let isCapture = /\b(takes|captures|capture|take|x|ate)\b/i.test(norm);

  // Squares detection: find all [a-h][1-8] in string
  const squares = norm.match(/\b[a-h][1-8]\b/g) || [];

  let fromSquare: string | undefined;
  let targetSquare: string | undefined;

  if (squares.length >= 2) {
    fromSquare = squares[0];
    targetSquare = squares[1];
  } else if (squares.length === 1) {
    targetSquare = squares[0];
  }

  // Detect promotion piece
  let promotion: 'q' | 'r' | 'b' | 'n' | undefined;
  const explicitPromo = norm.match(/\b(?:promote to|promotes to|equals|equal|become|promotion)\s+(queen|rook|bishop|knight)\b/i);
  if (explicitPromo) {
    promotion = PROMOTION_PIECES[explicitPromo[1].toLowerCase()];
    piece = 'p';
  } else if (targetSquare && (targetSquare.endsWith('8') || targetSquare.endsWith('1'))) {
    // Check if piece name appears right after the square, e.g. "e8 queen", "e8 promote to queen"
    const afterSqMatch = norm.match(/\b[a-h][18]\s+(?:to\s+)?(queen|rook|bishop|knight)\b/i);
    if (afterSqMatch) {
      promotion = PROMOTION_PIECES[afterSqMatch[1].toLowerCase()];
      piece = 'p';
    }
  }

  // If piece not determined by promotion, detect piece
  if (!piece) {
    for (const [word, p] of Object.entries(PIECE_NAMES)) {
      const regex = new RegExp(`\\b${word}\\b`, 'i');
      if (regex.test(norm)) {
        piece = p;
        break;
      }
    }
  }

  // Origin file or rank specification: e.g. "knight b to d2" or "b takes c3" or "rook 1 to d1"
  let fromFile: string | undefined;
  let fromRank: string | undefined;

  const fromFileMatch =
    norm.match(/(?:from|knight|rook|bishop|queen)\s+([a-h])\b/i) ||
    norm.match(/^([a-h])\s*(?:takes|x)/i);
  if (fromFileMatch) {
    fromFile = fromFileMatch[1].toLowerCase();
    if (!piece && /^([a-h])\s*(?:takes|x)/i.test(norm)) {
      piece = 'p'; // "e takes d5" implies pawn
    }
  }

  const fromRankMatch = norm.match(/(?:from|rook|knight|rank)\s+([1-8])\b/i);
  if (fromRankMatch) {
    fromRank = fromRankMatch[1];
  }

  // If no piece specified but we have a target square, check if it's pawn move or default
  if (!piece && targetSquare) {
    piece = 'p';
  }

  return {
    piece,
    targetSquare,
    fromSquare,
    fromFile,
    fromRank,
    isCapture,
    promotion,
  };
}

/**
 * Resolves an ambiguous move using subsequent clarification utterance
 */
function resolveAmbiguity(clarificationNorm: string, candidates: Move[]): Move | null {
  const squares = clarificationNorm.match(/\b[a-h][1-8]\b/g);
  if (squares && squares.length > 0) {
    const matched = candidates.find((m) => m.from === squares[0]);
    if (matched) return matched;
  }

  // Single file clarification: "b", "f"
  const fileMatch = clarificationNorm.match(/\b([a-h])\b/);
  if (fileMatch) {
    const file = fileMatch[1];
    const matched = candidates.filter((m) => m.from.startsWith(file));
    if (matched.length === 1) return matched[0];
  }

  // Single rank clarification: "1", "3"
  const rankMatch = clarificationNorm.match(/\b([1-8])\b/);
  if (rankMatch) {
    const rank = rankMatch[1];
    const matched = candidates.filter((m) => m.from.endsWith(rank));
    if (matched.length === 1) return matched[0];
  }

  return null;
}

function getPieceFullName(pieceLetter: string): string {
  switch (pieceLetter.toLowerCase()) {
    case 'p':
      return 'Pawn';
    case 'n':
      return 'Knight';
    case 'b':
      return 'Bishop';
    case 'r':
      return 'Rook';
    case 'q':
      return 'Queen';
    case 'k':
      return 'King';
    default:
      return 'Piece';
  }
}
