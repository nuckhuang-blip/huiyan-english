/* 视图：账号与云同步（邮箱账号信息 / 同步状态 / 修改密码 / 退出登录） */
(function () {
  var U = HY.util, V = HY.views = HY.views || {};
  var icon = U.icon, esc = U.esc;

  var SYNC_ITEMS = [
    ['book', '3000 词库进度', '已掌握 / 学习中状态、练习次数与生词本'],
    ['chat', '场景练习记录', '每场得分、逐轮反馈、示范答案'],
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
      '<div><b>' + (s.sessions || []).length + '</b><small>练习记录</small></div>' +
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
      '<div class="acc-tip">' + icon('lightbulb', 15) + '<span>数据按账号隔离，只有登录该账号的人能看到你的记录。退出登录后本机仍保留一份缓存，下次登录同一账号会与云端合并。</span></div>' +
      '</aside>';
  }

  V.account = function (el) {
    var pwdMsg = '', pwdErr = false;

    function alerts(c) {
      var out = '';
      if (!c.isPublishedOrigin()) {
        out += '<div class="acc-alert warn">' + icon('info', 16) + '<span>当前是本地预览模式（不在线上地址）。账号登录与云同步要在 <b>' + esc(c.config.endpoint) + '</b> 打开；本地预览不拦截登录，进度只保存在本机。</span></div>';
      }
      if (c.signedIn && c.lastError && c.status === 'error') {
        out += '<div class="acc-alert err">' + icon('info', 16) + '<span>' + esc(c.lastError) + '</span></div>';
      }
      return out;
    }

    function signedOutHtml(c) {
      return alerts(c) +
        '<div class="acc-grid">' +
          '<section class="card card-pad acc-main">' +
            '<div class="acc-ico">' + icon('user', 30) + '</div>' +
            '<h2>登录后开启云同步</h2>' +
            '<p class="acc-desc">使用邮箱和密码登录。第一次登录时，本机已有的练习记录会自动合并上传，不会丢；之后每次练习都会自动保存到你的账号。</p>' +
            '<a class="btn btn-primary acc-login-btn" href="' + esc(c.config.endpoint) + '/" target="_blank" rel="noopener">' + icon('user', 16) + ' 打开线上版登录</a>' +
            '<div class="acc-login-note">' + icon('info', 14) + '<span>本地预览模式下所有功能都能用，只是进度只保存在这台设备的浏览器里。</span></div>' +
            localSummary() +
          '</section>' +
          sideList() +
        '</div>';
    }

    function signedInHtml(c) {
      var u = c.user || {};
      var s = HYStore.state;
      var name = u.name || '已登录用户';
      var email = u.email || '';
      var initial = String(name || email || 'U').slice(0, 1).toUpperCase();
      var avatar = u.avatarUrl
        ? '<img class="acc-ava" src="' + esc(u.avatarUrl) + '" alt="" referrerpolicy="no-referrer">'
        : '<span class="acc-ava acc-ava-fb">' + esc(initial) + '</span>';
      var inlineErr = c.status === 'error'
        ? '<div class="acc-alert err acc-inline-err">' + icon('info', 16) + '<span>' + esc(c.lastError || '同步失败，请稍后重试') + '</span></div>'
        : '';
      return alerts(c) +
        '<div class="acc-grid">' +
          '<section class="card card-pad acc-main">' +
            '<div class="acc-user">' + avatar +
              '<div class="acc-user-txt"><b>' + esc(name) + '</b><small>' + (email ? esc(email) + ' · ' : '') + '邮箱账号 · 云同步已开启</small></div>' +
              '<span class="acc-pill ' + c.status + '"><i></i>' + esc(c.statusLabel()) + '</span>' +
            '</div>' +
            '<div class="acc-sync-row">' +
              '<div><div class="acc-k">最近同步</div><div class="acc-v">' + (c.at ? fmtAt(c.at) : '刚刚') + '</div></div>' +
              '<div><div class="acc-k">本机记录</div><div class="acc-v">' + (s.sessions || []).length + ' 场练习 · ' + (s.drills || []).length + ' 次训练</div></div>' +
              '<div><div class="acc-k">云端备份</div><div class="acc-v">' + (c.status === 'error' ? '上次上传失败' : '学习进度已保存') + '</div></div>' +
            '</div>' +
            inlineErr +
            '<div class="acc-actions">' +
              '<button class="btn btn-primary" data-act="sync"' + (c.busy ? ' disabled' : '') + '>' + icon('refresh', 15) + (c.busy ? ' 同步中…' : ' 立即同步') + '</button>' +
              '<button class="btn btn-ghost" data-act="logout"' + (c.busy ? ' disabled' : '') + '>退出登录</button>' +
            '</div>' +
            '<div class="acc-login-note">' + icon('info', 14) + '<span>退出登录只退出账号，本机记录仍会保留；下次登录同一账号会从云端恢复并合并。</span></div>' +

            '<div class="acc-pwd">' +
              '<div class="acc-pwd-h">' + icon('lock', 16) + ' 修改密码</div>' +
              '<form class="acc-pwd-form" id="pwd-form" novalidate>' +
                '<label class="acc-pwd-field"><span>当前密码</span><input id="pw-old" type="password" autocomplete="current-password" placeholder="输入当前密码"></label>' +
                '<label class="acc-pwd-field"><span>新密码</span><input id="pw-new" type="password" autocomplete="new-password" placeholder="至少 6 位"></label>' +
                '<label class="acc-pwd-field"><span>确认新密码</span><input id="pw-new2" type="password" autocomplete="new-password" placeholder="再输入一次新密码"></label>' +
                '<button class="btn btn-ghost" type="submit" id="pw-submit">' + icon('check', 15) + ' 保存新密码</button>' +
              '</form>' +
              (pwdMsg ? '<div class="acc-pwd-msg ' + (pwdErr ? 'err' : 'ok') + '">' + esc(pwdMsg) + '</div>' : '') +
            '</div>' +
            localSummary() +
          '</section>' +
          sideList() +
        '</div>';
    }

    function paint() {
      var c = window.HYCloud;
      var head = '<header class="page-head"><div><div class="eyebrow">ACCOUNT · 账号与同步</div><h1 class="page-title">你的账号，你的学习进度</h1>' +
        '<p class="page-sub">用邮箱和密码登录后，词汇掌握、场景练习与训练记录、设置和每日打卡都会保存到你的账号。换设备、换浏览器，登录同一个账号就能接着练。</p></div></header>';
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
      if (act === 'sync') HYCloud.syncNow();
      else if (act === 'logout') {
        if (window.confirm('退出登录后需要重新输入邮箱和密码才能进入。确定退出吗？')) HYCloud.signOut();
      }
    });

    el.addEventListener('submit', function (e) {
      if (!e.target || e.target.id !== 'pwd-form') return;
      e.preventDefault();
      var oldP = (el.querySelector('#pw-old') || {}).value || '';
      var n1 = (el.querySelector('#pw-new') || {}).value || '';
      var n2 = (el.querySelector('#pw-new2') || {}).value || '';
      pwdMsg = ''; pwdErr = false;
      if (!oldP) { pwdMsg = '请输入当前密码'; pwdErr = true; paint(); return; }
      if (!n1 || n1.length < 6) { pwdMsg = '新密码至少 6 位'; pwdErr = true; paint(); return; }
      if (n1 !== n2) { pwdMsg = '两次输入的新密码不一致'; pwdErr = true; paint(); return; }
      var btn = el.querySelector('#pw-submit');
      if (btn) { btn.disabled = true; btn.textContent = '保存中…'; }
      Promise.resolve(HYCloud.changePassword(oldP, n1)).then(function (res) {
        if (res && res.ok) { pwdMsg = '密码已修改，下次登录请使用新密码。'; pwdErr = false; if (window.HYCred) HYCred.updatePassword(n1); }
        else { pwdMsg = (res && res.error) || '修改失败，请稍后重试'; pwdErr = true; }
        paint();
      });
    });

    var unsub = HYCloud && HYCloud.onChange ? HYCloud.onChange(paint) : function () { };
    paint();
    return function () { if (unsub) unsub(); };
  };
})();
