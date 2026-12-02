/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

/**
 * Validates whether genuine Supabase credentials have been configured.
 * A genuine Supabase anon/publishable key is:
 * 1) A JWT starting with "eyJhbGciOi..." containing three dot-separated base64 segments
 * 2) Or a new Supabase publishable key format starting with "sb_pub_" or "pk_"
 * If someone inadvertently pasted a secret key ("sb_secret_...") or placeholder,
 * it is invalid for the browser anon client.
 */
export const isSupabaseConfigured = (): boolean => {
  if (!supabaseUrl || !supabaseAnonKey) return false;
  if (supabaseUrl.includes('placeholder') || supabaseAnonKey.includes('placeholder')) return false;
  if (supabaseUrl.includes('your-project.supabase.co') || supabaseAnonKey.includes('your-anon-key')) return false;
  
  // A Supabase anon key cannot be a server secret key
  if (supabaseAnonKey.startsWith('sb_secret_')) return false;
  
  // Must be either a standard JWT token (eyJ...) or a public key prefix
  const isJwt = supabaseAnonKey.startsWith('eyJ') && supabaseAnonKey.split('.').length === 3;
  const isPublicKey = supabaseAnonKey.startsWith('sb_pub_') || supabaseAnonKey.startsWith('pk_');
  
  return isJwt || isPublicKey;
};

/**
 * Returns a human-friendly diagnostics message if the key or URL is misconfigured.
 */
export const getSupabaseConfigError = (): string | null => {
  if (!supabaseUrl) return 'Supabase URL (VITE_SUPABASE_URL) is missing.';
  if (!supabaseAnonKey) return 'Supabase Anon Key (VITE_SUPABASE_ANON_KEY) is missing.';
  if (supabaseAnonKey.startsWith('sb_secret_')) {
    return 'Invalid Key Type: VITE_SUPABASE_ANON_KEY is set to a secret key (sb_secret_...). Please use your Supabase Publishable / Anon public key (starts with "eyJhbGci...").';
  }
  if (!isSupabaseConfigured()) {
    return 'Invalid Supabase Key: VITE_SUPABASE_ANON_KEY is malformed. It must be a valid Supabase anon JWT ("eyJhbGci...").';
  }
  return null;
};

// Create the Supabase client with fallback safe dummy credentials if not yet set
export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured() ? supabaseUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured() ? supabaseAnonKey : 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'grandmaster_ai_auth_token',
    },
  }
);

export interface UserProfile {
  id: string;
  username: string;
  avatar_url: string | null;
  chessboard_settings?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
}
