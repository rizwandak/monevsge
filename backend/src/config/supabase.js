import { createClient } from '@supabase/supabase-js';
import { env } from './environment.js';

const hasSupabaseConfig = Boolean(env.supabaseUrl && env.supabaseAnonKey);

// Circuit breaker agar koneksi Supabase yang sedang pause / timeout tidak menahan request 10-30 detik
let circuitOpenUntil = 0;
const CONNECT_TIMEOUT_MS = 2200;
const CIRCUIT_COOLDOWN_MS = 60_000;

export const isSupabaseCircuitOpen = () => Date.now() < circuitOpenUntil;

export const tripSupabaseCircuit = () => {
  circuitOpenUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
};

const fastFetch = async (url, options = {}) => {
  if (Date.now() < circuitOpenUntil) {
    const fastErr = new Error('SUPABASE_UNREACHABLE_FAST');
    fastErr.code = 'SUPABASE_UNREACHABLE_FAST';
    throw fastErr;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONNECT_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return res;
  } catch (err) {
    tripSupabaseCircuit();
    const wrapped = new Error('SUPABASE_UNREACHABLE');
    wrapped.code = 'SUPABASE_UNREACHABLE';
    wrapped.cause = err;
    throw wrapped;
  } finally {
    clearTimeout(timer);
  }
};

export const isSupabaseConnectivityError = (err) => {
  if (!err) return false;
  const msg = String(err.message || err.details || '');
  return (
    err.code === 'SUPABASE_UNREACHABLE' ||
    err.code === 'SUPABASE_UNREACHABLE_FAST' ||
    msg.includes('SUPABASE_UNREACHABLE') ||
    msg.includes('fetch failed') ||
    msg.includes('AbortError') ||
    msg.includes('ConnectTimeoutError') ||
    msg.includes('ENOTFOUND') ||
    msg.includes('ECONNREFUSED')
  );
};

export const supabase = hasSupabaseConfig
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false },
      global: { fetch: fastFetch },
    })
  : null;

export const supabaseAdmin =
  hasSupabaseConfig && env.supabaseServiceRoleKey
    ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: fastFetch },
      })
    : null;
