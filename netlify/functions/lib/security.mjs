import { createHash, createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

function isLegacyServiceRoleKey(key) {
  if (typeof key !== 'string') return false;
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

function isServerAdminKey(key) {
  return typeof key === 'string' && (key.startsWith('sb_secret_') || isLegacyServiceRoleKey(key));
}

function envValues(env) {
  return env || process.env;
}

function getServerAdminKey(env) {
  const e = envValues(env);
  // Prefer a valid modern secret key; otherwise accept a valid legacy service_role JWT.
  // Never let an unrelated/publishable value shadow a valid server-side key in the other variable.
  return [e.SUPABASE_SECRET_KEY, e.SUPABASE_SERVICE_ROLE_KEY].find(isServerAdminKey) || null;
}

export function getSupabase(env) {
  const e = envValues(env);
  const url = e.SUPABASE_URL;
  const key = getServerAdminKey(e);
  const bucket = e.SUPABASE_BUCKET || 'thesis-audits';
  if (!url || !key) {
    throw new Error('Private storage needs a Supabase server-side secret key, not a publishable key.');
  }
  return { supabase: createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }), url, bucket };
}

export function json(statusCode, payload) {
  return { statusCode, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, body: JSON.stringify(payload) };
}

export function assertSameOrigin(event) {
  const origin = event.headers?.origin;
  const host = event.headers?.host;
  // CLI previews and scheduled requests may omit Origin; browser submissions should be same-origin.
  if (!origin) return;
  try {
    if (new URL(origin).host !== host) throw new Error('This endpoint only accepts requests from this website.');
  } catch (error) {
    if (error.message === 'This endpoint only accepts requests from this website.') throw error;
    throw new Error('The request origin could not be validated.');
  }
}

export async function claimAuditSlot(supabase, event, purpose, limit, env) {
  const salt = envValues(env).AUDIT_RATE_SALT;
  if (!salt) throw new Error('Rate-limit protection is not configured.');
  const forwarded = event.headers?.['cf-connecting-ip'] || event.headers?.['x-nf-client-connection-ip'] || event.headers?.['x-forwarded-for'] || '';
  const ip = String(forwarded).split(',')[0].trim() || 'unknown-client';
  const keyHash = createHmac('sha256', salt).update(`${purpose}:${ip}`).digest('hex');
  const { data, error } = await supabase.rpc('claim_audit_slot', {
    p_key_hash: keyHash,
    p_limit: limit,
    p_window_seconds: 86400
  });
  if (error) throw new Error('Rate-limit protection could not be checked. Please try again later.');
  if (data !== true) throw new Error('Daily audit limit reached from this connection. Please try again tomorrow or contact us for help.');
}

export async function verifyTurnstile(token, event, env) {
  const secret = envValues(env).TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error('Anti-abuse verification is not configured.');
  if (typeof token !== 'string' || token.length < 10 || token.length > 4096) {
    throw new Error('Complete the security check and try again.');
  }
  const form = new URLSearchParams({ secret, response: token });
  const remoteIp = String(event.headers?.['cf-connecting-ip'] || event.headers?.['x-nf-client-connection-ip'] || '').trim();
  if (remoteIp) form.set('remoteip', remoteIp);
  let response;
  try {
    response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(5000)
    });
  } catch {
    throw new Error('The security check could not be verified. Please try again.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) throw new Error('The security check expired or could not be verified. Please try again.');
  const expectedHost = String(event.headers?.host || '').split(':')[0].toLowerCase();
  if (expectedHost && result.hostname && String(result.hostname).toLowerCase() !== expectedHost) {
    throw new Error('The security check was issued for a different website. Please reload and try again.');
  }
  if (result.action && result.action !== 'thesis_audit_upload') {
    throw new Error('The security check could not be verified for this action. Please try again.');
  }
}

const REQUIRED_AUDIT_ENV = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'AUDIT_RATE_SALT',
  'TURNSTILE_SECRET_KEY'
];

export function auditConfigurationIssues(env) {
  const e = envValues(env);
  const missing = REQUIRED_AUDIT_ENV.filter(name => !e[name]);
  if (!e.AI && !e.OPENAI_API_KEY) missing.push('Cloudflare Workers AI binding AI (or OPENAI_API_KEY for Netlify fallback)');
  if (!getServerAdminKey(e)) {
    const anyKeyConfigured = Boolean(e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY);
    missing.push(anyKeyConfigured
      ? 'a valid Supabase server-side secret key (SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY); publishable keys are not accepted'
      : 'SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY)');
  }
  if (e.THESIS_AUDIT_DISABLED === 'true') {
    missing.unshift('THESIS_AUDIT_DISABLED=true (service paused)');
  }
  return missing;
}

export function auditEnabled(env) {
  return auditConfigurationIssues(env).length === 0;
}

export async function cleanupExpiredAuditData(supabase, bucket, maxDeletes = 100) {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  let offset = 0;
  let deleted = 0;
  try {
    while (deleted < maxDeletes) {
      const { data, error } = await supabase.storage.from(bucket).list('incoming', {
        limit: 100,
        offset,
        sortBy: { column: 'created_at', order: 'asc' }
      });
      if (error) throw error;
      const objects = data || [];
      const expired = objects.filter(item => {
        const created = Date.parse(item.created_at || item.updated_at || '');
        return item.name && Number.isFinite(created) && created < cutoff;
      }).slice(0, maxDeletes - deleted).map(item => `incoming/${item.name}`);
      if (expired.length) {
        const { error: deleteError } = await supabase.storage.from(bucket).remove(expired);
        if (deleteError) throw deleteError;
        deleted += expired.length;
        if (deleted >= maxDeletes) break;
        // Deletion shifts page offsets, so inspect the same offset again.
        continue;
      }
      if (objects.length < 100) break;
      offset += objects.length;
    }
    const quoteCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const { error: quoteError } = await supabase.from('quote_requests').delete().lt('created_at', quoteCutoff);
    if (quoteError) throw quoteError;
    const rateCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const { error: rateError } = await supabase.from('thesis_audit_rate_limits').delete().lt('updated_at', rateCutoff);
    if (rateError) throw rateError;
    if (deleted) console.log(`audit cleanup: removed ${deleted} expired upload(s)`);
  } catch (error) {
    // Cleanup should not prevent a valid audit from proceeding. A later request retries it.
    console.warn('audit cleanup did not complete', error?.name || 'Error');
  }
}

export function getClientIpFingerprint(event, env) {
  const salt = envValues(env).AUDIT_RATE_SALT || 'unset';
  const ip = String(event.headers?.['cf-connecting-ip'] || event.headers?.['x-nf-client-connection-ip'] || event.headers?.['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 16);
}
