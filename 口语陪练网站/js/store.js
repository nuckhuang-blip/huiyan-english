/* 本地存储：学习进度、词汇掌握状态、练习记录、偏好设置（localStorage） */
(function () {
  var KEY = 'huiyan_v1';
  var DEFAULTS = {
    vocab: {},      // id -> { s: 0未学 / 1学习中 / 2已掌握, n: 练到次数, m: 答错次数 }
    sessions: [],   // 会议练习记录
    drills: [],     // 词汇训练记录
    settings: { rate: 1, autoSpeak: true, showCn: false, hint: true, mode: 'guided', curWeek: 1, voice: '', voiceProfile: 'yujie' },
    days: {},       // 'YYYY-MM-DD' -> { meeting, drill, words }
    custom: [],     // 我的词库：划词收录的自定义词 { w, ex, ts }
    meta: { updatedAt: 0 }  // 最近一次本机改动时间（用于云端合并时判断哪边的设置更新）
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function normalize(d) {
    var s = clone(DEFAULTS);
    if (d && typeof d === 'object') {
      s.vocab = d.vocab && typeof d.vocab === 'object' ? d.vocab : {};
      s.sessions = Array.isArray(d.sessions) ? d.sessions : [];
      s.drills = Array.isArray(d.drills) ? d.drills : [];
      s.days = d.days && typeof d.days === 'object' ? d.days : {};
      s.custom = Array.isArray(d.custom) ? d.custom.filter(function (x) { return x && x.w; }) : [];
      s.settings = Object.assign(s.settings, d.settings || {});
      s.meta = Object.assign(s.meta, d.meta || {});
    }
    return s;
  }

  /* 单词归一化：小写、统一弯引号、压缩空格、去掉首尾标点 */
  function normWord(w) {
    return String(w == null ? '' : w).toLowerCase()
      .replace(/[\u2018\u2019\u02bc`]/g, "'")
      .replace(/\s+/g, ' ')
      .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
      .trim();
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (e) { /* 隐私模式或 file:// 限制时退回内存态 */ }
    return normalize(null);
  }

  var state = load();

  function save(silent) {
    if (!silent) state.meta.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { }
    /* 已登录云服务时，任何本机改动都会触发一次防抖同步；未登录时 HYCloud 不做事 */
    if (!silent && window.HYCloud && window.HYCloud.onLocalChange) {
      try { window.HYCloud.onLocalChange(); } catch (e) { }
    }
  }

  /* 云端合并/切换账号后整体替换本机状态（不触发上传，由云端同步流程负责写回） */
  function replaceState(data) {
    state = normalize(data);
    save(true);
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function dayKey(ts) {
    var t = ts ? new Date(ts) : new Date();
    return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
  }
  function day(k) {
    k = k || dayKey();
    if (!state.days[k]) state.days[k] = { meeting: 0, drill: 0, words: 0 };
    return state.days[k];
  }

  /* ---------------- 词汇 ---------------- */
  function vget(id) {
    var v = state.vocab[id];
    return v ? { s: v.s || 0, n: v.n || 0, m: v.m || 0 } : { s: 0, n: 0, m: 0 };
  }
  function vset(id, patch) {
    var cur = Object.assign({ s: 0, n: 0, m: 0 }, state.vocab[id] || {}, patch);
    state.vocab[id] = cur;
    save();
    return cur;
  }
  /* 标记 / 取消「已掌握」 */
  function toggleMastered(id) {
    var cur = vget(id);
    var next = cur.s === 2 ? 0 : 2;
    vset(id, { s: next });
    return next;
  }
  function setStatus(id, s) {
    var cur = vget(id);
    vset(id, { s: s, n: s === 2 ? cur.n + 1 : cur.n, m: s === 1 ? cur.m + 1 : cur.m });
  }
  /* 会议中命中的词：次数 +1，状态至少为「学习中」 */
  function hitPractice(ids) {
    ids.forEach(function (id) {
      var cur = vget(id);
      vset(id, { n: cur.n + 1, s: cur.s < 1 ? 1 : cur.s });
    });
    day().words += ids.length;
    save();
  }
  function drillAnswer(id, ok) {
    var cur = vget(id);
    if (ok) vset(id, { s: cur.s < 2 ? 2 : 2, n: cur.n + 1 });
    else vset(id, { s: 1, m: cur.m + 1 });
  }

  /* ---------------- 记录 ---------------- */
  function addSession(rec) {
    rec.ts = rec.ts || Date.now();
    rec.date = rec.date || dayKey(rec.ts);
    state.sessions.unshift(rec);
    if (state.sessions.length > 300) state.sessions.length = 300;
    day(rec.date).meeting += 1;
    save();
    return rec;
  }
  function addDrill(rec) {
    rec.ts = rec.ts || Date.now();
    rec.date = rec.date || dayKey(rec.ts);
    state.drills.unshift(rec);
    if (state.drills.length > 300) state.drills.length = 300;
    day(rec.date).drill += 1;
    save();
    return rec;
  }

  /* ---------------- 统计 ---------------- */
  function streak() {
    var n = 0;
    var t = new Date();
    var keys = [dayKey(t.getTime())];
    if (!state.days[keys[0]] || !(state.days[keys[0]].meeting + state.days[keys[0]].drill > 0)) {
      t.setDate(t.getDate() - 1); // 今天还没练，从昨天开始算
    }
    for (var i = 0; i < 400; i++) {
      var k = dayKey(t.getTime());
      var d = state.days[k];
      if (d && (d.meeting + d.drill > 0)) { n++; t.setDate(t.getDate() - 1); } else break;
    }
    return n;
  }

  function masteredCount() {
    var n = 0;
    for (var k in state.vocab) { if (state.vocab[k].s === 2) n++; }
    return n;
  }
  function learningCount() {
    var n = 0;
    for (var k in state.vocab) { if (state.vocab[k].s === 1) n++; }
    return n;
  }
  function practicedCount() {
    return Object.keys(state.vocab).length;
  }
  function avgScore() {
    if (!state.sessions.length) return 0;
    var sum = 0;
    state.sessions.forEach(function (s) { sum += s.score || 0; });
    return Math.round(sum / state.sessions.length);
  }
  function weekStats(wk) {
    var list = (window.HY_VOCAB || []).filter(function (v) { return v.wk === wk; });
    var m = 0, l = 0;
    list.forEach(function (v) { var s = vget(v.i).s; if (s === 2) m++; else if (s === 1) l++; });
    return { total: list.length, mastered: m, learning: l };
  }
  function bestOf(sid) {
    var best = 0;
    state.sessions.forEach(function (s) { if (s.sid === sid && s.score > best) best = s.score; });
    return best;
  }
  function todayTasks() {
    var d = day();
    return {
      drill: d.drill > 0,
      meeting: d.meeting > 0,
      review: d.words >= 5
    };
  }
  function dueWords() {
    var out = [];
    for (var k in state.vocab) {
      if (state.vocab[k].s === 1) out.push(Number(k));
    }
    return out;
  }

  function setSetting(k, v) { state.settings[k] = v; save(); }
  function reset() { state = clone(DEFAULTS); save(); }

  /* ---------------- 我的词库（划词收录） ---------------- */
  var vocabIndex = null;
  function vocabMap() {
    if (vocabIndex) return vocabIndex;
    vocabIndex = {};
    (window.HY_VOCAB || []).forEach(function (v) { vocabIndex[normWord(v.w)] = v; });
    return vocabIndex;
  }
  /* 常见词形变化，用来判断「选中词」是否已在 3000 词库里（如 meetings → meeting） */
  function variants(k) {
    var out = [k];
    function add(x) { if (x && x.length > 1 && out.indexOf(x) < 0) out.push(x); }
    if (/ies$/.test(k)) add(k.slice(0, -3) + 'y');
    if (/es$/.test(k)) add(k.slice(0, -2));
    if (/s$/.test(k)) add(k.slice(0, -1));
    if (/ied$/.test(k)) add(k.slice(0, -3) + 'y');
    if (/ed$/.test(k)) { add(k.slice(0, -2)); add(k.slice(0, -1)); }
    if (/ing$/.test(k)) {
      var base = k.slice(0, -3);
      add(base); add(base + 'e');
      if (/([b-df-hj-np-tv-z])\1$/.test(base)) add(base.slice(0, -1));
    }
    if (/er$/.test(k)) { add(k.slice(0, -2)); add(k.slice(0, -1)); }
    if (/est$/.test(k)) { add(k.slice(0, -3)); add(k.slice(0, -2)); }
    return out;
  }
  function findVocab(w) {
    var map = vocabMap();
    var k = normWord(w);
    if (!k) return null;
    var vs = variants(k);
    for (var i = 0; i < vs.length; i++) if (map[vs[i]]) return map[vs[i]];
    return null;
  }
  function customWords() { return state.custom; }
  function hasCustom(w) {
    var k = normWord(w);
    return state.custom.some(function (x) { return normWord(x.w) === k; });
  }
  function addCustom(w, ex) {
    var k = normWord(w);
    if (!k || hasCustom(k)) return null;
    var item = { w: k, ex: String(ex || '').replace(/\s+/g, ' ').trim().slice(0, 200), ts: Date.now() };
    state.custom.unshift(item);
    save();
    return item;
  }
  function removeCustom(w) {
    var k = normWord(w);
    var before = state.custom.length;
    state.custom = state.custom.filter(function (x) { return normWord(x.w) !== k; });
    if (state.custom.length !== before) { save(); return true; }
    return false;
  }

  window.HYStore = {
    get state() { return state; },
    get settings() { return state.settings; },
    save: save, replaceState: replaceState, dayKey: dayKey, day: day,
    vget: vget, vset: vset, toggleMastered: toggleMastered, setStatus: setStatus,
    hitPractice: hitPractice, drillAnswer: drillAnswer,
    addSession: addSession, addDrill: addDrill,
    streak: streak, masteredCount: masteredCount, learningCount: learningCount,
    practicedCount: practicedCount, avgScore: avgScore, weekStats: weekStats,
    bestOf: bestOf, todayTasks: todayTasks, dueWords: dueWords,
    setSetting: setSetting, reset: reset,
    normWord: normWord, findVocab: findVocab, customWords: customWords,
    hasCustom: hasCustom, addCustom: addCustom, removeCustom: removeCustom
  };
})();
