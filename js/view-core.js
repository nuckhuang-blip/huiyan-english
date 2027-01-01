/* 视图：首页 / 会议列表 / 会议句型 / 8周计划 / 练习记录 */
(function () {
  var U = HY.util, V = HY.views = HY.views || {};
  var icon = U.icon, esc = U.esc;

  /* ---------- 公共：词条 / 朗读绑定 ---------- */
  U.scenWords = function (sc) {
    var mustSet = {}, seen = {}, out = [];
    sc.turns.forEach(function (t) { if (t.r === 'you') (t.must || []).forEach(function (k) { mustSet[k] = 1; }); });
    sc.turns.forEach(function (t) {
      if (t.r !== 'you') return;
      (t.must || []).concat(t.nice || []).forEach(function (k) {
        var info = U.keyInfo(k), kk = info.label.toLowerCase();
        if (seen[kk]) return; seen[kk] = 1;
        info.bonus = !mustSet[k];
        out.push(info);
      });
    });
    return out;
  };
  U.scenUserCount = function (sc) { return sc.turns.filter(function (t) { return t.r === 'you'; }).length; };
  U.findScen = function (id) { return (window.HY_SCENARIOS || []).filter(function (s) { return s.id === id; })[0]; };
  U.roleAvatar = function (r, size) {
    var s = size || 28;
    return '<span class="ava" style="--h:' + r.hue + ';width:' + s + 'px;height:' + s + 'px;font-size:' + Math.round(s * 0.42) + 'px">' + esc(r.initial || r.name.slice(0, 1)) + '</span>';
  };
  U.bindSay = function (root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-say]');
      if (!b) return;
      e.stopPropagation();
      HYSpeech.speak(b.getAttribute('data-say'));
    });
  };

  var GROUP_LABEL = { internal: '内部会议', client: '客户沟通', ops: '异常与谈判', data: '数据与项目', daily: '日常沟通', visit: '访客接待' };

  /* 首页：云同步入口条（未登录引导开启，已登录显示同步状态） */
  function cloudStrip() {
    var c = window.HYCloud;
    if (!c) return '';
    if (!c.signedIn) {
      var online = !c.isPublishedOrigin || c.isPublishedOrigin();
      var tip = online ? '用 WorkBuddy 账号登录，换电脑、换浏览器也能接着练' : '在线上地址打开才能登录同步；本机进度不受影响';
      return '<a class="cloud-strip" id="cloud-strip" href="#/account">' +
        '<span class="cs-ico">' + icon('cloud', 17) + '</span>' +
        '<span class="cs-txt"><b>开启云同步</b><small>' + esc(tip) + '</small></span>' +
        '<span class="cs-go">去登录 ' + icon('chevronRight', 13) + '</span></a>';
    }
    var u = c.user || {};
    var label = c.statusLabel ? c.statusLabel() : '已开启';
    var err = c.status === 'error' ? ' err' : '';
    return '<a class="cloud-strip on' + err + '" id="cloud-strip" href="#/account">' +
      '<span class="cs-ico">' + icon('cloud', 17) + '</span>' +
      '<span class="cs-txt"><b>云同步 · ' + esc(label) + '</b><small>' + esc(u.name || '已登录') + ' · 学习进度自动保存到云端</small></span>' +
      '<span class="cs-go">查看 ' + icon('chevronRight', 13) + '</span></a>';
  }

  U.cloudStrip = cloudStrip;

  function statCell(iconName, num, unit, label, sub) {
    return '<div class="stat card">' +
      '<div class="stat-ico">' + icon(iconName, 18) + '</div>' +
      '<div class="stat-num">' + num + (unit ? '<small>' + unit + '</small>' : '') + '</div>' +
      '<div class="stat-label">' + label + '</div>' +
      (sub ? '<div class="stat-sub">' + sub + '</div>' : '') + '</div>';
  }

  /* ========================================================= 首页 */
  V.home = function (el) {
    var st = HYStore.settings, wk = st.curWeek;
    var plan = HY_PLAN[wk - 1];
    var ws = HYStore.weekStats(wk);
    var pct = ws.total ? Math.round(ws.mastered / ws.total * 100) : 0;
    var tasks = HYStore.todayTasks();
    var doneCount = (tasks.drill ? 1 : 0) + (tasks.meeting ? 1 : 0) + (tasks.review ? 1 : 0);
    var dayPct = Math.round(doneCount / 3 * 100);

    var list = HY_SCENARIOS.slice();
    var unattempted = list.filter(function (s) { return !HYStore.bestOf(s.id); });
    var pool = unattempted.length ? unattempted : list;
    pool.sort(function (a, b) { return Math.abs(a.week - wk) - Math.abs(b.week - wk) || a.no.localeCompare(b.no); });
    var near = pool.filter(function (s) { return Math.abs(s.week - wk) === Math.abs(pool[0].week - wk); });
    var dayN = Math.floor(Date.now() / 86400000);
    var curSc = near[dayN % near.length];

    function heroHtml() {
      var sc = curSc;
      var uTurns = U.scenUserCount(sc);
      return '<div class="hero-l">' +
        '<div class="eyebrow">TODAY · 今日场景</div>' +
        '<h1 class="hero-title">' + esc(sc.title) + '</h1>' +
        '<div class="hero-en">' + esc(sc.en) + '</div>' +
        '<p class="hero-desc">' + esc(sc.bg) + '</p>' +
        '<div class="hero-meta">' +
          '<span class="glass-chip">' + icon('users', 14) + ' 角色扮演</span>' +
          '<span class="glass-chip">' + icon('mic', 14) + ' ' + uTurns + ' 轮开口</span>' +
          '<span class="glass-chip">' + icon('clock', 14) + ' 约 ' + sc.minutes + ' 分钟</span>' +
          '<span class="glass-chip">难度 · ' + U.levelLabel(sc.level) + '</span>' +
        '</div>' +
        '<div class="hero-cta">' +
          '<a class="btn btn-cream" href="#/meeting/' + sc.id + '">' + icon('play', 15) + ' 开始这场练习</a>' +
          '<button class="btn btn-glass" data-act="another">' + icon('refresh', 15) + ' 换一个</button>' +
        '</div>' +
      '</div>' +
      '<div class="today-card">' +
        '<div class="today-top">' +
          '<div class="today-ring">' + U.ring(dayPct, 96, 9) + '<div class="ring-txt"><b>' + doneCount + '/3</b><small>今日任务</small></div></div>' +
          '<div><div class="today-h">今天的 10 分钟</div><div class="today-s">开口比看懂更重要</div></div>' +
        '</div>' +
        '<div class="today-list">' +
          '<a class="task' + (tasks.drill ? ' on' : '') + '" href="#/drill"><span class="tk">' + icon(tasks.drill ? 'check' : 'bolt', 14) + '</span><span>学 10 个新词</span><small>约 3 分钟</small></a>' +
          '<a class="task' + (tasks.meeting ? ' on' : '') + '" href="#/meeting/' + sc.id + '"><span class="tk">' + icon(tasks.meeting ? 'check' : 'chat', 14) + '</span><span>开口练 1 场场景</span><small>约 ' + sc.minutes + ' 分钟</small></a>' +
          '<a class="task' + (tasks.review ? ' on' : '') + '" href="#/drill/due"><span class="tk">' + icon(tasks.review ? 'check' : 'refresh', 14) + '</span><span>复盘 5 个生词</span><small>约 2 分钟</small></a>' +
        '</div>' +
      '</div>';
    }

    var sess = HYStore.state.sessions;
    var bestAll = 0; sess.forEach(function (s) { if (s.score > bestAll) bestAll = s.score; });
    var avg = HYStore.avgScore();
    var streak = HYStore.streak();
    var mastered = HYStore.masteredCount();

    el.innerHTML =
      '<div class="home">' +
        '<div class="hero" id="hero">' + heroHtml() + '</div>' +
        cloudStrip() +
        '<div class="stats">' +
          statCell('book', mastered, '<span class="of">/' + (window.HY_VOCAB || []).length + '</span>', '已掌握词汇', '学习中 ' + HYStore.learningCount() + ' 个') +
          statCell('chat', sess.length, '<span class="of">场</span>', '已练场景', bestAll ? '最佳单场 ' + bestAll + ' 分' : '还没开始第一场') +
          statCell('target', avg || '—', avg ? '<span class="of">分</span>' : '', '平均得分', sess.length ? '按全部练习记录计算' : '完成练习后自动统计') +
          statCell('flame', streak, '<span class="of">天</span>', '连续打卡', streak ? '保持住，今天别断' : '今天练一场就开始了') +
        '</div>' +
        '<div class="home-grid">' +
          '<section class="card card-pad week-card">' +
            '<div class="wc-head"><div><div class="eyebrow">THIS WEEK · 第 ' + wk + ' 周</div><h3 class="wc-title">' + esc(plan.theme) + '</h3><div class="wc-tag">' + esc(plan.tag) + ' · 词表 ' + plan.range + '</div></div>' +
              '<div class="wc-badge">W' + wk + '</div></div>' +
            '<div class="wc-words">' + plan.words.slice(0, 9).map(function (w) {
              var e = U.byWord[w.toLowerCase()];
              return '<span class="wchip" ' + (e ? 'data-say="' + esc(e.w) + '"' : '') + '>' + esc(w) + (e ? '<i>' + esc(e.cn.split('；')[0]) + '</i>' : '') + '</span>';
            }).join('') + '</div>' +
            '<div class="bar-row"><div class="bar"><i style="width:' + pct + '%"></i></div><span class="bar-txt">已掌握 ' + ws.mastered + ' / ' + ws.total + '</span></div>' +
            '<div class="wc-foot"><a class="btn btn-ghost btn-sm" href="#/plan">查看 8 周计划</a><a class="btn btn-primary btn-sm" href="#/drill/week">' + icon('bolt', 14) + ' 练本周词</a></div>' +
          '</section>' +
          '<section class="card card-pad recent-card">' +
            '<div class="rc-head"><div class="eyebrow">RECENT · 最近练习</div>' + (sess.length ? '<a class="link" href="#/history">全部记录 ' + icon('chevronRight', 13) + '</a>' : '') + '</div>' +
            (sess.length ? '<div class="recent-list">' + sess.slice(0, 3).map(function (s) {
              return '<a class="recent-item" href="#/history"><span class="ri-score" data-band="' + (s.score >= 85 ? 'a' : s.score >= 65 ? 'b' : 'c') + '">' + s.score + '</span>' +
                '<span class="ri-main"><b>' + esc(s.title) + '</b><small>' + U.fmtWhen(s.ts) + ' · ' + s.turns.length + ' 轮 · 关键词 ' + s.hits + '/' + s.total + '</small></span>' +
                U.stars(s.stars, 12) + '</a>';
            }).join('') + '</div>'
              : '<div class="empty-mini"><div class="em-ico">' + icon('mic', 22) + '</div><b>还没有练习记录</b><p>选一个场景，开口说第一句，评分和复盘会出现在这里。</p><a class="btn btn-primary btn-sm" href="#/meetings">去选一个场景</a></div>') +
          '</section>' +
        '</div>' +
      '</div>';

    U.bindSay(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act="another"]');
      if (!b) return;
      var idx = HY_SCENARIOS.indexOf(curSc);
      var nxt = HY_SCENARIOS[(idx + 1) % HY_SCENARIOS.length];
      if (unattempted.length > 1) {
        var i2 = unattempted.indexOf(curSc);
        nxt = unattempted[(i2 + 1) % unattempted.length];
      }
      curSc = nxt;
      var hero = el.querySelector('#hero');
      if (hero) hero.innerHTML = heroHtml();
    });
  };

  /* ========================================================= 会议列表 */
  var mFilter = 'all';
  V.meetings = function (el) {
    var counts = { all: HY_SCENARIOS.length };
    HY_SCENARIOS.forEach(function (s) { counts[s.group] = (counts[s.group] || 0) + 1; });

    function cardHtml(sc) {
      var words = U.scenWords(sc);
      var best = HYStore.bestOf(sc.id);
      var you = sc.roles.filter(function (r) { return r.id === 'you'; })[0];
      var ai = sc.roles.filter(function (r) { return r.id !== 'you'; });
      return '<article class="sc-card card" data-group="' + sc.group + '" data-go="' + sc.id + '" tabindex="0" role="button">' +
        '<div class="sc-top"><span class="sc-no">SCENE ' + sc.no + '</span><span class="sc-badge">' + esc(sc.category) + '</span>' +
          '<span class="sc-lvl">L' + sc.level + ' · ' + U.levelLabel(sc.level) + '</span>' + (best ? '<span class="sc-best">' + icon('trophy', 13) + ' 最佳 ' + best + '</span>' : '') + '</div>' +
        '<div><h3 class="sc-title">' + esc(sc.title) + '</h3><div class="sc-en">' + esc(sc.en) + '</div></div>' +
        '<p class="sc-bg">' + esc(sc.bg) + '</p>' +
        '<div class="sc-words">' + words.slice(0, 5).map(function (w) { return '<span class="wtag' + (w.bonus ? ' bonus' : '') + '">' + esc(w.label) + '</span>'; }).join('') +
          (words.length > 5 ? '<span class="wtag more">+' + (words.length - 5) + '</span>' : '') + '</div>' +
        '<div class="sc-foot">' +
          '<div class="sc-roles">' + ai.map(function (r) { return U.roleAvatar(r, 26); }).join('') + U.roleAvatar(you, 26) +
            '<span>你饰演 <b>' + esc(you.name.replace('你 · ', '')) + '</b> · ' + U.scenUserCount(sc) + ' 轮开口</span></div>' +
          '<span class="sc-go">进入 ' + icon('arrowRight', 14) + '</span>' +
        '</div>' +
      '</article>';
    }

    function gridHtml() {
      var list = HY_SCENARIOS.filter(function (s) { return mFilter === 'all' || s.group === mFilter; });
      return list.map(cardHtml).join('');
    }

    el.innerHTML =
      '<header class="page-head"><div><div class="eyebrow">ROLEPLAY · 场景模拟</div><h1 class="page-title">把工作场景说成英文</h1>' +
        '<p class="page-sub">30 个接地气的货代工作场景：开会、接机、带客户看仓库、日常跟进、交接任务、接单报价……你扮演其中一个角色，对手戏由 AI 用语音演出来。</p></div></header>' +
      '<div class="filters">' +
        ['all', 'internal', 'client', 'ops', 'data', 'daily', 'visit'].map(function (g) {
          return '<button class="fchip' + (g === mFilter ? ' on' : '') + '" data-f="' + g + '">' + (g === 'all' ? '全部' : GROUP_LABEL[g]) + ' <i>' + (counts[g] || 0) + '</i></button>';
        }).join('') +
      '</div>' +
      '<div class="sc-grid" id="sc-grid">' + gridHtml() + '</div>' +
      '<div class="tip-strip card">' + icon('lightbulb', 18) +
        '<div><b>怎么练最有效？</b><span>第一遍用「引导模式」看提示句把关键词说出来；第二遍切到「挑战模式」不看提示，直接开口。每场结束会生成关键词命中报告，命中的词自动进入你的词库进度。</span></div></div>';

    el.addEventListener('click', function (e) {
      var f = e.target.closest('[data-f]');
      if (f) {
        mFilter = f.getAttribute('data-f');
        el.querySelectorAll('[data-f]').forEach(function (b) { b.classList.toggle('on', b === f); });
        el.querySelector('#sc-grid').innerHTML = gridHtml();
        return;
      }
      var card = e.target.closest('[data-go]');
      if (card) location.hash = '#/meeting/' + card.getAttribute('data-go');
    });
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('[data-go]');
      if (card) { e.preventDefault(); location.hash = '#/meeting/' + card.getAttribute('data-go'); }
    });
  };

  /* ========================================================= 会议句型 */
  V.phrases = function (el) {
    var groups = window.HY_PHRASES || [];
    var q = '';
    function itemHtml(it) {
      return '<div class="ph-item"><button class="ph-play" data-say="' + esc(it.en) + '" title="朗读">' + icon('volume', 17) + '</button>' +
        '<div class="ph-txt"><div class="ph-en">' + esc(it.en) + '</div><div class="ph-cn">' + esc(it.cn) + '</div>' +
        (it.tip ? '<div class="ph-tip">' + icon('lightbulb', 13) + '<span>' + esc(it.tip) + '</span></div>' : '') + '</div></div>';
    }
    function listHtml() {
      var kw = q.trim().toLowerCase(), total = 0, out = '';
      groups.forEach(function (g) {
        var items = g.items.filter(function (it) { return !kw || (it.en + ' ' + it.cn).toLowerCase().indexOf(kw) >= 0; });
        if (!items.length) return;
        total += items.length;
        out += '<section class="ph-group card" id="pg-' + g.id + '">' +
          '<div class="ph-head"><div><h2>' + esc(g.title) + '<span class="ph-n">' + items.length + '</span></h2><div class="ph-en-sub">' + esc(g.en) + ' · ' + esc(g.desc) + '</div></div></div>' +
          '<div class="ph-items">' + items.map(itemHtml).join('') + '</div></section>';
      });
      if (!total) out = '<div class="empty-mini card card-pad"><b>没有找到匹配的句型</b><p>试试别的关键词，比如 confirm、suggest、delay。</p></div>';
      return out;
    }
    el.innerHTML =
      '<header class="page-head"><div><div class="eyebrow">PHRASEBOOK · 会议句型</div><h1 class="page-title">会议里的每一句，都有现成的说法</h1>' +
        '<p class="page-sub">按会议中的功能分组：从开场定议程、确认澄清、委婉反对，到收尾跟进。点小喇叭可以听发音。</p></div></header>' +
      '<div class="ph-bar"><div class="search"><span class="s-ico">' + icon('search', 17) + '</span><input id="ph-q" type="search" placeholder="搜索句型，如 confirm / 建议 / 反对…" autocomplete="off"></div>' +
        '<div class="ph-nav">' + groups.map(function (g) { return '<button class="fchip" data-jump="pg-' + g.id + '">' + esc(g.title) + '</button>'; }).join('') + '</div></div>' +
      '<div id="ph-list">' + listHtml() + '</div>';

    U.bindSay(el);
    el.querySelector('#ph-q').addEventListener('input', function () {
      q = this.value;
      el.querySelector('#ph-list').innerHTML = listHtml();
    });
    el.addEventListener('click', function (e) {
      var j = e.target.closest('[data-jump]');
      if (!j) return;
      var sec = el.querySelector('#' + j.getAttribute('data-jump'));
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  /* ========================================================= 8 周计划 */
  V.plan = function (el) {
    var cur = HYStore.settings.curWeek;
    function wkHtml(p) {
      var ws = HYStore.weekStats(p.wk);
      var pct = ws.total ? Math.round(ws.mastered / ws.total * 100) : 0;
      return '<section class="wk-card card' + (p.wk === cur ? ' cur' : '') + '">' +
        '<div class="wk-left"><div class="wk-badge">W' + p.wk + '</div>' + (p.wk === cur ? '<div class="wk-cur">当前周</div>' : '') + '</div>' +
        '<div class="wk-body">' +
          '<div class="wk-head"><h3>' + esc(p.theme) + '</h3><span class="wk-tag">' + esc(p.tag) + '</span><span class="wk-range">词表 ' + p.range + ' · ' + ws.total + ' 词 · 每天约 ' + Math.round((ws.total || 375) / 7) + ' 个</span></div>' +
          '<p class="wk-focus">' + esc(p.focus) + '</p>' +
          '<div class="wc-words">' + p.words.slice(0, 10).map(function (w) {
            var e = U.byWord[w.toLowerCase()];
            return '<span class="wchip" data-say="' + esc(e ? e.w : w) + '">' + esc(w) + (e ? '<i>' + esc(e.cn.split('；')[0]) + '</i>' : '') + '</span>';
          }).join('') + (p.words.length > 10 ? '<span class="wchip more">+' + (p.words.length - 10) + '</span>' : '') + '</div>' +
          '<div class="wk-task"><span class="wt-ico">' + icon('mic', 15) + '</span><div><b>口语输出任务</b><p>' + esc(p.task) + '</p></div></div>' +
          '<div class="wk-foot"><div class="bar-row"><div class="bar"><i style="width:' + pct + '%"></i></div><span class="bar-txt">已掌握 ' + ws.mastered + ' / ' + ws.total + ' · 学习中 ' + ws.learning + '</span></div>' +
            '<div class="wk-acts">' + (p.wk === cur ? '' : '<button class="btn btn-ghost btn-sm" data-setweek="' + p.wk + '">设为当前周</button>') +
            '<a class="btn btn-primary btn-sm" href="#/drill/week" data-setweek-go="' + p.wk + '">' + icon('bolt', 14) + ' 练本周词</a></div></div>' +
        '</div>' +
      '</section>';
    }
    el.innerHTML =
      '<header class="page-head"><div><div class="eyebrow">8-WEEK PLAN · 学习计划</div><h1 class="page-title">八周，把 3000 词练成开口的底气</h1>' +
        '<p class="page-sub">每周 375 词（原 250 词 + 新增 125 个货代职场词）：先过词，再用当周的词完成口语输出任务。点词可以听发音。</p></div></header>' +
      '<div class="plan-list">' + HY_PLAN.map(wkHtml).join('') + '</div>' +
      '<p class="plan-note">' + icon('info', 14) + ' 每周包含原词表 250 词（按字母顺序分段）和 125 个新增货代职场词（2001–3000 号）；「本周重点」中的词全部取自本周词表。设为当前周后，首页和词汇训练都会以该周为重点。</p>';

    U.bindSay(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-setweek]');
      if (b) {
        HYStore.setSetting('curWeek', Number(b.getAttribute('data-setweek')));
        U.toast('已把第 ' + HYStore.settings.curWeek + ' 周设为当前周', 'ok');
        HY.app.rerender();
        return;
      }
      var g = e.target.closest('[data-setweek-go]');
      if (g) HYStore.setSetting('curWeek', Number(g.getAttribute('data-setweek-go')));
    });
  };

  /* ========================================================= 练习记录 */
  V.history = function (el) {
    var sess = HYStore.state.sessions, drills = HYStore.state.drills;
    function turnDetail(t, i) {
      return '<div class="hd-turn">' +
        '<div class="hd-t"><span class="hd-n">第 ' + (i + 1) + ' 轮</span>' + (t.skipped ? '<span class="hd-skip">看了示范</span>' : '<span class="hd-sc">' + t.score + ' 分</span>') +
          (t.miss && t.miss.length ? '<span class="hd-miss">还没说出：' + t.miss.map(function (m) { return '<em>' + esc(m.k) + '</em>'; }).join('') + '</span>' : '') + '</div>' +
        '<div class="hd-said">' + (t.text ? esc(t.text) : '<i>（未作答）</i>') + '</div>' +
        '<details class="hd-sample"><summary>看示范答案 ①</summary><p>' + esc(t.sample) + '</p></details>' +
        (t.sample2 ? '<details class="hd-sample"><summary>看示范答案 ②</summary><p>' + esc(t.sample2) + '</p></details>' : '') +
      '</div>';
    }
    function sessHtml(s, i) {
      return '<div class="hist-item card" data-h="' + i + '">' +
        '<button class="hist-head" data-toggle="' + i + '">' +
          '<span class="hist-score" data-band="' + (s.score >= 85 ? 'a' : s.score >= 65 ? 'b' : 'c') + '">' + s.score + '</span>' +
          '<span class="hist-main"><b>' + esc(s.title) + '</b><small>' + U.fmtWhen(s.ts) + ' · ' + s.turns.length + ' 轮 · 关键词 ' + s.hits + '/' + s.total + ' · 用时 ' + Math.max(1, Math.round((s.seconds || 0) / 60)) + ' 分钟</small></span>' +
          U.stars(s.stars, 13) + '<span class="hist-chev">' + icon('chevronRight', 16) + '</span>' +
        '</button>' +
        '<div class="hist-detail" hidden>' +
          s.turns.map(turnDetail).join('') +
          (s.mode ? '<div class="hd-mode">模式：' + (s.mode === 'guided' ? '引导模式（有提示句）' : '挑战模式（无提示句）') + '</div>' : '') +
        '</div>' +
      '</div>';
    }
    var sessList = sess.length ? sess.map(sessHtml).join('') :
      '<div class="empty-mini card card-pad"><div class="em-ico">' + icon('mic', 24) + '</div><b>还没有场景练习记录</b><p>完成一场练习后，这里会保存每一轮的回答、关键词命中情况和示范答案，方便二刷对比。</p><a class="btn btn-primary btn-sm" href="#/meetings">去练第一场</a></div>';

    var drillHtml = drills.length ? '<div class="drill-log card card-pad"><div class="eyebrow">DRILL LOG · 词汇训练</div>' +
      drills.slice(0, 12).map(function (d) {
        var modeName = { flash: '闪卡记忆', listen: '听音选义', cloze: '例句填空' }[d.mode] || d.mode;
        var scopeName = { week: '本周词', due: '生词本', biz: '货代职场词', random: '随机词' }[d.scope] || d.scope;
        return '<div class="dl-row"><span class="dl-mode">' + modeName + '</span><span class="dl-scope">' + scopeName + '</span><span class="dl-res">' + d.correct + ' / ' + d.total + ' 正确</span><span class="dl-time">' + U.fmtWhen(d.ts) + '</span></div>';
      }).join('') + '</div>' : '';

    el.innerHTML =
      '<header class="page-head"><div><div class="eyebrow">HISTORY · 练习记录</div><h1 class="page-title">每一次开口，都留了底</h1>' +
        '<p class="page-sub">点开任意一场，回看每轮回答、没用到位的关键词和示范答案。数据只保存在这台设备的浏览器里。</p></div>' +
        '<button class="btn btn-ghost btn-sm" data-act="reset">' + icon('refresh', 14) + ' 清空记录</button></header>' +
      '<div class="hist-list">' + sessList + '</div>' + drillHtml;

    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-toggle]');
      if (t) {
        var item = t.closest('.hist-item');
        var d = item.querySelector('.hist-detail');
        var open = !d.hasAttribute('hidden');
        d.toggleAttribute('hidden', open);
        item.classList.toggle('open', !open);
        return;
      }
      var r = e.target.closest('[data-act="reset"]');
      if (r) {
        if (window.confirm('确定清空全部学习记录和词汇掌握状态吗？此操作不可撤销。')) {
          HYStore.reset();
          U.toast('已清空所有记录', 'ok');
          HY.app.rerender();
        }
      }
    });
  };
})();
