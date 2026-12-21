/* 云服务接入：WorkBuddy 账号登录 + 学习进度云端同步（WorkBuddy Cloud Service）
 * - 登录：WorkBuddy 账号 OAuth（同标签页往返，回调在启动时优先处理）
 * - 数据：public.practice_states 表，每个账号一行 JSONB 快照，RLS 按 owner_id 隔离
 * - 离线优先：未登录或断网时继续写 localStorage；登录后与云端合并并自动上传
 */
(function () {
  /* 来自 workbuddy_cloud_service 激活结果的 publicConfig（可安全放在前端） */
  var PUBLIC_CONFIG = {
    endpoint: 'https://huiyan-english.app.workbuddy.host',
    oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
    publishableKey: 'wbpk_2VoPZ6K3kkQk96GrmRBk85_3TmO1WTVvfIgMpOemELFe9UvPBqCNu9V'
  };
  var TABLE = 'practice_states';
  var SYNC_DELAY = 1200;
  var OWNER_KEY = 'huiyan_cloud_owner';

  var cloud = null, sdkError = '';
  var session = null;
  var initPromise = null;
  var timer = null, dirty = false;
  var listeners = [];
  var state = { ready: false, status: 'guest', error: '', at: 0, busy: false };

  function icon(n, s) { return window.HY && HY.util ? HY.util.icon(n, s) : ''; }
  function esc(s) {
    if (window.HY && HY.util) return HY.util.esc(s);
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg, type, ms) {
    if (window.HY && HY.util) HY.util.toast(msg, type, ms);
  }
  function safeStore(key, val) {
    try { if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, val); } catch (e) { }
  }
  function readOwner() { try { return localStorage.getItem(OWNER_KEY) || ''; } catch (e) { return ''; } }

  function userOf(s) {
    var u = (s && s.user) || {};
    return { id: u.id || '', name: u.name || '', avatarUrl: u.avatarUrl || '' };
  }

  function errorText(err) {
    if (!err) return '请求失败，请稍后重试';
    var msg = typeof err === 'string' ? err : (err.message || err.error_description || err.msg || '');
    if (!msg) msg = '请求失败，请稍后重试';
    if (/login_required|unauthenticated|invalid_grant|未登录/i.test(msg)) return '登录已失效，请重新登录';
    if (/requires oauthRelayBaseUrl|PKCE|sessionStorage|WebCrypto/i.test(msg)) return '当前环境不支持登录跳转，请在线上地址的浏览器中登录';
    if (/network|fetch|Failed to fetch|timed out|timeout|offline/i.test(msg)) return '网络连接失败，请检查网络后重试';
    if (/quota|rate.?limit|429|额度/i.test(msg)) return '云服务繁忙或额度不足，请稍后重试';
    if (/42P01|does not exist/i.test(msg)) return '云端数据表尚未就绪，请稍后重试';
    if (/42501|row-level|permission denied|RLS/i.test(msg)) return '没有权限访问云端数据，请重新登录后再试';
    if (/未打开|not enabled|disabled/i.test(msg)) return msg;
    return msg;
  }

  function isPublishedOrigin() {
    try { return location.origin === new URL(PUBLIC_CONFIG.endpoint).origin; } catch (e) { return false; }
  }

  function getCloud() {
    if (cloud) return cloud;
    if (sdkError) return null;
    if (!window.WorkBuddyCloud || typeof window.WorkBuddyCloud.createWorkBuddyCloud !== 'function') {
      sdkError = '云服务组件没有加载成功，请检查网络后刷新页面';
      return null;
    }
    try {
      cloud = window.WorkBuddyCloud.createWorkBuddyCloud({
        endpoint: PUBLIC_CONFIG.endpoint,
        oauthRelayBaseUrl: PUBLIC_CONFIG.oauthRelayBaseUrl,
        publishableKey: PUBLIC_CONFIG.publishableKey
      });
    } catch (e) {
      sdkError = '云服务初始化失败：' + (e && e.message ? e.message : '未知错误');
      cloud = null;
    }
    return cloud;
  }

  function emit() {
    listeners.slice().forEach(function (fn) { try { fn(); } catch (e) { } });
    if (window.HY && window.HY.app && typeof window.HY.app.refreshSide === 'function') {
      try { window.HY.app.refreshSide(); } catch (e) { }
    }
    /* 首页云同步入口条随登录/同步状态刷新 */
    if (window.HY && window.HY.util && typeof window.HY.util.cloudStrip === 'function') {
      try {
        var old = document.getElementById('cloud-strip');
        if (old) {
          var tmp = document.createElement('div');
          tmp.innerHTML = window.HY.util.cloudStrip();
          var nw = tmp.firstChild;
          if (nw) old.parentNode.replaceChild(nw, old);
        }
      } catch (e) { }
    }
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () { };
    listeners.push(fn);
    return function () {
      var i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  /* ---------------- 状态合并（幂等、逐字段取较优值） ---------------- */
  function num(x) { x = Number(x); return isFinite(x) ? x : 0; }

  function mergeStates(local, remote) {
    local = local || {}; remote = remote || {};
    var lv = local.vocab || {}, rv = remote.vocab || {};
    var vocab = {};
    Object.keys(lv).forEach(function (k) {
      var a = lv[k] || {}, b = rv[k] || {};
      vocab[k] = { s: Math.max(num(a.s), num(b.s)), n: Math.max(num(a.n), num(b.n)), m: Math.max(num(a.m), num(b.m)) };
    });
    Object.keys(rv).forEach(function (k) {
      if (vocab[k]) return;
      var b = rv[k] || {};
      vocab[k] = { s: num(b.s), n: num(b.n), m: num(b.m) };
    });

    function keyOfSess(x) {
      x = x || {};
      return num(x.ts) + '|' + (x.sid || x.title || '') + '|' + num(x.score);
    }
    function keyOfDrill(x) {
      x = x || {};
      return num(x.ts) + '|' + (x.mode || '') + '|' + (x.scope || '') + '|' + num(x.total) + '|' + num(x.correct);
    }
    function mergeList(a, b, keyFn) {
      var map = {}, order = [];
      (a || []).forEach(function (x) { var k = keyFn(x); if (!map[k]) { map[k] = x; order.push(x); } });
      (b || []).forEach(function (x) { var k = keyFn(x); if (!map[k]) { map[k] = x; order.push(x); } });
      order.sort(function (x, y) { return num(y && y.ts) - num(x && x.ts); });
      return order.slice(0, 300);
    }

    var days = {};
    var ld = local.days || {}, rd = remote.days || {};
    Object.keys(ld).concat(Object.keys(rd)).forEach(function (k) {
      if (days[k]) return;
      var a = ld[k] || {}, b = rd[k] || {};
      days[k] = {
        meeting: Math.max(num(a.meeting), num(b.meeting)),
        drill: Math.max(num(a.drill), num(b.drill)),
        words: Math.max(num(a.words), num(b.words))
      };
    });

    var lAt = num(local.meta && local.meta.updatedAt), rAt = num(remote.meta && remote.meta.updatedAt);
    var settings = Object.assign({}, (rAt > lAt ? remote.settings : local.settings) || {});
    return {
      vocab: vocab,
      sessions: mergeList(local.sessions, remote.sessions, keyOfSess),
      drills: mergeList(local.drills, remote.drills, keyOfDrill),
      days: days,
      settings: settings,
      meta: { updatedAt: Math.max(lAt, rAt) }
    };
  }

  function pushState(c, data, ownerName) {
    return Promise.resolve(c.database.from(TABLE)
      .upsert({ owner_name: ownerName || null, data: data }, { onConflict: 'owner_id' })
      .select('updated_at')
    ).then(function (res) {
      if (res && res.error) throw res.error;
      return (res && res.data && res.data[0]) ? res.data[0] : {};
    });
  }

  function finishCycle(ok, err) {
    state.busy = false;
    if (ok) {
      state.status = dirty ? 'pending' : 'synced';
      state.at = Date.now();
      state.error = '';
    } else {
      state.status = 'error';
      state.error = errorText(err);
    }
    emit();
    if (ok && dirty && session) schedule();
  }

  /* 拉取云端 → 与本地合并 → 写回云端；按账号切换时以云端为准，不把上一账号的本机数据混进去 */
  function syncCycle() {
    if (!session) return Promise.resolve(false);
    if (state.busy) { dirty = true; return Promise.resolve(false); }
    var c = getCloud();
    if (!c) { state.status = 'error'; state.error = sdkError; emit(); return Promise.resolve(false); }

    state.busy = true; dirty = false;
    state.status = 'syncing'; state.error = '';
    emit();

    var uid = userOf(session).id;
    var prevOwner = readOwner();
    var allowMerge = !(prevOwner && uid && prevOwner !== uid);

    return Promise.resolve(c.database.from(TABLE).select('data, updated_at').maybeSingle()).then(function (res) {
      if (res && res.error) throw res.error;
      var remote = res && res.data ? res.data.data : null;

      if (!allowMerge) {
        HYStore.replaceState(remote || {});
      } else if (remote) {
        HYStore.replaceState(mergeStates(JSON.parse(JSON.stringify(HYStore.state)), remote));
      }
      /* 云端没有记录时，直接把本机状态作为第一份上传 */
      return pushState(c, HYStore.state, userOf(session).name || null);
    }).then(function () {
      if (uid) safeStore(OWNER_KEY, uid);
      finishCycle(true);
      return true;
    }).catch(function (err) {
      finishCycle(false, err);
      return false;
    });
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      timer = null;
      if (!session) return;
      if (state.busy) { schedule(); return; }
      syncCycle();
    }, SYNC_DELAY);
  }

  /* HYStore.save() 每次本机写入后调用这里；未登录时什么都不做 */
  function onLocalChange() {
    if (!session) return;
    dirty = true;
    state.status = 'pending';
    emit();
    schedule();
  }

  function syncNow() {
    if (!session) { toast('请先登录 WorkBuddy 账号', 'warn', 2200); return Promise.resolve(false); }
    if (state.busy) return Promise.resolve(false);
    return syncCycle().then(function (ok) {
      if (ok) toast('已同步到云端', 'ok', 2000);
      else toast(state.error || '同步失败，请稍后重试', 'warn', 3200);
      return ok;
    });
  }

  function signIn() {
    var c = getCloud();
    if (!c) {
      state.error = sdkError || '云服务不可用';
      emit();
      toast(state.error, 'warn', 3200);
      return Promise.resolve(false);
    }
    if (!isPublishedOrigin()) {
      state.error = '请在线上地址 ' + PUBLIC_CONFIG.endpoint + ' 登录；本地文件或预览窗口里云端会拒绝授权';
      emit();
      toast('请通过线上地址打开后再登录', 'warn', 3200);
      return Promise.resolve(false);
    }
    var back;
    try { back = new URL(location.href); } catch (e) { back = new URL(PUBLIC_CONFIG.endpoint + '/'); }
    back.pathname = '/';
    ['code', 'state', 'provider'].forEach(function (k) { back.searchParams.delete(k); });

    state.busy = true; state.error = '';
    emit();
    return Promise.resolve(c.auth.signInWithOAuth({ provider: 'workbuddy', redirectTo: back.toString() })).then(function (res) {
      if (!res || res.error || !res.data || !res.data.url) {
        state.busy = false;
        state.error = '发起登录失败：' + errorText(res && res.error);
        emit();
        toast(state.error, 'warn', 3400);
        return false;
      }
      /* 同标签页跳转，PKCE verifier 保存在本标签页 sessionStorage 里 */
      location.assign(res.data.url);
      return true;
    }).catch(function (err) {
      state.busy = false;
      state.error = '发起登录失败：' + errorText(err);
      emit();
      return false;
    });
  }

  function signOut() {
    var c = getCloud();
    clearTimeout(timer); timer = null; dirty = false;
    if (!c) { session = null; state.status = 'guest'; state.error = ''; emit(); return Promise.resolve(); }
    return Promise.resolve(c.auth.signOut()).catch(function () { }).then(function () {
      session = null;
      state.busy = false;
      state.status = 'guest';
      state.error = '';
      emit();
      toast('已退出登录，本机记录仍然保留', 'ok', 2200);
    });
  }

  function cleanCallback(url, showAccount) {
    ['code', 'state', 'provider'].forEach(function (k) { url.searchParams.delete(k); });
    try { history.replaceState(null, '', url.pathname + url.search + url.hash); } catch (e) { }
    if (showAccount && !location.hash) { try { location.hash = '#/account'; } catch (e) { } }
  }

  function setSession(s) {
    session = s || null;
    if (!session) { state.status = 'guest'; state.at = 0; }
  }

  function continueNormal() {
    var c = getCloud();
    if (!c) return Promise.resolve(false);
    return Promise.resolve(c.auth.getSession()).then(function (res) {
      if (res && res.error) {
        /* 网络类错误不阻断本地使用；会话失效则回到未登录 */
        setSession(null);
        state.error = /login_required|unauthenticated|invalid_grant/i.test(res.error.message || '') ? '' : ('恢复登录状态失败：' + errorText(res.error));
        emit();
        return false;
      }
      var s = res && res.data ? res.data : null;
      if (!s || !s.user || s.user.isAnonymous) {
        setSession(null);
        if (!state.error) state.error = '';
        emit();
        return false;
      }
      setSession(s);
      state.error = '';
      state.status = 'syncing';
      emit();
      return syncCycle().then(function (ok) { return ok; });
    }).catch(function (err) {
      setSession(null);
      state.error = '恢复登录状态失败：' + errorText(err);
      emit();
      return false;
    });
  }

  /* 启动：先处理 OAuth 回调，再恢复已有会话；完成后才把 ready 置为 true */
  function init() {
    if (initPromise) return initPromise;
    initPromise = new Promise(function (resolve) {
      var c = getCloud();
      if (!c) {
        state.ready = true;
        state.error = sdkError;
        emit();
        resolve(false);
        return;
      }
      var url;
      try { url = new URL(location.href); } catch (e) { url = null; }
      var hasCb = !!(url && (url.searchParams.has('code') || url.searchParams.has('error')));
      if (!hasCb) {
        continueNormal().then(function (ok) { state.ready = true; emit(); resolve(ok); });
        return;
      }
      var provider = url.searchParams.get('provider');
      if (provider !== 'workbuddy' || typeof c.auth.handleWorkBuddyCallback !== 'function') {
        cleanCallback(url, true);
        state.ready = true;
        state.error = '授权回调缺少有效的登录方式，请重新点击登录。';
        setSession(null);
        emit();
        resolve(false);
        return;
      }
      Promise.resolve(c.auth.handleWorkBuddyCallback.call(c.auth)).then(function (res) {
        res = res || {};
        if (res.error) {
          cleanCallback(url, true);
          setSession(null);
          state.ready = true;
          state.error = '登录失败：' + errorText(res.error);
          emit();
          toast(state.error, 'warn', 3600);
          resolve(false);
          return;
        }
        if (res.data) {
          cleanCallback(url, false);
          setSession(res.data);
          state.error = '';
          state.status = 'syncing';
          emit();
          syncCycle().then(function (ok) {
            state.ready = true;
            emit();
            if (ok) toast('登录成功，学习进度已同步到云端', 'ok', 2600);
            resolve(true);
          });
          return;
        }
        /* 不是登录回调（或已处理过）：恢复会话 */
        cleanCallback(url, false);
        continueNormal().then(function (ok) { state.ready = true; emit(); resolve(ok); });
      }).catch(function (err) {
        cleanCallback(url, true);
        setSession(null);
        state.ready = true;
        state.error = '登录处理失败：' + errorText(err);
        emit();
        resolve(false);
      });
    });
    return initPromise;
  }

  function statusLabel() {
    if (!session) return '未登录';
    if (state.status === 'syncing') return '同步中…';
    if (state.status === 'pending') return '待同步';
    if (state.status === 'error') return '同步失败';
    return '已同步';
  }

  function fmtClock(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    function p(n) { return String(n).padStart(2, '0'); }
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function sideChip() {
    var html, cls = '';
    if (!state.ready) {
      html = '<div class="sc-ico">' + icon('cloud', 16) + '</div><div><b>正在连接云服务…</b><small>请稍候</small></div>';
    } else if (!session) {
      html = '<div class="sc-ico">' + icon('cloud', 16) + '</div><div><b>云同步未开启</b><small>登录后跨设备保存进度</small></div>';
    } else {
      cls = ' on ' + state.status;
      var sub = state.status === 'error' ? '点击查看并重试'
        : state.status === 'pending' ? '稍后自动上传'
          : state.status === 'syncing' ? '正在上传学习进度'
            : (state.at ? '最近同步 ' + fmtClock(state.at) + ' · 点击查看' : '点击查看');
      html = '<div class="sc-ico">' + icon('cloud', 16) + '</div><div><b>云同步 · ' + esc(statusLabel()) + '</b><small>' + esc(sub) + '</small></div>';
    }
    return '<a class="side-cloud' + cls + '" href="#/account">' + html + '</a>';
  }

  window.HYCloud = {
    config: PUBLIC_CONFIG,
    get ready() { return state.ready; },
    get signedIn() { return !!session; },
    get user() { return userOf(session); },
    get status() { return state.status; },
    get lastError() { return state.error; },
    get sdkError() { return sdkError; },
    get at() { return state.at; },
    get busy() { return state.busy; },
    init: init,
    signIn: signIn,
    signOut: signOut,
    syncNow: syncNow,
    onLocalChange: onLocalChange,
    onChange: onChange,
    isPublishedOrigin: isPublishedOrigin,
    mergeStates: mergeStates,
    statusLabel: statusLabel,
    sideChip: sideChip
  };

  window.addEventListener('online', function () {
    if (session && (state.status === 'error' || state.status === 'pending') && !state.busy) schedule();
  });

  /* SDK 已在本文件之前同步加载；这里立即开始恢复会话/处理登录回调 */
  init();
})();
