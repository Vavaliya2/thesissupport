import { getSupabase } from './lib/security.mjs';

// Schedule is configured in netlify.toml. It removes abandoned uploads that were never audited.
export const handler = async () => {
  if (process.env.THESIS_AUDIT_ENABLED !== 'true') return { statusCode: 200, body: 'Audit service disabled; no cleanup needed.' };
  try {
    const { supabase, bucket } = getSupabase();
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    let offset = 0;
    let deleted = 0;
    while (true) {
      const { data, error } = await supabase.storage.from(bucket).list('incoming', {
        limit: 100, offset, sortBy: { column: 'created_at', order: 'asc' }
      });
      if (error) throw error;
      const objects = data || [];
      const expired = objects.filter(item => {
        const created = Date.parse(item.created_at || item.updated_at || '');
        return Number.isFinite(created) && created < cutoff;
      }).map(item => `incoming/${item.name}`);
      if (expired.length) {
        const { error: deleteError } = await supabase.storage.from(bucket).remove(expired);
        if (deleteError) throw deleteError;
        deleted += expired.length;
        // Deleting entries shifts page offsets; inspect the same offset again.
        continue;
      }
      if (objects.length < 100) break;
      offset += objects.length;
    }
    const rateCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const { error: rateError } = await supabase.from('thesis_audit_rate_limits').delete().lt('updated_at', rateCutoff);
    if (rateError) throw rateError;
    console.log(`cleanup-expired-audits: deleted ${deleted} expired upload(s) and removed old rate-limit records`);
    return { statusCode: 200, body: `Deleted ${deleted} expired audit upload(s).` };
  } catch (err) {
    console.error('cleanup-expired-audits:', err.name || 'Error');
    return { statusCode: 500, body: 'Audit cleanup failed.' };
  }
};
