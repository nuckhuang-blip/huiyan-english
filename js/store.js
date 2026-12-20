/* 本地存储：学习进度、词汇掌握状态、练习记录、偏好设置（localStorage） */
(function () {
  var KEY = 'huiyan_v1';
  var DEFAULTS = {
    vocab: {},      // id -> { s: 0未学 / 1学习中 / 2已掌握, n: 练到次数, m: 答错次数 }
    sessions: [],   // 会议练习记录
    drills: [],     // 词汇训练记录
    settings: { rate: 1, autoSpeak: true, showCn: false, hint: true, mode: 'guided', curWeek: 1, voice: '', voiceProfile: 'yujie' },
    days: {}        // 'YYYY-MM-DD' -> { meeting, drill, words }
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function load() {
    var s = clone(DEFAULTS);
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && typeof d === 'object') {
          s.vocab = d.vocab || {};
          s.sessions = d.sessions || [];
          s.drills = d.drills || [];
          s.days = d.days || {};
          s.settings = Object.assign(s.settings, d.settings || {});
        }
      }
    } catch (e) { /* 隐私模式或 file:// 限制时退回内存态 */ }
    return s;
  }

  var state = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { }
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

  window.HYStore = {
    get state() { return state; },
    get settings() { return state.settings; },
    save: save, dayKey: dayKey, day: day,
    vget: vget, vset: vset, toggleMastered: toggleMastered, setStatus: setStatus,
    hitPractice: hitPractice, drillAnswer: drillAnswer,
    addSession: addSession, addDrill: addDrill,
    streak: streak, masteredCount: masteredCount, learningCount: learningCount,
    practicedCount: practicedCount, avgScore: avgScore, weekStats: weekStats,
    bestOf: bestOf, todayTasks: todayTasks, dueWords: dueWords,
    setSetting: setSetting, reset: reset
  };
})();
