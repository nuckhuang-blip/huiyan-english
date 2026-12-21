/* 应用入口：导航框架 + hash 路由 */
(function () {
  var NAV = [
    { r: 'home', label: '首页', icon: 'home' },
    { r: 'meetings', label: '会议模拟', icon: 'chat' },
    { r: 'vocab', label: '3000 词库', icon: 'book' },
    { r: 'drill', label: '词汇训练', icon: 'bolt' },
    { r: 'phrases', label: '会议句型', icon: 'quote' },
    { r: 'plan', label: '8 周计划', icon: 'calendar' },
    { r: 'history', label: '练习记录', icon: 'clock' },
    { r: 'account', label: '云同步', icon: 'cloud' }
  ];
  var TABS = ['home', 'meetings', 'vocab', 'drill', 'phrases', 'account'];
  var views = window.HY.views = window.HY.views || {};
  var cleanup = null;
  var current = 'home';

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

  function render() {
    var r = parse();
    if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
    document.body.classList.toggle('focus', r.name === 'meeting');
    setActive(r.name);
    var old = document.getElementById('view');
    var el = old.cloneNode(false); /* 每次换新节点，旧视图的事件监听随之释放 */
    old.parentNode.replaceChild(el, old);
    el.className = 'view view-' + r.name;
    var ret = views[r.name](el, r.arg);
    if (typeof ret === 'function') cleanup = ret;
    refreshSide();
    window.scrollTo(0, 0);
  }

  function boot() {
    HY.util.idx();
    buildFrame();
    window.addEventListener('hashchange', render);
    if (!location.hash) location.hash = '#/home';
    else render();
    /* 调试 / 无语音环境提示只提示一次 */
    if (!HYSpeech.stt) {
      setTimeout(function () { HY.util.toast('当前浏览器不支持语音识别，会议练习可用键盘输入。推荐 Edge / Chrome。', 'warn', 4200); }, 1200);
    }
  }

  window.HY.app = { refreshSide: refreshSide, go: function (hash) { location.hash = hash; }, rerender: function () { render(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
