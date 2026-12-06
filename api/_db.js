const { Pool } = require('pg');

let pool = null;
let schemaPromise = null;

function getConnectionString() {
  return (
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.NEON_DATABASE_URL ||
    process.env.STORAGE_POSTGRES_URL ||
    ''
  ).trim();
}

function getPool() {
  const connectionString = getConnectionString();
  if (!connectionString) {
    const err = new Error('尚未設定雲端資料庫連線（缺少 DATABASE_URL / POSTGRES_URL 環境變數）。');
    err.statusCode = 503;
    throw err;
  }

  if (!pool) {
    const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    pool = new Pool({
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    });
  }
  return pool;
}

async function ensureSchema() {
  const db = getPool();
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS zen_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS zen_tasks (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          estimated INTEGER NOT NULL DEFAULT 1,
          completed INTEGER NOT NULL DEFAULT 0,
          tag TEXT NOT NULL DEFAULT '專案',
          done BOOLEAN NOT NULL DEFAULT FALSE,
          created_at BIGINT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS zen_notes (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          content TEXT NOT NULL DEFAULT '',
          color TEXT NOT NULL DEFAULT 'amber',
          updated_at BIGINT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS zen_custom_scenes (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT '個人自訂',
          thumbnail TEXT NOT NULL,
          background_url TEXT NOT NULL,
          theme TEXT NOT NULL DEFAULT 'warm',
          created_at BIGINT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS zen_history (
          id TEXT PRIMARY KEY,
          timestamp BIGINT NOT NULL,
          date_str TEXT NOT NULL,
          time_str TEXT NOT NULL,
          mode TEXT NOT NULL DEFAULT 'pomodoro',
          duration_minutes INTEGER NOT NULL DEFAULT 25,
          task_id TEXT,
          task_title TEXT NOT NULL
        );
      `);

      // Seed initial showcase data once only if the database has never been initialized
      const seedRes = await db.query(
        `INSERT INTO zen_meta (key, value) VALUES ('seeded_v1', '1') ON CONFLICT (key) DO NOTHING RETURNING key`
      );

      if (seedRes.rowCount > 0) {
        const now = Date.now();
        const taskCountRes = await db.query('SELECT COUNT(*)::int AS cnt FROM zen_tasks');
        if (taskCountRes.rows[0].cnt === 0) {
          await db.query(
            `INSERT INTO zen_tasks (id, title, estimated, completed, tag, done, created_at) VALUES
             ($1, $2, 3, 1, '課程', FALSE, $3),
             ($4, $5, 2, 0, '專案', FALSE, $6),
             ($7, $8, 1, 1, '日常', TRUE, $9)
             ON CONFLICT (id) DO NOTHING`,
            [
              'task-1', '閱讀商業設計概論第三章', now - 86400000,
              'task-2', '準備期末專案簡報投影片大綱', now - 36000000,
              'task-3', '整理本週專注筆記與靈感便箋', now - 7200000
            ]
          );
        }

        const noteCountRes = await db.query('SELECT COUNT(*)::int AS cnt FROM zen_notes');
        if (noteCountRes.rows[0].cnt === 0) {
          await db.query(
            `INSERT INTO zen_notes (id, title, content, color, updated_at) VALUES
             ($1, $2, $3, 'amber', $4),
             ($5, $6, $7, 'sage', $8)
             ON CONFLICT (id) DO NOTHING`,
            [
              'note-1',
              '專注空間美學反思',
              '打造沉浸式體驗的關鍵在於：\n1. 視覺留白與適度暗色調，減少螢幕發光刺激\n2. 自然環境音的層次疊加（如：小雨 + 遠處壁爐）\n3. 即時記錄靈感，不打斷目前的思緒流。',
              now - 3600000,
              'note-2',
              '期末 Demo 驗證清單',
              '✓ 檢查 8 款預設場景切換流暢度\n✓ 測試 Web Audio 白噪音混音\n✓ 驗證番茄鐘、倒數計時與碼表模式\n✓ 確保任務、便箋、自訂場景與專注紀錄即時保存於雲端資料庫',
              now - 7200000
            ]
          );
        }
      }
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }

  await schemaPromise;
  return db;
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function handleError(res, err) {
  const status = err.statusCode || 500;
  console.error('[ZenStudy API Error]', err);
  sendJson(res, status, {
    ok: false,
    error: err.message || '雲端資料庫存取失敗'
  });
}

module.exports = {
  ensureSchema,
  parseBody,
  sendJson,
  handleError,
  getConnectionString
};
