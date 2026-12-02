/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CoachMessage, SendCoachMessageParams, CoachChatResponse } from '../types/coach';
import { getAuthHeaders } from '../lib/authHelper';

const API_BASE = '/api/coach';

export const coachService = {
  /**
   * Fetch conversation history
   */
  async getHistory(): Promise<CoachMessage[]> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/history`, {
        method: 'GET',
        headers,
      });

      if (!res.ok) {
        throw new Error(`Failed to load coach history (${res.status})`);
      }

      const json = await res.json();
      return json.data || [];
    } catch (err) {
      console.warn('[coachService.getHistory] Error fetching history:', err);
      return [];
    }
  },

  /**
   * Send user message to Mikhail Tal with optional FEN or Game reference
   */
  async sendMessage(params: SendCoachMessageParams): Promise<CoachChatResponse> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const errorJson = await res.json().catch(() => ({}));
      throw new Error(errorJson.error || `Server responded with ${res.status}`);
    }

    return await res.json();
  },

  /**
   * Clear all conversation messages
   */
  async clearHistory(): Promise<boolean> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/history`, {
        method: 'DELETE',
        headers,
      });
      return res.ok;
    } catch (err) {
      console.warn('[coachService.clearHistory] Error:', err);
      return false;
    }
  },
};


