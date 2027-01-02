/* 账号与云同步（WorkBuddy 云服务）
 * - 登录：邮箱 + 密码（auth.signInWithPassword）
 * - 注册：邮箱验证码 + 设置密码（sendOtp → verifyOtp(password)）
 * - 找回密码：邮箱验证码 + 新密码（resetPasswordForEmail → updateUser）
 * - 数据：public.practice_states 表，每个账号一行 JSONB 快照，RLS 按 owner_id 隔离
 * - 线上域名强制登录（gate）；本机文件 / 预览环境不拦截，便于开发预览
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
  var pendingSignup = null;   /* { email, verificationId, isExistingUser } */
  var savedEmail = '';        /* 当前会话邮箱：令牌里不含邮箱，登录/注册时记下，恢复会话时用 getUser 补 */
  var pendingReset = null;    /* { email, updateUser } */
  var state = { ready: false, status: 'guest', error: '', at: 0, busy: false };

  function icon(n, s) { return window.HY && HY.util ? HY.util.icon(n, s) : ''; }
  function esc(s) {
    if (window.HY && HY.util) return window.HY.util.esc(s);
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg, type, ms) {
    if (window.HY && HY.util) window.HY.util.toast(msg, type, ms);
  }
  function safeStore(key, val) {
    try { if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, val); } catch (e) { }
  }
  function readOwner() { try { return localStorage.getItem(OWNER_KEY) || ''; } catch (e) { return ''; } }

  function userOf(s) {
    var u = (s && s.user) || {};
    var raw = u.raw || {};
    var meta = raw.user_metadata || {};
    var email = u.email || raw.email || meta.email || savedEmail || '';
    var name = u.name || raw.name || meta.name || meta.username || (email ? String(email).split('@')[0] : '');
    return { id: u.id || raw.sub || raw.id || '', name: name || '已登录用户', email: email, avatarUrl: u.avatarUrl || u.avatar_url || '' };
  }

  function errorText(err) {
    if (!err) return '操作失败，请稍后重试';
    var msg = typeof err === 'string' ? err : (err.message || err.error_description || err.error || err.code || '');
    var s = String(msg || '');
    if (/invalid_username_or_password|username or password incorrect|INVALID_USERNAME_OR_PASSWORD/i.test(s)) return '邮箱或密码不正确，请重试';
    if (/already exists|user.*exist|EMAIL_EXISTS|already registered|already been registered|email.*taken/i.test(s)) return '这个邮箱已经注册过了，请直接登录';
    if (/verification|验证码/i.test(s) && !/requires|verificationToken/i.test(s)) return '验证码不正确或已过期，请重新获取';
    if (/password/i.test(s) && /(weak|short|invalid|at least|least|require|length|too small|strength)/i.test(s)) return '密码不符合要求，请至少输入 6 位';
    if (/rate|too many|frequent|quota|limit/i.test(s)) return '操作太频繁或额度不足，请稍后再试';
    if (/network|failed to fetch|timed out|timeout|offline/i.test(s)) return '网络连接失败，请检查网络后重试';
    if (/requires oauthRelayBaseUrl|WebCrypto|insecure/i.test(s)) return '当前环境不支持登录，请在线上地址的浏览器中登录';
    if (/login_required|unauthenticated|invalid_grant|未登录/i.test(s)) return '登录已失效，请重新登录';
    if (/42P01|does not exist/i.test(s)) return '云端数据表尚未就绪，请稍后重试';
    if (/42501|row-level|permission denied|RLS/i.test(s)) return '没有权限访问云端数据，请重新登录后再试';
    if (/requires a password|requires email|invalid.*email/i.test(s)) return '请输入正确的邮箱地址';
    if (/未打开|not enabled|disabled/i.test(s)) return s;
    return s || '操作失败，请稍后重试';
  }

  function isPublishedOrigin() {
    try { return location.origin === new URL(PUBLIC_CONFIG.endpoint).origin; } catch (e) { return false; }
  }

  /* 线上域名必须登录后才能进入应用；本地文件与预览窗口放行，便于开发 */
  function gate() { return isPublishedOrigin(); }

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
    var customMap = {};
    (local.custom || []).concat(remote.custom || []).forEach(function (x) {
      if (!x || !x.w) return;
      var k = HYStore.normWord(x.w);
      if (!k) return;
      if (!customMap[k]) customMap[k] = { w: k, ex: String(x.ex || '').slice(0, 200), ts: num(x.ts) };
      else { if (!customMap[k].ex && x.ex) customMap[k].ex = String(x.ex).slice(0, 200); customMap[k].ts = Math.max(num(customMap[k].ts), num(x.ts)); }
    });
    var custom = Object.keys(customMap).map(function (k) { return customMap[k]; }).sort(function (a, b) { return b.ts - a.ts; });
    return {
      vocab: vocab,
      sessions: mergeList(local.sessions, remote.sessions, keyOfSess),
      drills: mergeList(local.drills, remote.drills, keyOfDrill),
      days: days,
      settings: settings,
      custom: custom,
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

    var u = userOf(session), uid = u.id;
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
      return pushState(c, HYStore.state, u.email || u.name || null);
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
    if (!session) { toast('请先登录账号', 'warn', 2200); return Promise.resolve(false); }
    if (state.busy) return Promise.resolve(false);
    return syncCycle().then(function (ok) {
      if (ok) toast('已同步到云端', 'ok', 2000);
      else toast(state.error || '同步失败，请稍后重试', 'warn', 3200);
      return ok;
    });
  }

  /* ---------------- 账号体系：邮箱 + 密码 ---------------- */
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim()); }

  function notOnline() {
    return '请通过线上地址 ' + PUBLIC_CONFIG.endpoint + ' 打开后再登录（本机文件或预览窗口无法连接账号服务）';
  }

  function setSession(s) {
    session = s || null;
    if (!session) { state.status = 'guest'; state.at = 0; }
  }

  function enterWithSession(s) {
    setSession(s);
    state.busy = false;
    state.status = 'syncing';
    state.error = '';
    emit();
    return syncCycle().then(function (ok) {
      return { ok: true, synced: ok };
    });
  }

  /* 邮箱 + 密码登录 */
  function signInWithPassword(email, password) {
    email = String(email || '').trim();
    if (!validEmail(email)) return Promise.resolve({ ok: false, error: '请输入正确的邮箱地址' });
    if (!password) return Promise.resolve({ ok: false, error: '请输入密码' });
    if (!isPublishedOrigin()) return Promise.resolve({ ok: false, error: notOnline() });
    var c = getCloud();
    if (!c) { state.error = sdkError; emit(); return Promise.resolve({ ok: false, error: sdkError }); }
    state.busy = true; state.error = ''; emit();
    return Promise.resolve(c.auth.signInWithPassword({ email: email, password: password })).then(function (res) {
      if (!res || res.error) {
        state.busy = false;
        var msg = errorText(res && res.error);
        state.error = msg; emit();
        return { ok: false, error: msg };
      }
      savedEmail = email;
      return enterWithSession(res.data);
    }).catch(function (err) {
      state.busy = false;
      var msg = errorText(err); state.error = msg; emit();
      return { ok: false, error: msg };
    });
  }

  /* 发送邮箱验证码：mode = 'signup'（注册）| 'reset'（找回密码） */
  function sendCode(email, mode) {
    email = String(email || '').trim();
    mode = mode === 'reset' ? 'reset' : 'signup';
    if (!validEmail(email)) return Promise.resolve({ ok: false, error: '请输入正确的邮箱地址' });
    if (!isPublishedOrigin()) return Promise.resolve({ ok: false, error: notOnline() });
    var c = getCloud();
    if (!c) { state.error = sdkError; emit(); return Promise.resolve({ ok: false, error: sdkError }); }
    state.busy = true; state.error = ''; emit();
    if (mode === 'reset') {
      return Promise.resolve(c.auth.resetPasswordForEmail(email)).then(function (res) {
        state.busy = false;
        if (!res || res.error || !res.data || typeof res.data.updateUser !== 'function') {
          var msg = errorText(res && res.error); state.error = msg; emit();
          return { ok: false, error: msg };
        }
        pendingReset = { email: email, updateUser: res.data.updateUser };
        emit();
        return { ok: true };
      }).catch(function (err) {
        state.busy = false;
        var msg = errorText(err); state.error = msg; emit();
        return { ok: false, error: msg };
      });
    }
    return Promise.resolve(c.auth.sendOtp({ email: email })).then(function (res) {
      state.busy = false;
      if (!res || res.error || !res.data || !res.data.verificationId) {
        var msg = errorText(res && res.error); state.error = msg; emit();
        return { ok: false, error: msg };
      }
      pendingSignup = { email: email, verificationId: res.data.verificationId, isExistingUser: res.data.isExistingUser === true };
      emit();
      return { ok: true, isExistingUser: pendingSignup.isExistingUser };
    }).catch(function (err) {
      state.busy = false;
      var msg = errorText(err); state.error = msg; emit();
      return { ok: false, error: msg };
    });
  }

  /* 注册：验证邮箱验证码并设置密码，成功后自动登录 */
  function verifySignup(code, password) {
    code = String(code || '').trim();
    var p = pendingSignup;
    if (!p) return Promise.resolve({ ok: false, error: '请先获取邮箱验证码' });
    if (!code) return Promise.resolve({ ok: false, error: '请输入邮箱验证码' });
    if (!p.isExistingUser && (!password || String(password).length < 6)) return Promise.resolve({ ok: false, error: '请设置至少 6 位的密码' });
    if (!isPublishedOrigin()) return Promise.resolve({ ok: false, error: notOnline() });
    var c = getCloud();
    if (!c) return Promise.resolve({ ok: false, error: sdkError });
    state.busy = true; state.error = ''; emit();
    return Promise.resolve(c.auth.verifyOtp({
      email: p.email, verificationId: p.verificationId, isExistingUser: p.isExistingUser,
      token: code, password: p.isExistingUser ? undefined : password
    })).then(function (res) {
      if (!res || res.error) {
        state.busy = false;
        var msg = errorText(res && res.error); state.error = msg; emit();
        return { ok: false, error: msg };
      }
      pendingSignup = null;
      savedEmail = p.email;
      return enterWithSession(res.data);
    }).catch(function (err) {
      state.busy = false;
      var msg = errorText(err); state.error = msg; emit();
      return { ok: false, error: msg };
    });
  }

  /* 找回密码：邮箱验证码 + 新密码，成功后自动登录 */
  function resetPassword(code, newPassword) {
    code = String(code || '').trim();
    var p = pendingReset;
    if (!p) return Promise.resolve({ ok: false, error: '请先获取邮箱验证码' });
    if (!code) return Promise.resolve({ ok: false, error: '请输入邮箱验证码' });
    if (!newPassword || String(newPassword).length < 6) return Promise.resolve({ ok: false, error: '请设置至少 6 位的新密码' });
    if (!isPublishedOrigin()) return Promise.resolve({ ok: false, error: notOnline() });
    var c = getCloud();
    if (!c) return Promise.resolve({ ok: false, error: sdkError });
    state.busy = true; state.error = ''; emit();
    return Promise.resolve(p.updateUser({ nonce: code, password: newPassword })).then(function (res) {
      if (!res || res.error) {
        state.busy = false;
        var msg = errorText(res && res.error); state.error = msg; emit();
        return { ok: false, error: msg };
      }
      pendingReset = null;
      savedEmail = p.email;
      return enterWithSession(res.data);
    }).catch(function (err) {
      state.busy = false;
      var msg = errorText(err); state.error = msg; emit();
      return { ok: false, error: msg };
    });
  }

  /* 登录后修改密码 */
  function changePassword(oldPassword, newPassword) {
    if (!oldPassword) return Promise.resolve({ ok: false, error: '请输入当前密码' });
    if (!newPassword || String(newPassword).length < 6) return Promise.resolve({ ok: false, error: '新密码至少 6 位' });
    if (oldPassword === newPassword) return Promise.resolve({ ok: false, error: '新密码不能和当前密码相同' });
    var c = getCloud();
    if (!c) return Promise.resolve({ ok: false, error: sdkError || '云服务不可用' });
    return Promise.resolve(c.auth.resetPasswordForOld({ oldPassword: oldPassword, newPassword: newPassword })).then(function (res) {
      if (!res || res.error) return { ok: false, error: errorText(res && res.error) };
      return { ok: true };
    }).catch(function (err) {
      return { ok: false, error: errorText(err) };
    });
  }

  function signOut() {
    var c = getCloud();
    clearTimeout(timer); timer = null; dirty = false;
    pendingSignup = null; pendingReset = null;
    if (!c) { setSession(null); state.busy = false; state.error = ''; emit(); return Promise.resolve(); }
    return Promise.resolve(c.auth.signOut()).catch(function () { }).then(function () {
      setSession(null);
      savedEmail = '';
      state.busy = false;
      state.error = '';
      emit();
    });
  }

  /* 启动：恢复已有会话并同步；完成后把 ready 置为 true */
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
      Promise.resolve(c.auth.getSession()).then(function (res) {
        if (res && res.error) {
          setSession(null);
          if (isPublishedOrigin()) state.error = errorText(res.error);
          emit();
          return false;
        }
        var s = res && res.data ? res.data : null;
        if (!s || !s.user || s.user.isAnonymous) {
          setSession(null);
          emit();
          return false;
        }
        setSession(s);
        state.status = 'syncing';
        emit();
        return Promise.resolve(c.auth.getUser()).then(function (ur) {
          if (ur && ur.data) {
            if (!session.user) session.user = {};
            if (ur.data.email) { session.user.email = ur.data.email; if (!session.user.name) session.user.name = ur.data.name || ''; }
            savedEmail = session.user.email || savedEmail;
          }
        }).catch(function () { }).then(function () { return syncCycle(); });
      }).catch(function (err) {
        setSession(null);
        if (isPublishedOrigin()) state.error = errorText(err);
        emit();
        return false;
      }).then(function (ok) {
        state.ready = true;
        emit();
        resolve(!!ok);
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
      if (gate()) {
        html = '<div class="sc-ico">' + icon('cloud', 16) + '</div><div><b>请先登录</b><small>登录后保存学习进度</small></div>';
      } else {
        html = '<div class="sc-ico">' + icon('cloud', 16) + '</div><div><b>本地预览模式</b><small>登录请到线上地址</small></div>';
      }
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
    gate: gate,
    signInWithPassword: signInWithPassword,
    sendCode: sendCode,
    verifySignup: verifySignup,
    resetPassword: resetPassword,
    changePassword: changePassword,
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

  /* SDK 已在本文件之前同步加载；这里立即开始恢复会话 */
  init();
})();

/* 记住上次登录的账号密码：仅保存在本机浏览器，打开登录页时自动填入 */
window.HYCred = (function () {
  var KEY = 'huiyan_remember_v1';
  function enc(s) { try { return btoa(unescape(encodeURIComponent(String(s || '')))); } catch (e) { return ''; } }
  function dec(s) { try { return decodeURIComponent(escape(atob(String(s || '')))); } catch (e) { return ''; } }
  return {
    load: function () {
      try {
        var raw = localStorage.getItem(KEY);
        if (!raw) return null;
        var o = JSON.parse(raw);
        if (!o || !o.email) return null;
        return { email: String(o.email), password: dec(o.pwd), on: o.on !== false };
      } catch (e) { return null; }
    },
    save: function (email, password) {
      try { localStorage.setItem(KEY, JSON.stringify({ email: String(email || ''), pwd: enc(password), on: true })); } catch (e) { }
    },
    clear: function () { try { localStorage.removeItem(KEY); } catch (e) { } },
    updatePassword: function (password) {
      try {
        var raw = localStorage.getItem(KEY);
        if (!raw) return;
        var o = JSON.parse(raw);
        o.pwd = enc(password); o.on = true;
        localStorage.setItem(KEY, JSON.stringify(o));
      } catch (e) { }
    }
  };
})();
