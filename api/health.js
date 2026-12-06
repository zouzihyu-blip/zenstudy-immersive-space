const { ensureSchema, sendJson, handleError, getConnectionString } = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
  }

  try {
    const db = await ensureSchema();
    await db.query('SELECT 1');
    const conn = getConnectionString();
    const provider = conn.includes('neon.tech')
      ? 'Neon PostgreSQL'
      : conn.includes('supabase')
        ? 'Supabase PostgreSQL'
        : 'Cloud PostgreSQL';

    return sendJson(res, 200, {
      ok: true,
      connected: true,
      provider,
      timestamp: Date.now()
    });
  } catch (err) {
    return handleError(res, err);
  }
};
