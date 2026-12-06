const { ensureSchema, parseBody, sendJson, handleError } = require('./_db');

function mapHistory(row) {
  return {
    id: row.id,
    timestamp: Number(row.timestamp),
    dateStr: row.date_str,
    timeStr: row.time_str,
    mode: row.mode,
    durationMinutes: Number(row.duration_minutes) || 0,
    taskId: row.task_id,
    taskTitle: row.task_title
  };
}

module.exports = async function handler(req, res) {
  try {
    const db = await ensureSchema();

    if (req.method === 'GET') {
      const result = await db.query(
        'SELECT id, timestamp, date_str, time_str, mode, duration_minutes, task_id, task_title FROM zen_history ORDER BY timestamp DESC'
      );
      return sendJson(res, 200, { ok: true, history: result.rows.map(mapHistory) });
    }

    if (req.method === 'POST') {
      const body = parseBody(req);
      const now = Date.now();
      const id = body.id || 'rec-' + now + '-' + Math.random().toString(36).slice(2, 6);
      const mode = body.mode || 'pomodoro';
      const durationMinutes = Math.max(1, parseInt(body.durationMinutes, 10) || 25);
      const taskId = body.taskId || null;
      const taskTitle = (body.taskTitle || '自由自主學習').trim();
      const dateObj = new Date(now);
      const dateStr = body.dateStr || dateObj.toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei' });
      const timeStr = body.timeStr || dateObj.toLocaleTimeString('zh-TW', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit' });

      const result = await db.query(
        `INSERT INTO zen_history (id, timestamp, date_str, time_str, mode, duration_minutes, task_id, task_title)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, timestamp, date_str, time_str, mode, duration_minutes, task_id, task_title`,
        [id, now, dateStr, timeStr, mode, durationMinutes, taskId, taskTitle]
      );
      return sendJson(res, 201, { ok: true, record: mapHistory(result.rows[0]) });
    }

    if (req.method === 'DELETE') {
      const body = parseBody(req);
      if (req.query?.all === '1' || body.all === true) {
        await db.query('DELETE FROM zen_history');
        return sendJson(res, 200, { ok: true, cleared: true });
      }
      const id = (req.query?.id || body.id || '').trim();
      if (!id) {
        return sendJson(res, 400, { ok: false, error: '缺少紀錄 ID' });
      }
      const result = await db.query('DELETE FROM zen_history WHERE id = $1 RETURNING id', [id]);
      if (result.rowCount === 0) {
        return sendJson(res, 404, { ok: false, error: '找不到該筆紀錄' });
      }
      return sendJson(res, 200, { ok: true, deletedId: id });
    }

    return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
  } catch (err) {
    return handleError(res, err);
  }
};
