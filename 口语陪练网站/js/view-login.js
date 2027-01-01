/* 视图：登录 / 注册 / 找回密码（邮箱 + 密码，WorkBuddy 云服务账号体系） */
(function () {
  var U = HY.util, V = HY.views = HY.views || {};
  var icon = U.icon, esc = U.esc;

  function brandSvg() {
    return '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<rect x="3" y="10" width="3" height="6" rx="1.5" fill="currentColor"/>' +
      '<rect x="8" y="5" width="3" height="14" rx="1.5" fill="currentColor"/>' +
      '<rect x="13" y="8" width="3" height="10" rx="1.5" fill="currentColor"/>' +
      '<rect x="18" y="11" width="3" height="4" rx="1.5" fill="currentColor"/>' +
      '</svg>';
  }

  var HEAD = {
    login: ['登录你的学习账号', '输入邮箱和密码，继续上次的练习进度。'],
    signup: ['注册学习账号', '用邮箱验证码验证后设置密码，注册成功会自动登录。'],
    reset: ['找回密码', '通过邮箱验证码重置密码，重置成功会自动登录。']
  };

  V.login = function (el) {
    var tab = 'login';
    var err = '', msg = '';
    var saved = (window.HYCred && window.HYCred.load()) || null;
    var lastEmail = saved ? saved.email : '';
    var lastPwd = saved ? saved.password : '';
    var remember = saved ? saved.on : true;
    var sent = null;            /* { kind:'signup'|'reset', email } */
    var cd = 0, cdTimer = null;

    function stopCd() { if (cdTimer) { clearInterval(cdTimer); cdTimer = null; } }
    function tick() {
      var b = el.querySelector('#au-send');
      if (!b) return;
      if (cd > 0) { b.disabled = true; b.textContent = cd + 's 后重发'; }
      else { b.disabled = false; b.textContent = '获取验证码'; }
    }
    function startCd() {
      cd = 60; tick();
      stopCd();
      cdTimer = setInterval(function () { cd--; if (cd <= 0) { cd = 0; stopCd(); } tick(); }, 1000);
    }
    function val(sel) { var n = el.querySelector(sel); return n ? String(n.value || '').trim() : ''; }

    function formHtml() {
      if (tab === 'login') {
        return '<form class="auth-form" data-form="login" novalidate>' +
          '<label class="auth-field"><span>邮箱</span><input id="au-email" type="email" inputmode="email" autocomplete="username" placeholder="name@example.com" value="' + esc(lastEmail) + '" required></label>' +
          '<label class="auth-field"><span>密码</span><input id="au-pwd" type="password" autocomplete="current-password" placeholder="请输入密码" value="' + esc(lastPwd) + '" required></label>' +
          '<label class="auth-remember"><input type="checkbox" id="au-remember"' + (remember ? ' checked' : '') + '><span>记住账号和密码<small>仅保存在本机浏览器，下次自动填入</small></span></label>' +
          '<button class="btn btn-primary auth-submit" type="submit">登录</button>' +
          '</form>';
      }
      var isReset = tab === 'reset';
      return '<form class="auth-form" data-form="' + tab + '" novalidate>' +
        '<label class="auth-field"><span>邮箱</span><input id="au-email" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com" value="' + esc(lastEmail) + '" required></label>' +
        '<label class="auth-field"><span>邮箱验证码</span><div class="auth-code"><input id="au-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="输入邮件里的验证码" required><button class="btn btn-ghost auth-send" type="button" id="au-send"' + (cd > 0 ? ' disabled' : '') + '>' + (cd > 0 ? cd + 's 后重发' : '获取验证码') + '</button></div></label>' +
        '<label class="auth-field"><span>' + (isReset ? '新密码' : '设置密码') + '</span><input id="au-pwd" type="password" autocomplete="new-password" placeholder="至少 6 位" required></label>' +
        '<label class="auth-field"><span>确认密码</span><input id="au-pwd2" type="password" autocomplete="new-password" placeholder="再输入一次密码" required></label>' +
        '<button class="btn btn-primary auth-submit" type="submit">' + (isReset ? '重置密码并登录' : '注册并登录') + '</button>' +
        '</form>';
    }

    function paint() {
      var h = HEAD[tab];
      el.innerHTML =
        '<div class="auth-wrap">' +
          '<div class="auth-card card">' +
            '<div class="auth-brand"><span class="auth-logo">' + brandSvg() + '</span><div><b>会言</b><small>货代职场口语陪练</small></div></div>' +
            '<h1 class="auth-title">' + h[0] + '</h1>' +
            '<p class="auth-sub">' + h[1] + '</p>' +
            '<div class="auth-tabs" role="tablist">' +
              '<button type="button" data-tab="login" class="' + (tab === 'login' ? 'on' : '') + '">登录</button>' +
              '<button type="button" data-tab="signup" class="' + (tab === 'signup' ? 'on' : '') + '">注册账号</button>' +
              '<button type="button" data-tab="reset" class="' + (tab === 'reset' ? 'on' : '') + '">忘记密码</button>' +
            '</div>' +
            (msg ? '<div class="auth-msg ok">' + icon('check', 15) + '<span>' + esc(msg) + '</span></div>' : '') +
            (err ? '<div class="auth-msg err">' + icon('info', 15) + '<span>' + esc(err) + '</span></div>' : '') +
            formHtml() +
            (tab === 'login'
              ? '<div class="auth-foot">还没有账号？<button type="button" class="auth-link" data-tab="signup">立即注册</button><span>·</span><button type="button" class="auth-link" data-tab="reset">忘记密码</button></div>'
              : '<div class="auth-foot">已有账号？<button type="button" class="auth-link" data-tab="login">返回登录</button></div>') +
            '<div class="auth-note">' + icon('info', 13) + '<span>登录后，词库进度、场景练习与训练记录会保存到你的账号，换设备登录也能接着练。</span></div>' +
          '</div>' +
          '<div class="auth-side">' +
            '<div class="auth-side-k">一个账号，记录你的每一步</div>' +
            '<ul>' +
              '<li><b>3000 词库</b><span>已掌握 / 学习中状态、生词本与练习次数</span></li>' +
              '<li><b>30 场货代场景</b><span>每场得分、逐轮反馈与双示范对照</span></li>' +
              '<li><b>8 周计划</b><span>当前周次、每日打卡与云同步</span></li>' +
            '</ul>' +
          '</div>' +
        '</div>';
    }

    function busy(on, text) {
      var f = el.querySelector('.auth-form');
      if (!f) return;
      var btn = f.querySelector('.auth-submit');
      if (btn) { btn.disabled = !!on; if (on && text) btn.textContent = text; else if (!on) btn.textContent = tab === 'login' ? '登录' : (tab === 'reset' ? '重置密码并登录' : '注册并登录'); }
    }

    el.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'au-remember') remember = !!e.target.checked;
    });

    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-tab]');
      if (t) {
        var nt = t.getAttribute('data-tab');
        tab = (nt === 'signup' || nt === 'reset') ? nt : 'login';
        msg = ''; err = ''; sent = null; stopCd(); cd = 0;
        paint();
        var first = el.querySelector('#au-email');
        if (first && lastEmail) { try { first.focus(); first.setSelectionRange(first.value.length, first.value.length); } catch (x) { } }
        return;
      }
      var s = e.target.closest('#au-send');
      if (s) {
        var email = val('#au-email');
        lastEmail = email;
        if (!email) { err = '请先输入邮箱'; msg = ''; paint(); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err = '邮箱格式不正确，请检查一下'; msg = ''; paint(); return; }
        err = ''; msg = '';
        s.disabled = true; s.textContent = '发送中…';
        var mode = tab === 'reset' ? 'reset' : 'signup';
        Promise.resolve(HYCloud.sendCode(email, mode)).then(function (res) {
          if (!res || !res.ok) {
            err = (res && res.error) || '验证码发送失败，请稍后重试'; msg = '';
            paint();
            return;
          }
          if (mode === 'signup' && res.isExistingUser) {
            /* 邮箱已注册：切回登录并提示 */
            tab = 'login'; sent = null;
            msg = '这个邮箱已经注册过了，请输入密码登录；忘记密码可以点「忘记密码」重置。';
            err = '';
            paint();
            return;
          }
          sent = { kind: mode, email: email };
          msg = '验证码已发送到 ' + email + '，请查收邮件（10 分钟内有效；没收到可以看看垃圾箱）。';
          paint();
          startCd();
          var c = el.querySelector('#au-code'); if (c) { try { c.focus(); } catch (x) { } }
        });
      }
    });

    el.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!e.target.closest('.auth-form')) return;
      var form = e.target.closest('.auth-form');
      var kind = form.getAttribute('data-form');
      err = ''; msg = '';
      var email = val('#au-email');
      lastEmail = email;
      if (!email) { err = '请输入邮箱'; paint(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err = '邮箱格式不正确，请检查一下'; paint(); return; }

      if (kind === 'login') {
        var pwd = val('#au-pwd');
        lastPwd = pwd;
        var cb = el.querySelector('#au-remember');
        if (cb) remember = !!cb.checked;
        if (!pwd) { err = '请输入密码'; paint(); return; }
        busy(true, '登录中…');
        Promise.resolve(HYCloud.signInWithPassword(email, pwd)).then(function (res) {
          if (!res || !res.ok) { err = (res && res.error) || '登录失败，请稍后重试'; paint(); return; }
          if (window.HYCred) { if (remember) HYCred.save(email, pwd); else HYCred.clear(); }
          if (window.HY && HY.app && HY.app.afterLogin) HY.app.afterLogin();
        });
        return;
      }

      var code = val('#au-code');
      var p1 = val('#au-pwd'), p2 = val('#au-pwd2');
      if (!sent || sent.kind !== kind || sent.email !== email) { err = '请先点击「获取验证码」获取邮箱验证码'; paint(); return; }
      if (!code) { err = '请输入邮箱验证码'; paint(); return; }
      if (!p1 || p1.length < 6) { err = '密码至少 6 位'; paint(); return; }
      if (p1 !== p2) { err = '两次输入的密码不一致，请检查一下'; paint(); return; }
      busy(true, kind === 'reset' ? '重置中…' : '注册中…');
      var call = kind === 'reset' ? HYCloud.resetPassword(code, p1) : HYCloud.verifySignup(code, p1);
      Promise.resolve(call).then(function (res) {
        if (!res || !res.ok) { err = (res && res.error) || '操作失败，请稍后重试'; paint(); return; }
        if (window.HYCred) HYCred.save(email, p1);
        if (window.HY && HY.app && HY.app.afterLogin) HY.app.afterLogin();
      });
    });

    var unsub = (window.HYCloud && HYCloud.onChange) ? HYCloud.onChange(function () {
      /* 会话失效（如被退出）时刷新按钮状态 */
      if (!HYCloud.signedIn && el.isConnected) { /* 保持在登录页即可 */ }
    }) : function () { };

    paint();

    return function () { stopCd(); if (unsub) unsub(); };
  };
})();
