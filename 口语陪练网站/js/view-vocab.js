/* 视图：3000 词库 / 词汇训练 */
(function () {
  var U = HY.util, V = HY.views = HY.views || {};
  var icon = U.icon, esc = U.esc;

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ======================================================= 3000 词库 */
  V.vocab = function (el) {
    var f = { q: '', wk: '', cat: '', st: '', limit: 60 };

    function matchQ(v, q) {
      return !q || v.w.toLowerCase().indexOf(q) >= 0 || v.cn.indexOf(q) >= 0 || (v.ex || '').toLowerCase().indexOf(q) >= 0;
    }
    function filtered() {
      var q = f.q.trim().toLowerCase();
      if (f.cat === 'my') {
        return HYStore.customWords().filter(function (x) {
          if (!q) return true;
          return (x.w || '').toLowerCase().indexOf(q) >= 0 || (x.ex || '').toLowerCase().indexOf(q) >= 0;
        }).map(function (x, idx) {
          return { i: 'my:' + idx, w: x.w, ipa: '', pos: '', cn: '', ex: x.ex || '', cat: 'my', wk: 0 };
        });
      }
      return window.HY_VOCAB.filter(function (v) {
        if (f.wk && v.wk !== Number(f.wk)) return false;
        if (f.cat && v.cat !== f.cat) return false;
        if (!matchQ(v, q)) return false;
        if (f.st !== '') {
          var s = HYStore.vget(v.i).s;
          if (f.st === '2') { if (s !== 2) return false; }
          else if (s !== Number(f.st)) return false;
        }
        return true;
      });
    }
    function hlEx(ex, word) {
      var escEx = esc(ex);
      try {
        var w = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
        return escEx.replace(new RegExp('\\b(' + w + '(?:s|es|ed|d|ing)?)\\b', 'i'), '<mark>$1</mark>');
      } catch (e) { return escEx; }
    }
    function rowMyHtml(v) {
      return '<div class="v-row v-row-my" data-id="' + esc(v.i) + '">' +
        '<div class="v-idx">' + icon('book', 15) + '</div>' +
        '<div class="v-main">' +
          '<div class="v-l1"><span class="v-word">' + esc(v.w) + '</span><span class="v-biz v-my">我的词库</span></div>' +
          '<div class="v-ex">' + (v.ex ? esc(v.ex) : '划词收录的单词，暂无上下文例句') + '</div>' +
        '</div>' +
        '<div class="v-acts">' +
          '<button class="btn-icon" data-say="' + esc(v.w) + '" title="朗读单词">' + icon('volume', 16) + '</button>' +
          '<button class="v-master v-rm" data-rm="' + esc(v.w) + '" title="从我的词库移除">' + icon('x', 16) + '</button>' +
        '</div>' +
      '</div>';
    }

    function rowHtml(v) {
      if (v.cat === 'my') return rowMyHtml(v);
      var st = HYStore.vget(v.i);
      return '<div class="v-row" data-id="' + v.i + '">' +
        '<div class="v-idx">' + String(v.i).padStart(3, '0') + '</div>' +
        '<div class="v-main">' +
          '<div class="v-l1"><span class="v-word">' + esc(v.w) + '</span><span class="v-ipa">/' + esc(v.ipa) + '/</span><span class="v-pos">' + esc(v.pos) + '</span>' +
            (v.cat === 'b' ? '<span class="v-biz">商务</span>' : '') + '<span class="v-wk">W' + v.wk + '</span>' +
            (st.s === 1 ? '<span class="v-learn">学习中</span>' : '') + '</div>' +
          '<div class="v-cn">' + esc(v.cn) + '</div>' +
          (v.ex ? '<div class="v-ex">' + hlEx(v.ex, v.w) + '</div>' : '') +
        '</div>' +
        '<div class="v-acts">' +
          '<button class="btn-icon" data-say="' + esc(v.w) + '" title="朗读单词">' + icon('volume', 16) + '</button>' +
          '<button class="v-master' + (st.s === 2 ? ' on' : '') + '" data-master="' + v.i + '" title="' + (st.s === 2 ? '已掌握，点击取消' : '标记为已掌握') + '">' + icon('check', 16) + '</button>' +
        '</div>' +
      '</div>';
    }

    function statsHtml() {
      var m = HYStore.masteredCount(), l = HYStore.learningCount(), p = HYStore.practicedCount();
      var VN = (window.HY_VOCAB || []).length || 3000;
      var pct = Math.round(m / VN * 100);
      return '<div class="vs-num"><b>' + m + '</b><small>已掌握 / ' + VN + '</small></div>' +
        '<div class="vs-num"><b>' + l + '</b><small>学习中</small></div>' +
        '<div class="vs-num"><b>' + p + '</b><small>练过的词</small></div>' +
        '<div class="vs-bar"><div class="bar"><i style="width:' + pct + '%"></i></div><span>' + pct + '%</span></div>';
    }

    el.innerHTML =
      '<header class="page-head"><div><div class="eyebrow">VOCABULARY · 3000 词库</div><h1 class="page-title">三千个词，都是货代工作里真的会说的</h1>' +
        '<p class="page-sub">' + (window.HY_VOCAB || []).filter(function (v) { return v.cat === 'g'; }).length + ' 个通用高频词 + ' + (window.HY_VOCAB || []).filter(function (v) { return v.cat === 'b'; }).length + ' 个货代职场词条。每个词都有音标、释义和一句工作例句，点小喇叭听发音。</p></div></header>' +
      '<div class="vocab-stats card card-pad" id="v-stats">' + statsHtml() + '</div>' +
      '<div class="v-toolbar card">' +
        '<div class="search"><span class="s-ico">' + icon('search', 17) + '</span><input id="v-q" type="search" placeholder="搜索单词、释义或例句…" autocomplete="off"></div>' +
        '<select id="v-wk" class="sel" aria-label="按周次筛选"><option value="">全部周次</option>' +
          HY_PLAN.map(function (p) { return '<option value="' + p.wk + '">W' + p.wk + ' · ' + esc(p.theme) + '</option>'; }).join('') +
        '</select>' +
        '<div class="v-seg" id="v-cat"><button class="on" data-cat="">全部</button><button data-cat="g">通用高频</button><button data-cat="b">货代职场</button><button data-cat="my">我的词库</button></div>' +
        '<select id="v-st" class="sel" aria-label="按掌握状态筛选"><option value="">全部状态</option><option value="0">未学</option><option value="1">学习中</option><option value="2">已掌握</option></select>' +
      '</div>' +
      '<div class="v-hint">' + icon('info', 14) + '<span>在页面任意位置选中英文单词或短语，点击鼠标右键，选择「加入我的词库」即可收录；词库已有的词会提示你。</span></div>' +
      '<div class="v-list" id="v-list"></div>' +
      '<div class="v-foot"><span id="v-count" class="v-count"></span><button class="btn btn-ghost" id="v-more">加载更多</button></div>';

    var listEl = el.querySelector('#v-list'), countEl = el.querySelector('#v-count'), moreEl = el.querySelector('#v-more');

    function apply(reset) {
      if (reset) f.limit = 60;
      var list = filtered();
      var shown = list.slice(0, f.limit);
      var myBtn = el.querySelector('#v-cat button[data-cat="my"]');
      if (myBtn) myBtn.textContent = '我的词库' + (HYStore.customWords().length ? ' ' + HYStore.customWords().length : '');
      if (shown.length) {
        listEl.innerHTML = shown.map(rowHtml).join('');
      } else if (f.cat === 'my') {
        listEl.innerHTML = '<div class="empty-mini card card-pad"><div class="em-ico">' + icon('book', 22) + '</div><b>我的词库还没有词</b><p>在网页任意位置选中英文单词或短语，点击鼠标右键，选「加入我的词库」；收录的词会出现在这里。</p></div>';
      } else {
        listEl.innerHTML = '<div class="empty-mini card card-pad"><div class="em-ico">' + icon('search', 22) + '</div><b>没有找到符合条件的词</b><p>换个关键词，或把筛选条件清空再看看。</p></div>';
      }
      countEl.textContent = '筛选结果 ' + list.length + ' 词 · 已显示 ' + shown.length + ' 词';
      moreEl.style.display = list.length > f.limit ? '' : 'none';
      moreEl.textContent = '加载更多（还有 ' + Math.max(0, list.length - f.limit) + ' 词）';
    }

    var tmr = null;
    el.querySelector('#v-q').addEventListener('input', function () {
      var val = this.value;
      clearTimeout(tmr);
      tmr = setTimeout(function () { f.q = val; apply(true); }, 140);
    });
    el.querySelector('#v-wk').addEventListener('change', function () { f.wk = this.value; apply(true); });
    el.querySelector('#v-st').addEventListener('change', function () { f.st = this.value; apply(true); });
    moreEl.addEventListener('click', function () { f.limit += 80; apply(false); });

    el.addEventListener('click', function (e) {
      var rm = e.target.closest('[data-rm]');
      if (rm) {
        var rw = rm.getAttribute('data-rm');
        HYStore.removeCustom(rw);
        HY.util.toast('已从我的词库移除：' + rw, 'ok', 1800);
        apply(true);
        return;
      }
      var say = e.target.closest('[data-say]');
      if (say) { HYSpeech.speak(say.getAttribute('data-say')); return; }
      var mb = e.target.closest('[data-master]');
      if (mb) {
        var id = Number(mb.getAttribute('data-master'));
        var next = HYStore.toggleMastered(id);
        mb.classList.toggle('on', next === 2);
        mb.title = next === 2 ? '已掌握，点击取消' : '标记为已掌握';
        var row = mb.closest('.v-row');
        var learn = row.querySelector('.v-learn');
        if (next === 2 && learn) learn.remove();
        el.querySelector('#v-stats').innerHTML = statsHtml();
        HY.app.refreshSide();
        return;
      }
      var cb = e.target.closest('[data-cat]');
      if (cb) {
        f.cat = cb.getAttribute('data-cat');
        el.querySelectorAll('#v-cat button').forEach(function (b) { b.classList.toggle('on', b === cb); });
        apply(true);
      }
    });

    function onCustom() { if (f.cat === 'my') apply(true); }
    window.addEventListener('hy-custom-change', onCustom);

    apply(true);
    return function () { window.removeEventListener('hy-custom-change', onCustom); };
  };

  /* ======================================================= 词汇训练 */
  V.drill = function (el, arg) {
    var cfg = { scope: 'week', mode: 'flash', count: 10 };
    if (arg === 'due') cfg.scope = 'due';
    else if (arg === 'biz') cfg.scope = 'biz';
    var q = null, timer = null, seq = 0;

    var MODES = {
      flash: { name: '闪卡记忆', desc: '看词回忆释义，点卡片翻转核对' },
      listen: { name: '听音选义', desc: '听发音，从 4 个释义里选出正确的一个' },
      cloze: { name: '例句填空', desc: '会议例句挖空，选出应该填进去的词' }
    };
    function scopeInfo(scope) {
      var wk = HYStore.settings.curWeek;
      if (scope === 'week') { var ww = window.HY_VOCAB.filter(function (v) { return v.wk === wk; }); return { name: '本周 W' + wk, words: ww, hint: '第 ' + wk + ' 周词表，' + ww.length + ' 词' }; }
      if (scope === 'due') return { name: '生词本', words: HYStore.dueWords().map(function (id) { return U.byId[id]; }).filter(Boolean), hint: '会议和训练里没掌握的词' };
      if (scope === 'biz') { var bw = window.HY_VOCAB.filter(function (v) { return v.cat === 'b'; }); return { name: '货代职场', words: bw, hint: bw.length + ' 个货代职场高频词条' }; }
      return { name: '随机词', words: window.HY_VOCAB, hint: '从 ' + window.HY_VOCAB.length + ' 词里随机抽' };
    }

    /* ---------- 出题 ---------- */
    function blankRe(v) {
      if (!v.ex) return null;
      var w = v.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
      try { return new RegExp('\\b' + w + '(?:s|es|ed|d|ing)?\\b', 'i'); } catch (e) { return null; }
    }
    function blankOf(v) {
      if (!v.ex) return null;
      var re = blankRe(v);
      if (!re || !re.test(v.ex)) return null;
      try { return esc(v.ex).replace(new RegExp(re.source, 'i'), '<span class="blank">______</span>'); } catch (e) { return null; }
    }
    function buildQuestions(mode, pool, n) {
      var src = pool.filter(function (v) { return mode !== 'cloze' || blankOf(v) != null; });
      var list = shuffle(src).slice(0, Math.min(n, src.length));
      return list.map(function (v) {
        if (mode === 'flash') return { v: v };
        var correct = mode === 'listen' ? v.cn : v.w;
        var bank = window.HY_VOCAB.filter(function (x) {
          return x.i !== v.i && (mode === 'listen' ? (x.cn && x.cn !== v.cn) : (x.w !== v.w));
        });
        var same = bank.filter(function (x) { return x.cat === v.cat; });
        var mix = shuffle(same).slice(0, 30).concat(shuffle(bank).slice(0, 30));
        var opts = [correct], used = {}; used[correct] = 1;
        for (var i = 0; i < mix.length && opts.length < 4; i++) {
          var t = mode === 'listen' ? mix[i].cn : mix[i].w;
          if (!used[t]) { used[t] = 1; opts.push(t); }
        }
        opts = shuffle(opts);
        return { v: v, opts: opts, ans: opts.indexOf(correct) };
      });
    }

    /* ---------- 设置页 ---------- */
    function setupHtml() {
      var si = scopeInfo(cfg.scope);
      var dueN = HYStore.dueWords().length;
      function scopeBtn(id, t, s) {
        return '<button class="ds-opt' + (cfg.scope === id ? ' on' : '') + '" data-scope="' + id + '"><b>' + t + '</b><small>' + s + '</small></button>';
      }
      return '<div class="page-head"><div><div class="eyebrow">DRILL · 词汇训练</div><h1 class="page-title">把词从「见过」练到「说得出」</h1>' +
          '<p class="page-sub">选范围和模式，10 题一组。答对的词自动标记为已掌握，答错的进入生词本，之后可以专门复盘。</p></div></div>' +
        '<div class="drill-setup card card-pad">' +
          '<div class="ds-sec"><div class="ds-label"><span>1</span>选择范围</div><div class="ds-opts">' +
            scopeBtn('week', '本周词 W' + HYStore.settings.curWeek, window.HY_VOCAB.filter(function (v) { return v.wk === HYStore.settings.curWeek; }).length + ' 词') +
            scopeBtn('due', '生词本', dueN ? dueN + ' 词待复盘' : '暂时是空的') +
            scopeBtn('biz', '货代职场词', window.HY_VOCAB.filter(function (v) { return v.cat === 'b'; }).length + ' 词') +
            scopeBtn('random', '随机 100 词', '全词库混合') +
          '</div></div>' +
          '<div class="ds-sec"><div class="ds-label"><span>2</span>选择模式</div><div class="ds-opts">' +
            ['flash', 'listen', 'cloze'].map(function (m) {
              return '<button class="ds-opt' + (cfg.mode === m ? ' on' : '') + '" data-mode="' + m + '"><b>' + MODES[m].name + '</b><small>' + MODES[m].desc + '</small></button>';
            }).join('') +
          '</div></div>' +
          '<div class="ds-sec"><div class="ds-label"><span>3</span>题量</div><div class="ds-opts narrow">' +
            [10, 20].map(function (n) { return '<button class="ds-opt' + (cfg.count === n ? ' on' : '') + '" data-count="' + n + '"><b>' + n + ' 题</b></button>'; }).join('') +
          '</div></div>' +
          '<div class="ds-foot"><div class="ds-summary" id="ds-summary"></div><button class="btn btn-primary btn-lg" data-act="go">开始训练 ' + icon('arrowRight', 16) + '</button></div>' +
        '</div>';
    }
    function summaryText() {
      var si = scopeInfo(cfg.scope);
      if (!si.words.length) return '<span class="warn">生词本还是空的：会议里没命中的词、训练里答错的词会自动进这里。先选别的范围吧。</span>';
      var n = Math.min(cfg.count, si.words.length);
      return '将从 <b>' + si.name + '</b>（' + si.words.length + ' 词）中随机抽 <b>' + n + ' 题</b> · ' + MODES[cfg.mode].name;
    }
    function renderSetup() {
      el.innerHTML = setupHtml();
      el.querySelector('#ds-summary').innerHTML = summaryText();
    }

    /* ---------- 答题 ---------- */
    function startQuiz() {
      var si = scopeInfo(cfg.scope);
      if (!si.words.length) { U.toast('这个范围暂时没有可练的词，换一个范围试试', 'warn'); return; }
      var list = buildQuestions(cfg.mode, si.words, cfg.count);
      if (!list.length) { U.toast('这个范围里没有带例句的词，换个模式或范围吧', 'warn'); return; }
      q = { list: list, i: 0, mode: cfg.mode, scope: cfg.scope, phase: 'ask', flipped: false, picked: -1, correct: 0, wrong: [], start: Date.now(), answered: false };
      seq++;
      renderQuestion();
    }
    function topHtml() {
      var pct = Math.round(q.i / q.list.length * 100);
      return '<div class="q-top"><button class="btn btn-ghost btn-sm" data-act="quit">' + icon('arrowLeft', 14) + ' 退出</button>' +
        '<div class="q-prog"><div class="bar"><i style="width:' + pct + '%"></i></div><span>' + (q.i + 1) + ' / ' + q.list.length + '</span></div>' +
        '<span class="q-mode">' + MODES[q.mode].name + ' · ' + scopeInfo(q.scope).name + '</span></div>';
    }
    function renderQuestion() {
      clearTimeout(timer);
      var item = q.list[q.i], v = item.v, tag = 'W' + v.wk + ' · ' + (v.cat === 'b' ? '货代职场' : '通用高频');
      var body = '';
      if (q.mode === 'flash') {
        body = '<div class="flash-wrap"><div class="flash-card" id="flash-card" data-act="flip" role="button" tabindex="0" aria-label="点击翻转卡片">' +
            '<div class="fc-face fc-front">' +
              '<div class="fc-tag">' + tag + '</div>' +
              '<div class="fc-word">' + esc(v.w) + '</div>' +
              '<div class="fc-ipa">/' + esc(v.ipa) + '/ <span class="fc-pos">' + esc(v.pos) + '</span></div>' +
              '<button class="fc-say" data-say="' + esc(v.w) + '" title="听发音">' + icon('volume', 20) + '</button>' +
              '<div class="fc-hint">' + icon('refresh', 13) + ' 点击卡片翻转，查看释义和例句</div>' +
            '</div>' +
            '<div class="fc-face fc-back">' +
              '<div class="fc-tag">' + tag + '</div>' +
              '<div class="fc-cn">' + esc(v.cn) + '</div>' +
              '<div class="fc-pos2">' + esc(v.pos) + ' · ' + esc(v.w) + '</div>' +
              (v.ex ? '<div class="fc-ex">' + esc(v.ex) + '</div>' : '') +
              '<button class="fc-say" data-say="' + esc(v.ex || v.w) + '" title="听例句">' + icon('volume', 20) + '</button>' +
              '<div class="fc-hint">' + icon('refresh', 13) + ' 再点一次翻回正面</div>' +
            '</div>' +
          '</div></div>' +
          '<div class="q-acts" id="q-acts">' +
            '<button class="btn btn-ghost btn-lg" data-act="flip">翻转看释义</button>' +
            '<button class="btn btn-ghost btn-lg ans-no" data-act="ans" data-v="0" hidden>' + icon('x', 16) + ' 不认识</button>' +
            '<button class="btn btn-primary btn-lg ans-yes" data-act="ans" data-v="1" hidden>' + icon('check', 16) + ' 认识</button>' +
          '</div>';
      } else if (q.mode === 'listen') {
        body = '<div class="quiz-card card">' +
            '<div class="q-tag">' + tag + ' · 听发音，选出正确的中文释义</div>' +
            '<button class="q-big-say" data-say="' + esc(v.w) + '" title="点击重听">' + icon('volume', 30) + '</button>' +
            '<div class="q-reveal" id="q-reveal"></div>' +
            '<div class="q-opts">' + item.opts.map(function (o, k) {
              return '<button class="q-opt" data-pick="' + k + '"><span class="q-key">' + 'ABCD'[k] + '</span><span>' + esc(o) + '</span></button>';
            }).join('') + '</div>' +
          '</div>';
      } else {
        body = '<div class="quiz-card card">' +
            '<div class="q-tag">' + tag + ' · 选一个词填进句子</div>' +
            (item.opts ? '' : '') +
            '<div class="q-sent">' + blankOf(v) + '</div>' +
            '<div class="q-reveal" id="q-reveal"></div>' +
            '<div class="q-opts grid2">' + item.opts.map(function (o, k) {
              return '<button class="q-opt" data-pick="' + k + '"><span class="q-key">' + 'ABCD'[k] + '</span><span>' + esc(o) + '</span></button>';
            }).join('') + '</div>' +
          '</div>';
      }
      el.innerHTML = '<div class="quiz" id="quiz">' + topHtml() + '<div class="q-stage" id="q-stage">' + body + '</div></div>';
      if (q.mode === 'listen') {
        (function (word) { timer = setTimeout(function () { HYSpeech.speak(word); }, 260); })(v.w);
      }
      window.scrollTo(0, 0);
    }

    function finishAnswer(ok) {
      var item = q.list[q.i], v = item.v;
      HYStore.drillAnswer(v.i, ok);
      if (ok) q.correct++; else q.wrong.push(v.i);
      q.phase = 'done';
      timer = setTimeout(function () { nextQuestion(); }, q.mode === 'flash' ? 110 : 1480);
    }

    function pickOption(k) {
      if (!q || q.phase !== 'ask') return;
      var item = q.list[q.i], v = item.v;
      q.picked = k;
      q.phase = 'done';
      var ok = k === item.ans;
      var opts = el.querySelectorAll('.q-opt');
      opts.forEach(function (b) {
        var i = Number(b.getAttribute('data-pick'));
        b.disabled = true;
        if (i === item.ans) b.classList.add('ok');
        else if (i === k) b.classList.add('bad');
      });
      var rev = el.querySelector('#q-reveal');
      if (rev) {
        rev.innerHTML = (ok ? '<span class="ok-t">' + icon('check', 16) + ' 正确</span>' : '<span class="bad-t">' + icon('x', 16) + ' 正确答案：' + esc(q.mode === 'listen' ? v.cn : v.w) + '</span>') +
          '<span class="rev-word">' + esc(v.w) + ' <i>/' + esc(v.ipa) + '/</i> ' + esc(v.cn) + '</span>' +
          '<button class="msg-act" data-say="' + esc(v.w) + '">' + icon('volume', 15) + '</button>';
      }
      finishAnswer(ok);
    }

    function nextQuestion() {
      if (!q) return;
      q.i++;
      if (q.i >= q.list.length) { renderResult(); return; }
      q.phase = 'ask'; q.flipped = false; q.picked = -1;
      renderQuestion();
    }

    /* ---------- 结果 ---------- */
    function renderResult() {
      var total = q.list.length, correct = q.correct;
      var pct = Math.round(correct / total * 100);
      var secs = Math.max(1, Math.round((Date.now() - q.start) / 1000));
      HYStore.addDrill({ mode: q.mode, scope: q.scope, total: total, correct: correct });
      HY.app.refreshSide();
      var verdict = pct >= 90 ? '几乎全对，这一组可以过了' : pct >= 70 ? '不错，错的那几个再看一眼' : pct >= 50 ? '对了一半，把错词再过一遍会更稳' : '别急，先把错词听两遍、跟着读一遍';
      var wrongHtml = q.wrong.length ? '<div class="qr-wrong"><h4>' + icon('refresh', 15) + ' 需要再看一眼的词（' + q.wrong.length + '）· 已加入生词本</h4>' +
        q.wrong.map(function (id) {
          var v = U.byId[id];
          return '<div class="qr-w"><div><b>' + esc(v.w) + '</b><i>/' + esc(v.ipa) + '/</i><span>' + esc(v.cn) + '</span></div>' +
            '<button class="msg-act" data-say="' + esc(v.w) + '">' + icon('volume', 16) + '</button></div>';
        }).join('') + '</div>' : '<div class="qr-perfect">' + icon('trophy', 18) + ' 全部答对，没有错词。</div>';
      el.innerHTML = '<div class="q-result card">' +
          '<div class="qr-top">' +
            '<div class="qr-ring">' + U.ring(pct, 128, 11) + '<div class="ring-txt"><b>' + correct + '/' + total + '</b><small>答对</small></div></div>' +
            '<div class="qr-main"><div class="eyebrow">DRILL RESULT · 训练结果</div><h2>' + esc(verdict) + '</h2>' +
              '<p>' + MODES[q.mode].name + ' · ' + scopeInfo(q.scope).name + ' · 正确率 ' + pct + '% · 用时 ' + secs + ' 秒</p>' +
              '<div class="qr-acts"><button class="btn btn-primary" data-act="again">' + icon('refresh', 15) + ' 再来一组</button>' +
              '<button class="btn btn-ghost" data-act="setup">换个模式 / 范围</button></div></div>' +
          '</div>' + wrongHtml +
        '</div>';
      window.scrollTo(0, 0);
    }

    /* ---------- 事件 ---------- */
    function onClick(e) {
      var say = e.target.closest('[data-say]');
      if (say) { e.stopPropagation(); HYSpeech.speak(say.getAttribute('data-say')); return; }
      var b = e.target.closest('[data-act],[data-scope],[data-mode],[data-count],[data-pick]');
      if (!b) return;

      if (b.hasAttribute('data-scope')) {
        cfg.scope = b.getAttribute('data-scope');
        el.querySelectorAll('[data-scope]').forEach(function (x) { x.classList.toggle('on', x === b); });
        el.querySelector('#ds-summary').innerHTML = summaryText();
        return;
      }
      if (b.hasAttribute('data-mode')) {
        cfg.mode = b.getAttribute('data-mode');
        el.querySelectorAll('[data-mode]').forEach(function (x) { x.classList.toggle('on', x === b); });
        el.querySelector('#ds-summary').innerHTML = summaryText();
        return;
      }
      if (b.hasAttribute('data-count')) {
        cfg.count = Number(b.getAttribute('data-count'));
        el.querySelectorAll('[data-count]').forEach(function (x) { x.classList.toggle('on', x === b); });
        el.querySelector('#ds-summary').innerHTML = summaryText();
        return;
      }
      if (b.hasAttribute('data-pick')) { pickOption(Number(b.getAttribute('data-pick'))); return; }
      var act = b.getAttribute('data-act');
      if (act === 'go' || act === 'again') { startQuiz(); return; }
      if (act === 'setup') { q = null; clearTimeout(timer); renderSetup(); return; }
      if (act === 'quit') {
        if (q && q.i > 0 && window.confirm('退出后本组答题进度不会保存，确定退出吗？')) { q = null; clearTimeout(timer); renderSetup(); }
        else if (q && q.i === 0) { q = null; clearTimeout(timer); renderSetup(); }
        return;
      }
      if (!q) return;
      if (act === 'flip') {
        if (q.phase !== 'ask') return;
        q.flipped = !q.flipped;
        var card = el.querySelector('#flash-card');
        if (card) card.classList.toggle('flipped', q.flipped);
        var acts = el.querySelector('#q-acts');
        if (acts) {
          acts.querySelector('[data-act="flip"]').hidden = q.flipped;
          acts.querySelectorAll('[data-act="ans"]').forEach(function (x) { x.hidden = !q.flipped; });
        }
        return;
      }
      if (act === 'ans') {
        if (q.phase !== 'ask' || !q.flipped) return;
        finishAnswer(b.getAttribute('data-v') === '1');
      }
    }

    function onKey(e) {
      if (!q || q.phase !== 'ask') return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (q.mode === 'flash' && (e.key === ' ' || e.key === 'Enter')) {
        var f = e.target.closest && e.target.closest('[data-act="flip"]');
        if (!q.flipped || f) { e.preventDefault(); var fl = el.querySelector('[data-act="flip"]'); if (fl && !fl.hidden) fl.click(); }
      }
      if (q.mode !== 'flash' && /^[1-4a-dA-D]$/.test(e.key)) {
        var k = '1234'.indexOf(e.key) >= 0 ? Number(e.key) - 1 : 'abcd'.indexOf(e.key.toLowerCase());
        var opt = el.querySelector('.q-opt[data-pick="' + k + '"]');
        if (opt && !opt.disabled) opt.click();
      }
    }

    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);

    if (cfg.scope === 'due' && !HYStore.dueWords().length) cfg.scope = 'week';
    renderSetup();

    return function cleanup() { clearTimeout(timer); };
  };
})();
