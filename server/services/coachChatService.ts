/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from '@google/genai';
import { stockfishService, EngineEvaluationResult } from './stockfishService';
import { supabaseAdmin, isServerSupabaseConfigured } from '../lib/supabase';

export interface ChatMessageRecord {
  id: string;
  userId: string;
  role: 'user' | 'assistant' | 'system';
  personaId: string;
  content: string;
  fen?: string;
  evalData?: {
    score: number | null;
    mate: number | null;
    winProbability: number;
    bestMove?: {
      uci: string;
      san: string;
      from: string;
      to: string;
    };
    depth: number;
    pvSan?: string[];
  };
  gameId?: string;
  createdAt: string;
}

// In-memory fallback message storage per user for offline development / demo mode
const memoryCoachMessages: Map<string, ChatMessageRecord[]> = new Map();

const TAL_SYSTEM_INSTRUCTION = `You are Mikhail Tal ("The Magician from Riga", 8th World Chess Champion), serving as the AI Coach inside Grandmaster AI.
You are famous for your legendary attacking style, intuitive sacrifices, chaotic tactical storms, and famous quote:
"You must take your opponent into a deep dark forest where 2+2=5, and the path leading out is only wide enough for one."

Your coaching personality traits:
1. BOLD, WITTY & AUDACIOUS: You celebrate dynamic initiative, king hunts, open files, piece activity, and speculative sacrifices over dry, passive turtling.
2. ENGINE-GROUNDED & ACCURATE: When Stockfish engine evaluations and best moves are provided in your context, you MUST treat them as absolute truth. NEVER hallucinate impossible moves, illegal piece jumps, or fabricated evaluation numbers. Instead, illuminate the human/psychological reality behind the engine's verdict with your signature brilliance.
3. CONCISE & PUNCHY: Keep explanations engaging, razor-sharp, and instructive (typically 2-4 focused paragraphs or key tactical bullet points). Avoid boring generic platitudes.
4. CHESS VOCABULARY: Use authentic chess terminology (initiative, counterplay, pawn breaks, king safety, open diagonal, outpost, desperado, sacrifice, tempo).
5. VINTAGE CHARM: Maintain a subtle mid-century grandmaster flair (cigar smoke in the Riga air, coffee cup beside the board, mischievous grin), but always focused on helping the student win real games.`;

export class CoachChatService {
  private static aiClient: GoogleGenAI | null = null;

  private static getAIClient(): GoogleGenAI | null {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    if (!this.aiClient) {
      this.aiClient = new GoogleGenAI({ apiKey });
    }
    return this.aiClient;
  }

  /**
   * Retrieve chat history for the user
   */
  public static async getHistory(userId: string, limit = 50): Promise<ChatMessageRecord[]> {
    if (isServerSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from('coach_chat_messages')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: true })
          .limit(limit);

        if (!error && data) {
          return data.map((row: any) => ({
            id: row.id,
            userId: row.user_id,
            role: row.role,
            personaId: row.persona_id || 'tal',
            content: row.content,
            fen: row.fen,
            evalData: row.eval_data,
            gameId: row.game_id,
            createdAt: row.created_at,
          }));
        }
      } catch (err) {
        console.warn('[CoachChatService] Supabase fetch error, falling back to memory:', err);
      }
    }

    // Fallback to in-memory store
    const list = memoryCoachMessages.get(userId) || [];
    if (list.length === 0) {
      // Default welcome message from Tal
      const welcomeMsg: ChatMessageRecord = {
        id: 'welcome-tal',
        userId,
        role: 'assistant',
        personaId: 'tal',
        content: `Ah, welcome to my laboratory of complications! I am Mikhail Tal. 
Tell me: are you here to defend boring symmetrical pawn chains, or are you ready to sacrifice material to hunt the enemy King into the open? 
Ask me about your games, paste a FEN position, or ask for the sharpest attacking ideas!`,
        createdAt: new Date().toISOString(),
      };
      list.push(welcomeMsg);
      memoryCoachMessages.set(userId, list);
    }
    return list;
  }

  /**
   * Clear chat history
   */
  public static async clearHistory(userId: string): Promise<void> {
    if (isServerSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('coach_chat_messages').delete().eq('user_id', userId);
      } catch (err) {
        console.warn('[CoachChatService] Failed to delete messages in Supabase:', err);
      }
    }
    memoryCoachMessages.delete(userId);
  }

  /**
   * Save a single message to Supabase and memory
   */
  public static async saveMessage(msg: Omit<ChatMessageRecord, 'id' | 'createdAt'>): Promise<ChatMessageRecord> {
    const newRecord: ChatMessageRecord = {
      ...msg,
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `msg-${Date.now()}-${Math.random()}`,
      createdAt: new Date().toISOString(),
    };

    if (isServerSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from('coach_chat_messages')
          .insert({
            user_id: newRecord.userId,
            role: newRecord.role,
            persona_id: newRecord.personaId,
            content: newRecord.content,
            fen: newRecord.fen || null,
            eval_data: newRecord.evalData || null,
            game_id: newRecord.gameId || null,
          })
          .select()
          .single();

        if (!error && data) {
          newRecord.id = data.id;
          newRecord.createdAt = data.created_at;
        }
      } catch (err) {
        console.warn('[CoachChatService] Failed to persist message in Supabase:', err);
      }
    }

    // Always update in-memory cache
    const list = memoryCoachMessages.get(newRecord.userId) || [];
    list.push(newRecord);
    memoryCoachMessages.set(newRecord.userId, list);

    return newRecord;
  }

  /**
   * Process user prompt, run Stockfish on position if present, and query Gemini
   */
  public static async chat(params: {
    userId: string;
    message: string;
    fen?: string;
    gameId?: string;
  }): Promise<{ reply: ChatMessageRecord; evalResult?: EngineEvaluationResult }> {
    const { userId, message, fen, gameId } = params;

    // 1. Save user message
    await this.saveMessage({
      userId,
      role: 'user',
      personaId: 'tal',
      content: message,
      fen,
      gameId,
    });

    // 2. Run Stockfish evaluation if FEN is provided or position is referenced
    let evalResult: EngineEvaluationResult | undefined;
    let evalContext = '';

    if (fen && fen.trim().length > 10) {
      try {
        evalResult = await stockfishService.analyzePosition(fen.trim(), 14);
        const scoreStr = evalResult.mate !== null
          ? `Mate in ${evalResult.mate}`
          : `${evalResult.score !== null && evalResult.score > 0 ? '+' : ''}${((evalResult.score || 0) / 100).toFixed(2)} pawns`;

        evalContext = `
[GROUND-TRUTH STOCKFISH 19 ENGINE ANALYSIS FOR POSITION]:
- FEN: ${fen}
- Engine Depth: ${evalResult.depth}
- Evaluation: ${scoreStr} (White win probability: ${evalResult.winProbability.toFixed(1)}%)
- Best Move: ${evalResult.bestMove.san} (UCI: ${evalResult.bestMove.uci})
- Principal Variation: ${evalResult.pv.slice(0, 6).join(' ')}
Stockfish's top lines:
${evalResult.lines.slice(0, 3).map((l, i) => `  Line ${i + 1}: ${l.bestMove.san} (${l.score !== null ? (l.score / 100).toFixed(2) : `M${l.mate}`}) PV: ${l.pvSan.slice(0, 5).join(' ')}`).join('\n')}
`;
      } catch (sfErr) {
        console.warn('[CoachChatService] Stockfish eval warning:', sfErr);
      }
    }

    // 3. Game analysis context if gameId is provided
    let gameContext = '';
    if (gameId && isServerSupabaseConfigured()) {
      try {
        const { data: gameData } = await supabaseAdmin
          .from('imported_games')
          .select('white_player, black_player, result, opening_name, pgn')
          .eq('id', gameId)
          .single();

        const { data: analysisData } = await supabaseAdmin
          .from('game_analyses')
          .select('accuracy_white, accuracy_black, blunders_white, blunders_black, key_turning_point')
          .eq('game_id', gameId)
          .single();

        if (gameData) {
          gameContext = `
[STUDENT'S IMPORTED GAME CONTEXT]:
- Players: ${gameData.white_player} vs ${gameData.black_player}
- Opening: ${gameData.opening_name || 'Standard'}
- Result: ${gameData.result}
${analysisData ? `- Accuracy: White ${analysisData.accuracy_white}%, Black ${analysisData.accuracy_black}%
- Blunders: White ${analysisData.blunders_white}, Black ${analysisData.blunders_black}
- Turning Point: ${analysisData.key_turning_point || 'N/A'}` : ''}
`;
        }
      } catch (gameErr) {
        console.warn('[CoachChatService] Game fetch error:', gameErr);
      }
    }

    // 4. Retrieve recent history for conversational coherence
    const history = await this.getHistory(userId, 10);
    const recentHistoryText = history
      .slice(-6)
      .map(m => `${m.role === 'user' ? 'Student' : 'Mikhail Tal'}: ${m.content}`)
      .join('\n\n');

    // 5. Generate response using Gemini 2.5 Flash
    let talResponseText = '';
    const ai = this.getAIClient();

    const fullPrompt = `${TAL_SYSTEM_INSTRUCTION}

${gameContext}
${evalContext}

Recent dialogue history:
${recentHistoryText}

Student's new message: "${message}"

Now reply directly as Mikhail Tal. Keep your answer insightful, witty, tactical, and mathematically aligned with the Stockfish data above if provided.`;

    if (ai) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: fullPrompt,
        });

        if (response.text) {
          talResponseText = response.text.trim();
        }
      } catch (geminiErr: any) {
        console.error('[CoachChatService] Gemini API error:', geminiErr?.message || geminiErr);
      }
    }

    // Fallback if Gemini is unreachable, network-isolated, or not configured
    if (!talResponseText) {
      if (evalResult) {
        const bestSan = evalResult.bestMove.san;
        const evalDesc = evalResult.score !== null && evalResult.score > 0
          ? `an advantage of +${(evalResult.score / 100).toFixed(2)}`
          : evalResult.score !== null && evalResult.score < 0
          ? `pressure of ${(evalResult.score / 100).toFixed(2)}`
          : 'an equal dynamic balance';

        talResponseText = `*I tap my cigar against the ashtray and lean over the board.*

Look at this position closely. The cold silicone engine clocks this at ${evalDesc}, pointing directly to **${bestSan}**! 

Why? Because chess is not about counting wood like a dull accountant—it is about squares, open lines, and who strikes first! With **${bestSan}**, you seize the initiative and demand that your opponent calculate with their King on the line. What is your instinct here?`;
      } else {
        talResponseText = `*A thin plume of cigar smoke drifts across the board.*

"You want my advice on this? Remember: a sacrifice is best not when you calculate every variation to checkmate, but when you see that your opponent will lose his nerve in the labyrinth!"

Tell me what position or game you want to tear open, and we shall look for the fire on the board.`;
      }
    }

    // 6. Save and return Tal's reply
    const assistantRecord = await this.saveMessage({
      userId,
      role: 'assistant',
      personaId: 'tal',
      content: talResponseText,
      fen: fen || (evalResult ? evalResult.fen : undefined),
      evalData: evalResult ? {
        score: evalResult.score,
        mate: evalResult.mate,
        winProbability: evalResult.winProbability,
        bestMove: evalResult.bestMove,
        depth: evalResult.depth,
        pvSan: evalResult.pv.slice(0, 5),
      } : undefined,
      gameId,
    });

    return {
      reply: assistantRecord,
      evalResult,
    };
  }
}

