/**
 * ZenStudy - Cloud Database & Preferences Storage Module (CRUD)
 * Shared data (Tasks, Notes, Custom Scenes, Focus History) are read/written
 * strictly through the Vercel Cloud Database API (/api/*).
 * LocalStorage is ONLY used for personal browser UI/timer preferences.
 */

const PREF_STORAGE_KEY = 'zenstudy_settings';

const DEFAULT_SETTINGS = {
  pomodoroWork: 25,
  pomodoroShortBreak: 5,
  pomodoroLongBreak: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartPomodoro: false,
  alarmSound: 'singing-bowl',
  alarmVolume: 0.8,
  activeSceneId: 'rainy-cafe',
  backgroundBrightness: 65,
  backgroundBlur: 0,
  activeTaskId: null
};

const DEFAULT_BUILTIN_SCENES = [
  {
    id: 'rainy-cafe',
    name: '雨天咖啡廳',
    category: '室內氛圍',
    thumbnail: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=600&q=80',
    backgroundUrl: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=2000&q=85',
    isCustom: false,
    theme: 'warm'
  },
  {
    id: 'tokyo-night',
    name: '深夜東京',
    category: '城市夜景',
    thumbnail: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=600&q=80',
    backgroundUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=2000&q=85',
    isCustom: false,
    theme: 'neon'
  },
  {
    id: 'forest-cabin',
    name: '森林木屋',
    category: '自然寧靜',
    thumbnail: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=600&q=80',
    backgroundUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=2000&q=85',
    isCustom: false,
    theme: 'cool'
  },
  {
    id: 'starlit-library',
    name: '星光圖書館',
    category: '古典雅緻',
    thumbnail: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=600&q=80',
    backgroundUrl: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=2000&q=85',
    isCustom: false,
    theme: 'warm'
  },
  {
    id: 'sunset-beach',
    name: '黃昏海灘',
    category: '自然寧靜',
    thumbnail: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
    backgroundUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2000&q=85',
    isCustom: false,
    theme: 'warm'
  },
  {
    id: 'cozy-fireplace',
    name: '壁爐微光',
    category: '室內氛圍',
    thumbnail: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80',
    backgroundUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=2000&q=85',
    isCustom: false,
    theme: 'warm'
  },
  {
    id: 'cyber-space',
    name: '賽博專注艙',
    category: '科技未來',
    thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
    backgroundUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=2000&q=85',
    isCustom: false,
    theme: 'neon'
  },
  {
    id: 'zen-garden',
    name: '禪意庭園',
    category: '古典雅緻',
    thumbnail: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=600&q=80',
    backgroundUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=2000&q=85',
    isCustom: false,
    theme: 'cool'
  }
];

async function apiRequest(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });
  } catch (networkErr) {
    throw new Error('無法連線至雲端伺服器（請確認目前位於 Vercel 正式環境且網路正常）');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    throw new Error(`雲端 API 回傳格式異常 (HTTP ${response.status})`);
  }

  if (!response.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || `雲端資料庫操作失敗 (HTTP ${response.status})`);
  }
  return data;
}

const Storage = {
  cache: {
    tasks: [],
    notes: [],
    customScenes: [],
    history: []
  },

  async checkHealth() {
    return apiRequest('/api/health');
  },

  // ---- Tasks CRUD (Cloud DB) ----
  async fetchTasks() {
    const data = await apiRequest('/api/tasks');
    this.cache.tasks = Array.isArray(data.tasks) ? data.tasks : [];
    return this.cache.tasks;
  },

  getTasks() {
    return this.cache.tasks;
  },

  async addTask(title, estimated = 1, tag = '專案') {
    const data = await apiRequest('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: title.trim(),
        estimated: Number(estimated) || 1,
        tag: tag.trim() || '專案'
      })
    });
    this.cache.tasks.unshift(data.task);
    return data.task;
  },

  async updateTask(id, updates) {
    const data = await apiRequest('/api/tasks', {
      method: 'PATCH',
      body: JSON.stringify({ id, ...updates })
    });
    const idx = this.cache.tasks.findIndex(t => t.id === id);
    if (idx !== -1) {
      this.cache.tasks[idx] = data.task;
    }
    return data.task;
  },

  async toggleTaskDone(id) {
    const task = this.cache.tasks.find(t => t.id === id);
    if (!task) throw new Error('找不到該任務');
    return this.updateTask(id, { done: !task.done });
  },

  async incrementTaskPomodoro(id) {
    return this.updateTask(id, { incrementPomodoro: true });
  },

  async deleteTask(id) {
    await apiRequest(`/api/tasks?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ id })
    });
    this.cache.tasks = this.cache.tasks.filter(t => t.id !== id);
  },

  // ---- Notes CRUD (Cloud DB) ----
  async fetchNotes() {
    const data = await apiRequest('/api/notes');
    this.cache.notes = Array.isArray(data.notes) ? data.notes : [];
    return this.cache.notes;
  },

  getNotes() {
    return this.cache.notes;
  },

  async addNote(title, content = '', color = 'amber') {
    const data = await apiRequest('/api/notes', {
      method: 'POST',
      body: JSON.stringify({
        title: (title || '新便箋').trim(),
        content: content.trim(),
        color
      })
    });
    this.cache.notes.unshift(data.note);
    return data.note;
  },

  async updateNote(id, updates) {
    const data = await apiRequest('/api/notes', {
      method: 'PATCH',
      body: JSON.stringify({ id, ...updates })
    });
    const idx = this.cache.notes.findIndex(n => n.id === id);
    if (idx !== -1) {
      this.cache.notes[idx] = data.note;
    }
    return data.note;
  },

  async deleteNote(id) {
    await apiRequest(`/api/notes?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ id })
    });
    this.cache.notes = this.cache.notes.filter(n => n.id !== id);
  },

  // ---- Scenes Management (Built-in + Cloud Custom CRUD) ----
  getBuiltinScenes() {
    return DEFAULT_BUILTIN_SCENES;
  },

  async fetchCustomScenes() {
    const data = await apiRequest('/api/scenes');
    this.cache.customScenes = Array.isArray(data.scenes) ? data.scenes : [];
    return this.cache.customScenes;
  },

  getCustomScenes() {
    return this.cache.customScenes;
  },

  getAllScenes() {
    return [...this.getBuiltinScenes(), ...this.getCustomScenes()];
  },

  async addCustomScene(name, backgroundUrl, category = '個人自訂', theme = 'warm') {
    const data = await apiRequest('/api/scenes', {
      method: 'POST',
      body: JSON.stringify({
        name: name.trim(),
        backgroundUrl: backgroundUrl.trim(),
        category: category.trim() || '個人自訂',
        theme
      })
    });
    this.cache.customScenes.push(data.scene);
    return data.scene;
  },

  async deleteCustomScene(id) {
    await apiRequest(`/api/scenes?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ id })
    });
    this.cache.customScenes = this.cache.customScenes.filter(s => s.id !== id);
  },

  // ---- Focus History CRUD (Cloud DB) ----
  async fetchHistory() {
    const data = await apiRequest('/api/history');
    this.cache.history = Array.isArray(data.history) ? data.history : [];
    return this.cache.history;
  },

  getHistory() {
    return this.cache.history;
  },

  async addHistoryRecord(record) {
    const now = new Date();
    const data = await apiRequest('/api/history', {
      method: 'POST',
      body: JSON.stringify({
        mode: record.mode || 'pomodoro',
        durationMinutes: record.durationMinutes || 25,
        taskId: record.taskId || null,
        taskTitle: record.taskTitle || '自由自主學習',
        dateStr: now.toLocaleDateString('zh-TW'),
        timeStr: now.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })
      })
    });
    this.cache.history.unshift(data.record);
    return data.record;
  },

  async deleteHistoryRecord(id) {
    await apiRequest(`/api/history?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ id })
    });
    this.cache.history = this.cache.history.filter(h => h.id !== id);
  },

  async clearHistory() {
    await apiRequest('/api/history?all=1', {
      method: 'DELETE',
      body: JSON.stringify({ all: true })
    });
    this.cache.history = [];
  },

  getStats() {
    const history = this.cache.history;
    const todayStr = new Date().toLocaleDateString('zh-TW');
    const todayRecords = history.filter(h => h.dateStr === todayStr);

    const todayMinutes = todayRecords.reduce((acc, cur) => acc + (cur.durationMinutes || 0), 0);
    const totalMinutes = history.reduce((acc, cur) => acc + (cur.durationMinutes || 0), 0);
    const completedPomodoros = history.filter(h => h.mode === 'pomodoro').length;

    return {
      todayMinutes,
      totalMinutes,
      totalSessions: history.length,
      completedPomodoros
    };
  },

  // ---- Local Browser Preferences (UI / Timer settings only) ----
  getSettings() {
    const raw = localStorage.getItem(PREF_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS));
      return { ...DEFAULT_SETTINGS };
    }
    try {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },

  saveSettings(settings) {
    const raw = localStorage.getItem(PREF_STORAGE_KEY);
    let current = DEFAULT_SETTINGS;
    if (raw) {
      try {
        current = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      } catch {}
    }
    const merged = { ...current, ...settings };
    localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify(merged));
    return merged;
  },

  // ---- Cloud Backup Export / Import ----
  async exportAllData() {
    await Promise.all([
      this.fetchTasks(),
      this.fetchNotes(),
      this.fetchCustomScenes(),
      this.fetchHistory()
    ]);
    const backup = {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      tasks: this.cache.tasks,
      notes: this.cache.notes,
      customScenes: this.cache.customScenes,
      history: this.cache.history,
      settings: this.getSettings()
    };
    return JSON.stringify(backup, null, 2);
  },

  async importAllData(jsonString) {
    const data = JSON.parse(jsonString);
    await apiRequest('/api/backup', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    if (data.settings && typeof data.settings === 'object') {
      this.saveSettings(data.settings);
    }
    await Promise.all([
      this.fetchTasks(),
      this.fetchNotes(),
      this.fetchCustomScenes(),
      this.fetchHistory()
    ]);
    return { success: true };
  }
};

window.Storage = Storage;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Storage;
}
