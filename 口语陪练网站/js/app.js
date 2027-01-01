/* 应用入口：导航框架 + hash 路由 + 登录拦截（线上域名必须登录后进入） */
(function () {
  var NAV = [
    { r: 'home', label: '首页', icon: 'home' },
    { r: 'meetings', label: '会议模拟', icon: 'chat' },
    { r: 'vocab', label: '3000 词库', icon: 'book' },
    { r: 'drill', label: '词汇训练', icon: 'bolt' },
    { r: 'phrases', label: '会议句型', icon: 'quote' },
    { r: 'plan', label: '8 周计划', icon: 'calendar' },
    { r: 'history', label: '练习记录', icon: 'clock' },
    { r: 'account', label: '账号与同步', icon: 'cloud' }
  ];
  var TABS = ['home', 'meetings', 'vocab', 'drill', 'phrases', 'account'];
  var views = window.HY.views = window.HY.views || {};
  var cleanup = null;
  var current = 'home';
  var lastSigned = null;

  function brandSvg() {
    return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<rect x="3" y="10" width="3" height="6" rx="1.5" fill="currentColor"/>' +
      '<rect x="8" y="5" width="3" height="14" rx="1.5" fill="currentColor"/>' +
      '<rect x="13" y="8" width="3" height="10" rx="1.5" fill="currentColor"/>' +
      '<rect x="18" y="11" width="3" height="4" rx="1.5" fill="currentColor"/>' +
      '</svg>';
  }

  function buildFrame() {
    var side = document.getElementById('sidebar');
    var tabs = document.getElementById('tabbar');
    side.innerHTML =
      '<a class="brand" href="#/home"><span class="brand-mark">' + brandSvg() + '</span>' +
      '<span class="brand-text"><strong>会言</strong><small>WORKPLACE ENGLISH</small></span></a>' +
      '<nav class="nav" aria-label="主导航">' +
      NAV.map(function (n) {
        return '<a class="nav-item" data-r="' + n.r + '" href="#/' + n.r + '">' +
          HY.util.icon(n.icon, 19) + '<span>' + n.label + '</span></a>';
      }).join('') +
      '</nav>' +
      '<div class="side-foot" id="side-foot"></div>';

    tabs.innerHTML = TABS.map(function (r) {
      var n = NAV.filter(function (x) { return x.r === r; })[0];
      return '<a class="tab-item" data-r="' + n.r + '" href="#/' + n.r + '">' + HY.util.icon(n.icon, 21) + '<span>' + n.label + '</span></a>';
    }).join('');
  }

  function refreshSide() {
    var foot = document.getElementById('side-foot');
    if (!foot) return;
    var st = HYStore.settings;
    var cloud = (window.HYCloud && HYCloud.sideChip) ? HYCloud.sideChip() : '';
    foot.innerHTML = cloud +
      '<div class="side-streak"><span class="flame">' + HY.util.icon('flame', 16) + '</span>' +
      '<div><b>连续打卡 ' + HYStore.streak() + ' 天</b><small>第 ' + st.curWeek + ' / 8 周 · 已掌握 ' + HYStore.masteredCount() + ' 词</small></div></div>';
  }

  function setActive(name) {
    current = name === 'meeting' ? 'meetings' : name;
    var all = document.querySelectorAll('[data-r]');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var on = el.getAttribute('data-r') === current;
      el.classList.toggle('on', on);
    }
  }

  function parse() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var parts = raw.split('/');
    var name = parts[0] || 'home';
    var arg = parts[1] ? decodeURIComponent(parts[1]) : '';
    if (name === 'meeting' && !arg) name = 'meetings';
    if (!views[name]) name = 'home';
    return { name: name, arg: arg };
  }

  function gated() { return !!(window.HYCloud && HYCloud.gate && HYCloud.gate()); }
  function needLogin() { return gated() && !(window.HYCloud && HYCloud.signedIn); }

  function swapView(cls) {
    var old = document.getElementById('view');
    var el = old.cloneNode(false); /* 每次换新节点，旧视图的事件监听随之释放 */
    old.parentNode.replaceChild(el, old);
    el.className = cls;
    return el;
  }

  function render() {
    if (needLogin()) {
      if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
      document.body.classList.remove('focus');
      document.body.classList.add('auth-lock');
      setActive('login');
      var lel = swapView('view view-login');
      var lret = views.login ? views.login(lel) : '';
      if (typeof lret === 'function') cleanup = lret;
      window.scrollTo(0, 0);
      return;
    }
    var r = parse();
    if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
    document.body.classList.remove('auth-lock');
    if (r.name === 'login') {
      /* 已登录时访问 #/login → 回首页 */
      try { history.replaceState(null, '', '#/home'); } catch (e) { }
      r = { name: 'home', arg: '' };
    }
    document.body.classList.toggle('focus', r.name === 'meeting');
    setActive(r.name);
    var el = swapView('view view-' + r.name);
    var ret = views[r.name](el, r.arg);
    if (typeof ret === 'function') cleanup = ret;
    refreshSide();
    window.scrollTo(0, 0);
  }

  function afterLogin() {
    var h = location.hash;
    if (!h || h === '#/' || h === '#/login') {
      try { history.replaceState(null, '', '#/home'); } catch (e) { }
    }
    render();
  }

  function start() {
    buildFrame();
    window.addEventListener('hashchange', render);
    lastSigned = !!(window.HYCloud && HYCloud.signedIn);
    if (window.HYCloud && HYCloud.onChange) {
      HYCloud.onChange(function () {
        var now = !!HYCloud.signedIn;
        if (gated() && now !== lastSigned) {
          lastSigned = now;
          render();
        }
      });
    }
    if (!location.hash) { try { history.replaceState(null, '', '#/home'); } catch (e) { } }
    render();
    /* 调试 / 无语音环境提示只提示一次 */
    if (!HYSpeech.stt) {
      setTimeout(function () { HY.util.toast('当前浏览器不支持语音识别，会议练习可用键盘输入。推荐 Edge / Chrome。', 'warn', 4200); }, 1200);
    }
  }

  function boot() {
    HY.util.idx();
    var c = window.HYCloud;
    if (c && c.gate && c.gate() && typeof c.init === 'function') {
      /* 线上域名：先等会话恢复完成（有登录直接进应用，没登录显示登录页），避免先闪一下应用内容 */
      Promise.resolve(c.init()).then(start, start);
    } else {
      start();
    }
  }

  window.HY.app = {
    refreshSide: refreshSide,
    go: function (hash) { location.hash = hash; },
    rerender: function () { render(); },
    afterLogin: afterLogin
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
