/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
// Check for dedicated service role key or secret key
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  (process.env.VITE_SUPABASE_ANON_KEY?.startsWith('sb_secret_') ? process.env.VITE_SUPABASE_ANON_KEY : '');
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '';

export const isServerSupabaseConfigured = (): boolean => {
  return (
    Boolean(supabaseUrl) &&
    Boolean(supabaseServiceKey) &&
    !supabaseUrl.includes('placeholder') &&
    !supabaseServiceKey.includes('placeholder') &&
    !supabaseServiceKey.includes('your-supabase-service-role-key')
  );
};

// Admin client with service role key (bypasses RLS for system operations)
export const supabaseAdmin: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseServiceKey || 'placeholder-service-key',
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

// User-scoped Supabase client that respects RLS policies for a given JWT
export const createUserSupabaseClient = (accessToken: string): SupabaseClient => {
  return createClient(
    supabaseUrl || 'https://placeholder.supabase.co',
    supabaseAnonKey || 'placeholder-anon-key',
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    }
  );
};
