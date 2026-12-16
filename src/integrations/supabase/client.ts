import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error(
    `Missing Supabase environment variables. ` +
    `Make sure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are set in your .env file.`
  );
}

/**
 * New-style Supabase publishable keys (sb_publishable_...) are opaque strings,
 * not JWTs. They must be sent as the "apikey" header only — NOT as
 * "Authorization: Bearer ..." — otherwise Supabase rejects them with 401.
 */
function isNewStyleKey(key: string): boolean {
  return key.startsWith('sb_publishable_') || key.startsWith('sb_secret_');
}

function createSupabaseFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== 'undefined' && input instanceof Request
        ? input.headers
        : undefined
    );
    if (init?.headers) {
      new Headers(init.headers as HeadersInit).forEach((v, k) => headers.set(k, v));
    }
    // For new-style keys: remove the Bearer Authorization header
    // and send the key only via the apikey header (already set by supabase-js)
    if (isNewStyleKey(key) && headers.get('Authorization') === `Bearer ${key}`) {
      headers.delete('Authorization');
    }
    headers.set('apikey', key);
    return fetch(input, { ...init, headers });
  };
}

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
  global: {
    fetch: createSupabaseFetch(SUPABASE_KEY),
  },
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
