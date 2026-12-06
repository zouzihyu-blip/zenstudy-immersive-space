const { ensureSchema, parseBody, sendJson, handleError } = require('./_db');

function mapScene(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    thumbnail: row.thumbnail,
    backgroundUrl: row.background_url,
    isCustom: true,
    theme: row.theme,
    createdAt: Number(row.created_at)
  };
}

module.exports = async function handler(req, res) {
  try {
    const db = await ensureSchema();

    if (req.method === 'GET') {
      const result = await db.query(
        'SELECT id, name, category, thumbnail, background_url, theme, created_at FROM zen_custom_scenes ORDER BY created_at ASC'
      );
      return sendJson(res, 200, { ok: true, scenes: result.rows.map(mapScene) });
    }

    if (req.method === 'POST') {
      const body = parseBody(req);
      const name = (body.name || '').trim();
      const backgroundUrl = (body.backgroundUrl || '').trim();
      if (!name || !backgroundUrl) {
        return sendJson(res, 400, { ok: false, error: '場景名稱與圖片網址為必填' });
      }
      if (!/^https?:\/\//i.test(backgroundUrl)) {
        return sendJson(res, 400, { ok: false, error: '請輸入有效的 http:// 或 https:// 圖片網址' });
      }

      const id = body.id || 'custom-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      const category = (body.category || '個人自訂').trim().slice(0, 20) || '個人自訂';
      const theme = body.theme || 'warm';
      const createdAt = Date.now();

      const result = await db.query(
        `INSERT INTO zen_custom_scenes (id, name, category, thumbnail, background_url, theme, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, name, category, thumbnail, background_url, theme, created_at`,
        [id, name, category, backgroundUrl, backgroundUrl, theme, createdAt]
      );
      return sendJson(res, 201, { ok: true, scene: mapScene(result.rows[0]) });
    }

    if (req.method === 'DELETE') {
      const body = parseBody(req);
      const id = (req.query?.id || body.id || '').trim();
      if (!id) {
        return sendJson(res, 400, { ok: false, error: '缺少場景 ID' });
      }
      const result = await db.query('DELETE FROM zen_custom_scenes WHERE id = $1 RETURNING id', [id]);
      if (result.rowCount === 0) {
        return sendJson(res, 404, { ok: false, error: '找不到該自訂場景' });
      }
      return sendJson(res, 200, { ok: true, deletedId: id });
    }

    return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
  } catch (err) {
    return handleError(res, err);
  }
};
