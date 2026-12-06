const { ensureSchema, parseBody, sendJson, handleError } = require('./_db');

function mapTask(row) {
  return {
    id: row.id,
    title: row.title,
    estimated: Number(row.estimated) || 1,
    completed: Number(row.completed) || 0,
    tag: row.tag,
    done: Boolean(row.done),
    createdAt: Number(row.created_at)
  };
}

module.exports = async function handler(req, res) {
  try {
    const db = await ensureSchema();

    if (req.method === 'GET') {
      const result = await db.query(
        'SELECT id, title, estimated, completed, tag, done, created_at FROM zen_tasks ORDER BY created_at DESC'
      );
      return sendJson(res, 200, { ok: true, tasks: result.rows.map(mapTask) });
    }

    if (req.method === 'POST') {
      const body = parseBody(req);
      const title = (body.title || '').trim();
      if (!title) {
        return sendJson(res, 400, { ok: false, error: '任務名稱不能為空' });
      }
      const id = body.id || 'task-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      const estimated = Math.max(1, Math.min(20, parseInt(body.estimated, 10) || 1));
      const tag = (body.tag || '專案').trim().slice(0, 20) || '專案';
      const createdAt = Date.now();

      const result = await db.query(
        `INSERT INTO zen_tasks (id, title, estimated, completed, tag, done, created_at)
         VALUES ($1, $2, $3, 0, $4, FALSE, $5)
         RETURNING id, title, estimated, completed, tag, done, created_at`,
        [id, title, estimated, tag, createdAt]
      );
      return sendJson(res, 201, { ok: true, task: mapTask(result.rows[0]) });
    }

    if (req.method === 'PATCH') {
      const body = parseBody(req);
      const id = (body.id || '').trim();
      if (!id) {
        return sendJson(res, 400, { ok: false, error: '缺少任務 ID' });
      }

      if (body.incrementPomodoro) {
        const result = await db.query(
          `UPDATE zen_tasks SET completed = completed + 1 WHERE id = $1
           RETURNING id, title, estimated, completed, tag, done, created_at`,
          [id]
        );
        if (result.rowCount === 0) {
          return sendJson(res, 404, { ok: false, error: '找不到該任務' });
        }
        return sendJson(res, 200, { ok: true, task: mapTask(result.rows[0]) });
      }

      const existing = await db.query(
        'SELECT id, title, estimated, completed, tag, done, created_at FROM zen_tasks WHERE id = $1',
        [id]
      );
      if (existing.rowCount === 0) {
        return sendJson(res, 404, { ok: false, error: '找不到該任務' });
      }
      const cur = existing.rows[0];
      const nextTitle = body.title !== undefined ? String(body.title).trim() : cur.title;
      if (!nextTitle) {
        return sendJson(res, 400, { ok: false, error: '任務名稱不能為空' });
      }
      const nextEstimated = body.estimated !== undefined ? Math.max(1, Math.min(20, parseInt(body.estimated, 10) || 1)) : cur.estimated;
      const nextCompleted = body.completed !== undefined ? Math.max(0, parseInt(body.completed, 10) || 0) : cur.completed;
      const nextTag = body.tag !== undefined ? (String(body.tag).trim().slice(0, 20) || '專案') : cur.tag;
      const nextDone = body.done !== undefined ? Boolean(body.done) : cur.done;

      const result = await db.query(
        `UPDATE zen_tasks
         SET title = $2, estimated = $3, completed = $4, tag = $5, done = $6
         WHERE id = $1
         RETURNING id, title, estimated, completed, tag, done, created_at`,
        [id, nextTitle, nextEstimated, nextCompleted, nextTag, nextDone]
      );
      return sendJson(res, 200, { ok: true, task: mapTask(result.rows[0]) });
    }

    if (req.method === 'DELETE') {
      const body = parseBody(req);
      const id = (req.query?.id || body.id || '').trim();
      if (!id) {
        return sendJson(res, 400, { ok: false, error: '缺少任務 ID' });
      }
      const result = await db.query('DELETE FROM zen_tasks WHERE id = $1 RETURNING id', [id]);
      if (result.rowCount === 0) {
        return sendJson(res, 404, { ok: false, error: '找不到該任務' });
      }
      return sendJson(res, 200, { ok: true, deletedId: id });
    }

    return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
  } catch (err) {
    return handleError(res, err);
  }
};
