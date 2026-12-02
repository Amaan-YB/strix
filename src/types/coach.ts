/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CoachEvaluationData {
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
}

export interface CoachMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant' | 'system';
  personaId: string;
  content: string;
  fen?: string;
  evalData?: CoachEvaluationData;
  gameId?: string;
  createdAt: string;
}

export interface SendCoachMessageParams {
  message: string;
  fen?: string;
  gameId?: string;
}

export interface CoachChatResponse {
  success: boolean;
  data: CoachMessage;
  evaluation?: any;
  error?: string;
}

