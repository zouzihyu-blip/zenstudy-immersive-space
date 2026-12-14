# AI 開發紀錄（二）：Vercel 上線部署、Neon 雲端資料庫整合與跨瀏覽器驗收

> **專題名稱**：ZenStudy 澄境 · 單人沉浸式讀書空間  
> **課程**：自然科學與人工智慧（CD000A 第 17 組）  
> **組員**：鄒粢伃、謝芸榛  
> **正式網址**：https://zenstudy-immersive-space.vercel.app  
> **使用 AI 工具**：Antigravity Agent  
> **說明**：本紀錄為專案第二階段升級（雲端資料庫 CRUD 與跨瀏覽器驗證）之去敏開發紀錄，已移除所有認證金鑰與個人隱私資訊。

---

## 第一階段：對照評分新規（v1.3）進行架構重構

### 需求檢視與問題識別
檢查課程最新指南（v1.3）後發現：
1. 原本的「待辦目標」、「隨手便箋」、「自訂場景」與「專注紀錄」皆儲存在瀏覽器本機 `localStorage`。
2. 依新規範，**共用資料不可只存本機**，必須接上雲端資料庫（如 Neon 或 Supabase），並通過正式網址的**跨瀏覽器新增、讀取、編輯、刪除與重整驗證**；且讀寫失敗時必須明確顯示錯誤，不可偷偷改存本機或假裝成功。

### AI Agent 與組員共同架構設計
1. **調整 `vercel.json` 與 `package.json`**
   - 移除舊版 `@vercel/static` 強制靜態路由設定，使 Vercel 自動辨識並執行 `/api/*.js` Node.js Serverless Functions。
   - 在 `package.json` 新增 PostgreSQL 驅動套件 `pg`。
2. **建置 6 支 Vercel Serverless API（`api/` 目錄）**
   - `api/_db.js`：讀取環境變數 `POSTGRES_URL` / `DATABASE_URL`，於首次請求自動建立 `zen_tasks`、`zen_notes`、`zen_custom_scenes`、`zen_history` 與一次性初始化標記 `zen_meta`（確保重整或重啟絕不覆寫既有資料）。
   - `api/health.js`：檢查雲端資料庫連線狀態與供應商名稱（Neon PostgreSQL）。
   - `api/tasks.js`、`api/notes.js`、`api/scenes.js`、`api/history.js`、`api/backup.js`：實作完整 RESTful `GET` / `POST` / `PATCH` / `DELETE` 接口。
3. **重寫前端同步模組（`js/storage.js`、`js/app.js`）**
   - 將四大共用資料全面改以 `fetch('/api/...')` 直接讀寫雲端資料庫；`localStorage` 僅保留背景亮度、模糊度與番茄鐘分鐘數等個人偏好。
   - 新增左上角雲端連線狀態燈（`#cloud-status-pill`）與抽屜內錯誤橫幅（`.cloud-error-banner`），在任務列補上 **✏️ 行內編輯功能** 以便完整執行 CRUD 編輯操作。

---

## 第二階段：Vercel 部署與雲端資料庫串接除錯

1. **首次部署檢查**：
   推送程式碼至 GitHub 並於 Vercel 部署後，立即測試 `https://zenstudy-immersive-space.vercel.app/api/health`。
   - **當時回傳**：HTTP `503` — `{"ok":false,"error":"尚未設定雲端資料庫連線（缺少 DATABASE_URL / POSTGRES_URL 環境變數）。"}`
   - **確認事項**：Serverless API 已正常運作，且嚴格遵守「未連雲端時明確顯示錯誤、不假裝成功」原則。
2. **串接 Neon PostgreSQL 並 Redeploy**：
   於 Vercel 專案 **Storage** 頁面建立免費 **Neon (Serverless Postgres)** 資料庫並連結專案，再執行 **Redeploy** 套用環境變數。
   - **複測 `/api/health`**：回傳 HTTP `200` — `{"ok":true,"connected":true,"provider":"Neon PostgreSQL"}`。
   - **複測 `/api/tasks`**：回傳 HTTP `200` 與雲端初始化示範任務。

---

## 第三階段：正式網址跨瀏覽器 CRUD 驗收實測

使用兩個完全獨立、不共用快取與 Cookie 的瀏覽器環境（**Browser A** 與 **Browser B**）在正式網址 `https://zenstudy-immersive-space.vercel.app` 進行完整測試：

1. **Browser A（建立與編輯）**：
   - 確認狀態燈顯示 `Neon PostgreSQL 已連線`，控制台 `0` 錯誤。
   - 新增任務 `「雲端跨瀏覽器驗收測試」`（`POST /api/tasks` → HTTP `201`）。
   - 新增便箋並修改標題為 `「跨瀏覽器同步筆記」`、內容為 `「Browser A 建立測試內容」`，顯示 `☁️ 已存於雲端`（`PATCH /api/notes` → HTTP `200`）。
2. **Browser B（跨瀏覽器讀取、修改、重整與刪除）**：
   - 開啟獨立瀏覽器造訪正式網址，立即讀取到 Browser A 建立的任務與便箋。
   - 點擊任務編輯按鈕（✏️）改為 `「雲端跨瀏覽器驗收測試（Browser B 已編輯）」` 並將預估番茄改為 `4`（HTTP `200`）。
   - **F5 重新整理頁面**，確認更新後的任務名稱與 `🍅 0 / 4 番茄` 仍完整保存於雲端。
   - 於 Browser B **刪除**上述測試任務與測試便箋並**再次重新整理**，確認兩項測試資料已從雲端移除，頁面維持乾淨且控制台 `0` 錯誤。
