/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { supabase, isSupabaseConfigured } from './supabase';

/**
 * Returns HTTP headers with the authenticated user's JWT Bearer token.
 * Works seamlessly across Supabase Auth, local dev sandbox, and demo sessions.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  // 1. Check genuine Supabase session
  if (isSupabaseConfigured()) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
        return headers;
      }
    } catch (err) {
      console.warn('[authHelper] Failed to read Supabase session token:', err);
    }
  }

  // 2. Check local demo session storage
  try {
    const demoStorage = localStorage.getItem('grandmaster_ai_demo_session');
    if (demoStorage) {
      const parsed = JSON.parse(demoStorage);
      if (parsed.user?.id) {
        headers['Authorization'] = `Bearer ${parsed.user.id}`;
        return headers;
      }
    }
  } catch {
    // ignore
  }

  // 3. Fallback to default demo user
  headers['Authorization'] = 'Bearer grandmaster-demo-id';
  return headers;
}

