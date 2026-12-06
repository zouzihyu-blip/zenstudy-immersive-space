const { ensureSchema, parseBody, sendJson, handleError } = require('./_db');

function mapNote(row) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    color: row.color,
    updatedAt: Number(row.updated_at)
  };
}

module.exports = async function handler(req, res) {
  try {
    const db = await ensureSchema();

    if (req.method === 'GET') {
      const result = await db.query(
        'SELECT id, title, content, color, updated_at FROM zen_notes ORDER BY updated_at DESC'
      );
      return sendJson(res, 200, { ok: true, notes: result.rows.map(mapNote) });
    }

    if (req.method === 'POST') {
      const body = parseBody(req);
      const id = body.id || 'note-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      const title = (body.title !== undefined ? String(body.title) : '新便箋').trim() || '無標題便箋';
      const content = body.content !== undefined ? String(body.content) : '';
      const color = ['amber', 'sage', 'sky', 'rose'].includes(body.color) ? body.color : 'amber';
      const updatedAt = Date.now();

      const result = await db.query(
        `INSERT INTO zen_notes (id, title, content, color, updated_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, title, content, color, updated_at`,
        [id, title, content, color, updatedAt]
      );
      return sendJson(res, 201, { ok: true, note: mapNote(result.rows[0]) });
    }

    if (req.method === 'PATCH') {
      const body = parseBody(req);
      const id = (body.id || '').trim();
      if (!id) {
        return sendJson(res, 400, { ok: false, error: '缺少便箋 ID' });
      }

      const existing = await db.query(
        'SELECT id, title, content, color, updated_at FROM zen_notes WHERE id = $1',
        [id]
      );
      if (existing.rowCount === 0) {
        return sendJson(res, 404, { ok: false, error: '找不到該便箋' });
      }
      const cur = existing.rows[0];
      const nextTitle = body.title !== undefined ? (String(body.title).trim() || '無標題便箋') : cur.title;
      const nextContent = body.content !== undefined ? String(body.content) : cur.content;
      const nextColor = ['amber', 'sage', 'sky', 'rose'].includes(body.color) ? body.color : cur.color;
      const updatedAt = Date.now();

      const result = await db.query(
        `UPDATE zen_notes
         SET title = $2, content = $3, color = $4, updated_at = $5
         WHERE id = $1
         RETURNING id, title, content, color, updated_at`,
        [id, nextTitle, nextContent, nextColor, updatedAt]
      );
      return sendJson(res, 200, { ok: true, note: mapNote(result.rows[0]) });
    }

    if (req.method === 'DELETE') {
      const body = parseBody(req);
      const id = (req.query?.id || body.id || '').trim();
      if (!id) {
        return sendJson(res, 400, { ok: false, error: '缺少便箋 ID' });
      }
      const result = await db.query('DELETE FROM zen_notes WHERE id = $1 RETURNING id', [id]);
      if (result.rowCount === 0) {
        return sendJson(res, 404, { ok: false, error: '找不到該便箋' });
      }
      return sendJson(res, 200, { ok: true, deletedId: id });
    }

    return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
  } catch (err) {
    return handleError(res, err);
  }
};
