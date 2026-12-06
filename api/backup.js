const { ensureSchema, parseBody, sendJson, handleError } = require('./_db');

module.exports = async function handler(req, res) {
  try {
    const db = await ensureSchema();

    if (req.method === 'POST') {
      const data = parseBody(req);
      let importedCount = 0;

      if (Array.isArray(data.tasks)) {
        for (const t of data.tasks) {
          if (!t || !t.id || !t.title) continue;
          await db.query(
            `INSERT INTO zen_tasks (id, title, estimated, completed, tag, done, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (id) DO UPDATE SET
               title = EXCLUDED.title,
               estimated = EXCLUDED.estimated,
               completed = EXCLUDED.completed,
               tag = EXCLUDED.tag,
               done = EXCLUDED.done`,
            [
              String(t.id),
              String(t.title),
              Number(t.estimated) || 1,
              Number(t.completed) || 0,
              String(t.tag || '專案'),
              Boolean(t.done),
              Number(t.createdAt) || Date.now()
            ]
          );
          importedCount++;
        }
      }

      if (Array.isArray(data.notes)) {
        for (const n of data.notes) {
          if (!n || !n.id) continue;
          await db.query(
            `INSERT INTO zen_notes (id, title, content, color, updated_at)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (id) DO UPDATE SET
               title = EXCLUDED.title,
               content = EXCLUDED.content,
               color = EXCLUDED.color,
               updated_at = EXCLUDED.updated_at`,
            [
              String(n.id),
              String(n.title || '無標題便箋'),
              String(n.content || ''),
              ['amber', 'sage', 'sky', 'rose'].includes(n.color) ? n.color : 'amber',
              Number(n.updatedAt) || Date.now()
            ]
          );
          importedCount++;
        }
      }

      if (Array.isArray(data.customScenes)) {
        for (const s of data.customScenes) {
          if (!s || !s.id || !s.name || !s.backgroundUrl) continue;
          await db.query(
            `INSERT INTO zen_custom_scenes (id, name, category, thumbnail, background_url, theme, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (id) DO UPDATE SET
               name = EXCLUDED.name,
               category = EXCLUDED.category,
               thumbnail = EXCLUDED.thumbnail,
               background_url = EXCLUDED.background_url`,
            [
              String(s.id),
              String(s.name),
              String(s.category || '個人自訂'),
              String(s.thumbnail || s.backgroundUrl),
              String(s.backgroundUrl),
              String(s.theme || 'warm'),
              Number(s.createdAt) || Date.now()
            ]
          );
          importedCount++;
        }
      }

      if (Array.isArray(data.history)) {
        for (const h of data.history) {
          if (!h || !h.id) continue;
          await db.query(
            `INSERT INTO zen_history (id, timestamp, date_str, time_str, mode, duration_minutes, task_id, task_title)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT (id) DO NOTHING`,
            [
              String(h.id),
              Number(h.timestamp) || Date.now(),
              String(h.dateStr || ''),
              String(h.timeStr || ''),
              String(h.mode || 'pomodoro'),
              Number(h.durationMinutes) || 25,
              h.taskId ? String(h.taskId) : null,
              String(h.taskTitle || '自主學習')
            ]
          );
          importedCount++;
        }
      }

      return sendJson(res, 200, { ok: true, importedCount });
    }

    return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
  } catch (err) {
    return handleError(res, err);
  }
};
