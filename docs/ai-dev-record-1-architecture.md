# AI 開發紀錄（一）：ZenStudy 澄境 · 初版設計、聲學合成與瀏覽器除錯歷程

> **專題名稱**：ZenStudy 澄境 · 單人沉浸式讀書空間  
> **課程**：自然科學與人工智慧（CD000A 第 17 組）  
> **組員**：鄒粢伃、謝芸榛  
> **使用 AI 工具**：Antigravity Agent  
> **說明**：本紀錄為期末專題 AI Agent Vibe Coding 開發對話之去敏摘要，已移除個人帳號、金鑰與隱私資訊，僅保留開發需求、設計討論、程式修改與除錯驗證歷程。

---

## 第一階段：提出專題構想與核心需求

### 學生需求（Prompt 摘要）
> 「參考期末專題的內容，主題想做『單人沉浸式讀書』，要可以選擇場景、音樂、計時方式等。希望符合商業設計系的美感，操作直覺、沒有干擾，並具備可以實際新增、編輯、刪除並保存的資料管理功能。」

### AI Agent 規劃與設計討論
1. **視覺與沉浸體驗（Glassmorphism + Zen Mode）**
   - 採用曜石黑基底（`#0a0b0e`）搭配半透明磨砂毛玻璃（`backdrop-filter: blur(24px)`），減少長時間閱讀的螢幕眩光。
   - 內建 **8 款精選氛圍場景**（雨天咖啡廳、深夜東京、森林木屋、星光圖書館、黃昏海灘、壁爐微光、賽博專注艙、禪意庭園），並提供背景亮度（20%～100%）與模糊度（0～16px）滑桿微調。
   - 設計一鍵按 `Z` 的 **Zen 極簡專注模式**，隱藏導覽列與側邊面板，僅保留發光進度環與時間。
2. **音樂與環境音效（捨棄外部 MP3，改採 Web Audio API 程序化合成）**
   - 討論後發現外部 MP3 音檔容易發生 CORS 阻擋、斷網失效或循環接縫爆音，因此決定以 **Web Audio API** 即時以演算法合成 8 軌環境音：
     - 細雨連綿（Pink Noise + Lowpass）
     - 溫暖壁爐（Brown Noise + 隨機爆裂聲）
     - 寧靜海浪（LFO 低頻振盪潮汐調變）
     - 咖啡漫談、機械鍵盤、森林蟲鳴、遠處雷鳴、深度白噪
   - 加上「暖光 Lo-Fi 和弦生成器」（Fmaj7 - Dm7 - Cmaj7 - Em7 循環）以及「西藏頌缽」多諧波計時提示音。
3. **三種計時方式與防休眠飄移**
   - 支援 **番茄鐘（25/5/15m）**、**倒數計時（15/25/45/60/90m）** 與 **正數碼表**。
   - 為了避免瀏覽器在背景分頁降頻導致計時變慢，在 `js/timer.js` 改用 `Date.now()` 時間戳差值運算（Delta Timing）。

---

## 第二階段：實機測試與連續除錯（Debugging & Iteration）

在本地伺服器（`http://127.0.0.1:8080/index.html`）進行首次自動化瀏覽器驗證時，發現畫面背景圖片未顯示、點擊「開始專注」無反應，立即針對瀏覽器控制台錯誤進行兩輪修正：

### 除錯紀錄 1：腳本模組語法錯誤（`Unexpected token 'export'`）
- **發現問題**：
  瀏覽器 Console 出現 4 個錯誤：
  - `Uncaught SyntaxError: Unexpected token 'export' (storage.js / audio-engine.js / timer.js)`
  - `Uncaught TypeError: window.AudioEngine is not a constructor (app.js)`
  原因為 `index.html` 以傳統 `<script src="...">` 載入以相容雙擊開啟，但 JS 檔案尾端殘留了 ES Module `export { ... }` 語法，導致腳本中止載入。
- **修改決定**：
  移除檔案尾部的裸 `export` 語句，統一改以全域物件 `window.Storage`、`window.AudioEngine`、`window.TimerEngine` 掛載（並保留 CommonJS 判斷供測試使用）。

### 除錯紀錄 2：設定初始化無窮遞迴（`Maximum call stack size exceeded`）
- **發現問題**：
  修正語法後重新載入，Console 出現：
  `Uncaught RangeError: Maximum call stack size exceeded (js/storage.js)`。
  排查發現初次載入尚未有設定資料時，`getSettings()` 呼叫了 `this.saveSettings(DEFAULT_SETTINGS)`，而 `saveSettings()` 內部又呼叫 `this.getSettings()` 合併舊設定，形成無限相互呼叫。
- **修改決定**：
  改寫 `getSettings()` 與 `saveSettings()` 直接讀寫底層序列化設定，切斷相互遞迴。

### 第三輪複測驗證結果
- 重新載入後 Console **0 錯誤**。
- 背景場景「雨天咖啡廳」正常顯示、點擊「深夜東京」成功跨漸變切換。
- 底部 8 款環境音效混音滑桿全數渲染完成。
- 點擊「開始專注」，時間平滑從 `25:00` 開始倒數（`24:57`、`24:48`），分頁標題即時同步更新；點擊「📋 待辦目標」順利滑出任務抽屜。
