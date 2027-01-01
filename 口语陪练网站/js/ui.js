/* 通用 UI 工具：图标、toast、进度环、词条标签、HTML 转义 */
(function () {
  var ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.8V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.8"/>',
    chat: '<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9h8M8 12.5h5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21M9 21h6"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z"/><path d="M8 7.5h8M8 11h5"/>',
    bolt: '<path d="M13 2.5 4.5 14H11l-1 7.5L19.5 10H13l0-7.5z"/>',
    quote: '<path d="M4 6h16v10H10l-6 4V6z"/><path d="M8 10h8M8 13h5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M14 14h2M8 17h2"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    volume: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    play: '<path d="M7 4.5v15l12-7.5-12-7.5z" fill="currentColor" stroke="none"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    check: '<path d="m4.5 12.5 5 5 10-11"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    arrowRight: '<path d="M4.5 12h15M13 5.5l6.5 6.5L13 18.5"/>',
    arrowLeft: '<path d="M19.5 12h-15M11 5.5 4.5 12 11 18.5"/>',
    chevronRight: '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
    flame: '<path d="M12 3s5.2 4.2 5.2 9.3A5.2 5.2 0 0 1 12 17.5a5.2 5.2 0 0 1-5.2-5.2c0-1.7.7-2.8 1.6-3.6.1 1.7.9 2.6 1.7 2.6 0-3 1.3-6 1.9-8.3z" fill="currentColor" stroke="none"/>',
    star: '<path d="m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3 6.3 20.3l1.1-6.3L2.8 9.5l6.4-.9L12 2.8z" fill="currentColor" stroke="none"/>',
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10.2 10h.01M13.9 10h.01M17.6 10h.01M7.5 14h9"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
    sparkles: '<path d="M11 3.5 12.8 8l4.5 1.8-4.5 1.8L11 16l-1.8-4.4L4.7 9.8 9.2 8 11 3.5z"/><path d="M18.5 14.5 19.4 17l2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9.9-2.5z"/>',
    flag: '<path d="M5.5 21V4"/><path d="M5.5 4.5h12l-2.5 4 2.5 4h-12"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    lightbulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6h.01"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5v1.5A2.5 2.5 0 0 0 7.5 10M16 6h3v1.5A2.5 2.5 0 0 1 16.5 10"/><path d="M12 13v4M8.5 20h7M10 17h4v3h-4z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M17.5 14.8c2 .7 3.5 2.6 3.5 5.2"/>',
    note: '<path d="M5 3.5h10l4 4V20.5H5V3.5z"/><path d="M15 3.5v4h4M8.5 12h7M8.5 15.5h5"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.5 1.1A4 4 0 0 1 17.5 18.5H7z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path d="M12 14.5v2"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'
  };

  function icon(name, size) {
    var s = size || 20;
    return '<svg class="ic" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var toastTimer = null;
  function toast(msg, type, ms) {
    var root = document.getElementById('toast');
    if (!root) return;
    root.innerHTML = '<div class="toast-in ' + (type || '') + '">' + icon(type === 'warn' ? 'info' : type === 'ok' ? 'check' : 'sparkles', 18) + '<span>' + esc(msg) + '</span></div>';
    root.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { root.classList.remove('show'); }, ms || 2800);
  }

  function stars(n, size) {
    var out = '<span class="stars">';
    for (var i = 1; i <= 5; i++) out += '<span class="st ' + (i <= n ? 'on' : '') + '">' + icon('star', size || 15) + '</span>';
    return out + '</span>';
  }

  /* 环形进度：pct 0-100 */
  function ring(pct, size, stroke, cls) {
    size = size || 92; stroke = stroke || 8;
    var r = (size - stroke) / 2, c = 2 * Math.PI * r;
    var off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    return '<svg class="ring ' + (cls || '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="currentColor" stroke-opacity=".14" stroke-width="' + stroke + '"/>' +
      '<circle class="ring-fg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="currentColor" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
      '</svg>';
  }

  function levelLabel(l) { return l === 1 ? '入门' : l === 2 ? '中级' : '进阶'; }
  function fmtWhen(ts) {
    var d = new Date(ts), now = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    var hm = p(d.getHours()) + ':' + p(d.getMinutes());
    var k = HYStore.dayKey(ts), tk = HYStore.dayKey(), yk = HYStore.dayKey(Date.now() - 86400000);
    if (k === tk) return '今天 ' + hm;
    if (k === yk) return '昨天 ' + hm;
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
  }

  /* 把关键词 key（可能带 a|b 备选）解析成可展示的词条 */
  function keyInfo(key) {
    var alts = String(key).split('|').map(function (x) { return x.trim(); });
    var label = alts[0], entry = null;
    for (var i = 0; i < alts.length; i++) {
      var e = HY.util.byWord[alts[i].toLowerCase()];
      if (e) { label = alts[i]; entry = e; break; }
    }
    return { key: key, label: label, cn: entry ? entry.cn : '', id: entry ? entry.i : null, entry: entry };
  }

  window.HY = window.HY || {};
  window.HY.util = {
    icon: icon, esc: esc, toast: toast, stars: stars, ring: ring,
    levelLabel: levelLabel, fmtWhen: fmtWhen, keyInfo: keyInfo,
    byId: {}, byWord: {},
    idx: function () {
      var self = this;
      self.byId = {}; self.byWord = {};
      (window.HY_VOCAB || []).forEach(function (v) {
        self.byId[v.i] = v;
        self.byWord[v.w.toLowerCase()] = v;
      });
    }
  };
})();
