/* 视图：云同步（登录 / 同步状态 / 本机与云端进度） */
(function () {
  var U = HY.util, V = HY.views = HY.views || {};
  var icon = U.icon, esc = U.esc;

  var SYNC_ITEMS = [
    ['book', '2000 词库进度', '已掌握 / 学习中状态、练习次数与生词本'],
    ['chat', '会议练习记录', '每场得分、逐轮反馈、示范答案'],
    ['bolt', '词汇训练记录', '闪卡 / 听音 / 填空的结果'],
    ['target', '设置与每日打卡', 'AI 声线、语速、当前周次、连续打卡']
  ];

  function fmtAt(ts) {
    if (!ts) return '';
    var d = new Date(ts), now = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    var hm = p(d.getHours()) + ':' + p(d.getMinutes());
    if (d.toDateString() === now.toDateString()) return hm;
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 ' + hm;
  }

  function localSummary() {
    var s = HYStore.state;
    return '<div class="acc-local"><div class="al-h">本机现有进度</div><div class="al-stats">' +
      '<div><b>' + HYStore.masteredCount() + '</b><small>已掌握词</small></div>' +
      '<div><b>' + (s.sessions || []).length + '</b><small>会议记录</small></div>' +
      '<div><b>' + (s.drills || []).length + '</b><small>训练记录</small></div>' +
      '<div><b>' + HYStore.streak() + '</b><small>连续打卡</small></div>' +
      '</div></div>';
  }

  function sideList() {
    return '<aside class="card card-pad acc-side">' +
      '<div class="acc-side-h">' + icon('cloud', 18) + ' 会同步哪些内容</div>' +
      '<ul class="acc-list">' + SYNC_ITEMS.map(function (it) {
        return '<li><span class="al-ico">' + icon(it[0], 16) + '</span><div><b>' + it[1] + '</b><small>' + it[2] + '</small></div></li>';
      }).join('') + '</ul>' +
      '<div class="acc-tip">' + icon('lightbulb', 15) + '<span>数据按账号隔离，只有登录该 WorkBuddy 账号的人能看到你的记录。退出登录后，本机仍保留一份缓存，可以继续离线练习。</span></div>' +
      '</aside>';
  }

  function alerts(c, skipSyncError) {
    var out = '';
    if (!c.isPublishedOrigin()) {
      out += '<div class="acc-alert warn">' + icon('info', 16) + '<span>当前不在线上地址。WorkBuddy 登录和云同步要在 <b>' + esc(c.config.endpoint) + '</b> 打开；在本地文件、预览窗口或 localhost 里会被云端拒绝。现在仍可继续使用，进度只保存在本机。</span></div>';
    }
    if (!skipSyncError && c.lastError) {
      out += '<div class="acc-alert err">' + icon('info', 16) + '<span>' + esc(c.lastError) + '</span></div>';
    }
    return out;
  }

  function signedOutHtml(c) {
    return alerts(c, false) +
      '<div class="acc-grid">' +
        '<section class="card card-pad acc-main">' +
          '<div class="acc-ico">' + icon('cloud', 30) + '</div>' +
          '<h2>登录后开启云同步</h2>' +
          '<p class="acc-desc">使用 WorkBuddy 账号登录。第一次登录时，本机已有的练习记录会自动合并上传，不会丢；之后每次练习都会自动保存到云端。</p>' +
          '<button class="btn btn-primary acc-login-btn" data-act="login"' + (c.busy ? ' disabled' : '') + '>' + icon('user', 16) + (c.busy ? ' 正在发起登录…' : ' 使用 WorkBuddy 登录') + '</button>' +
          '<div class="acc-login-note">' + icon('info', 14) + '<span>不登录也能照常使用，所有功能都在，只是进度只保存在这台设备的浏览器里。</span></div>' +
          localSummary() +
        '</section>' +
        sideList() +
      '</div>';
  }

  function signedInHtml(c) {
    var u = c.user || {};
    var s = HYStore.state;
    var name = u.name || '已登录用户';
    var initial = String(name).slice(0, 1).toUpperCase();
    var avatar = u.avatarUrl
      ? '<img class="acc-ava" src="' + esc(u.avatarUrl) + '" alt="" referrerpolicy="no-referrer">'
      : '<span class="acc-ava acc-ava-fb">' + esc(initial) + '</span>';
    var inlineErr = c.status === 'error'
      ? '<div class="acc-alert err acc-inline-err">' + icon('info', 16) + '<span>' + esc(c.lastError || '同步失败，请稍后重试') + '</span></div>'
      : '';
    return alerts(c, true) +
      '<div class="acc-grid">' +
        '<section class="card card-pad acc-main">' +
          '<div class="acc-user">' + avatar +
            '<div class="acc-user-txt"><b>' + esc(name) + '</b><small>WorkBuddy 账号 · 云同步已开启</small></div>' +
            '<span class="acc-pill ' + c.status + '"><i></i>' + esc(c.statusLabel()) + '</span>' +
          '</div>' +
          '<div class="acc-sync-row">' +
            '<div><div class="acc-k">最近同步</div><div class="acc-v">' + (c.at ? fmtAt(c.at) : '刚刚') + '</div></div>' +
            '<div><div class="acc-k">本机记录</div><div class="acc-v">' + (s.sessions || []).length + ' 场会议 · ' + (s.drills || []).length + ' 次训练</div></div>' +
            '<div><div class="acc-k">云端备份</div><div class="acc-v">' + (c.status === 'error' ? '上次上传失败' : '学习进度已保存') + '</div></div>' +
          '</div>' +
          inlineErr +
          '<div class="acc-actions">' +
            '<button class="btn btn-primary" data-act="sync"' + (c.busy ? ' disabled' : '') + '>' + icon('refresh', 15) + (c.busy ? ' 同步中…' : ' 立即同步') + '</button>' +
            '<button class="btn btn-ghost" data-act="logout"' + (c.busy ? ' disabled' : '') + '>退出登录</button>' +
          '</div>' +
          '<div class="acc-login-note">' + icon('info', 14) + '<span>退出登录只退出账号，本机记录仍会保留；下次登录同一账号会从云端恢复并合并。</span></div>' +
          localSummary() +
        '</section>' +
        sideList() +
      '</div>';
  }

  V.account = function (el) {
    function paint() {
      var c = window.HYCloud;
      var head = '<header class="page-head"><div><div class="eyebrow">CLOUD SYNC · 云同步</div><h1 class="page-title">让学习进度跟着账号走</h1>' +
        '<p class="page-sub">登录 WorkBuddy 账号后，词汇掌握、会议和训练记录、设置与每日打卡会自动保存到云端。换设备、换浏览器，登录同一个账号就能接着练。</p></div></header>';
      if (!c) {
        el.innerHTML = head + '<section class="card card-pad acc-main"><h2>云服务未加载</h2><p class="acc-desc">请刷新页面重试；当前仍可继续使用本机记录。</p></section>';
        return;
      }
      if (!c.ready) {
        el.innerHTML = head + '<section class="card card-pad acc-main"><div class="acc-loading">正在连接云服务…</div></section>';
        return;
      }
      el.innerHTML = head + (c.signedIn ? signedInHtml(c) : signedOutHtml(c));
    }

    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'login') HYCloud.signIn();
      else if (act === 'sync') HYCloud.syncNow();
      else if (act === 'logout') {
        if (window.confirm('退出登录后，本机仍会保留学习记录。确定退出吗？')) HYCloud.signOut();
      }
    });

    var unsub = HYCloud && HYCloud.onChange ? HYCloud.onChange(paint) : function () { };
    paint();
    return function () { if (unsub) unsub(); };
  };
})();
