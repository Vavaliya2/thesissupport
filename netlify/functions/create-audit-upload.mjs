import { randomUUID } from 'node:crypto';
import { getSupabase, json, assertSameOrigin, claimAuditSlot, auditEnabled, auditConfigurationIssues, verifyTurnstile, cleanupExpiredAuditData, MAX_FILE_BYTES } from './lib/security.mjs';

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Use POST to prepare an upload.' });
  try {
    const env = event.environment || process.env;
    assertSameOrigin(event);
    if (!auditEnabled(env)) {
      const issues = auditConfigurationIssues(env);
      console.error('create-audit-upload: service unavailable; configuration issues:', issues.join(', '));
      return json(503, { error: `The audit service is not ready. Missing or disabled server configuration: ${issues.join(', ')}.` });
    }
    let body;
    try { body = JSON.parse(event.body || '{}'); } catch { return json(400, { error: 'Invalid upload request.' }); }
    const filename = String(body.filename || '').slice(0, 220);
    const size = Number(body.size);
    const extension = filename.toLowerCase().endsWith('.pdf') ? 'pdf' : filename.toLowerCase().endsWith('.docx') ? 'docx' : '';
    const expectedMime = extension === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    if (!extension) return json(400, { error: 'Only PDF and DOCX files are accepted.' });
    if (!Number.isFinite(size) || size < 1 || size > MAX_FILE_BYTES) return json(400, { error: 'The file must be between 1 byte and 10 MB.' });
    if (body.mimeType !== expectedMime) return json(400, { error: 'The file type does not match the selected extension. Please choose a standard PDF or DOCX file.' });
    const { supabase, url, bucket } = getSupabase(env);
    try { await claimAuditSlot(supabase, event, 'upload', 20, env); }
    catch (err) { return json(err.message.includes('Daily audit limit') ? 429 : 503, { error: err.message }); }
    await verifyTurnstile(body.turnstileToken, event, env);
    await cleanupExpiredAuditData(supabase, bucket);
    const path = `incoming/${Date.now()}-${randomUUID()}.${extension}`;
    const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path, { upsert: false });
    if (error || !data?.token) {
      console.error('create-audit-upload: signed upload URL could not be created', error?.statusCode || error?.name || 'unknown');
      return json(503, { error: 'A private upload could not be prepared. Please try again later.' });
    }
    let signedUrl = data.signedUrl;
    if (!signedUrl) signedUrl = `${url.replace(/\/$/, '')}/storage/v1/object/upload/sign/${path.split('/').map(encodeURIComponent).join('/')}?token=${encodeURIComponent(data.token)}`;
    else if (signedUrl.startsWith('/')) signedUrl = `${url.replace(/\/$/, '')}/storage/v1${signedUrl}`;
    return json(200, { path, token: data.token, signedUrl, anonKey: env.SUPABASE_ANON_KEY, mimeType: expectedMime });
  } catch (err) {
    console.error('create-audit-upload:', err.name || 'Error', err.message || 'request failed');
    return json(400, { error: err.message || 'The upload request could not be prepared.' });
  }
};
