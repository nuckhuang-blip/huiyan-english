/* 视图：会议练习（角色扮演）—— 语音识别 / 朗读 / 逐轮评分 / 会议报告 */
(function () {
  var U = HY.util, V = HY.views = HY.views || {};
  var icon = U.icon, esc = U.esc;
  var RATES = [0.75, 0.9, 1, 1.15];

  function rateLabel(r) { return (r === 1 ? '1.0' : String(r)) + '×'; }

  V.meeting = function (el, id) {
    var sc = U.findScen(id);
    if (!sc) { location.hash = '#/meetings'; return; }

    var S = HYStore.settings;
    var roles = {};
    sc.roles.forEach(function (r) { roles[r.id] = r; });

    var st = {
      phase: 'intro',
      mode: S.mode === 'challenge' ? 'challenge' : 'guided',
      rate: RATES.indexOf(S.rate) >= 0 ? S.rate : 1,
      autoSpeak: !!S.autoSpeak,
      showCn: !!S.showCn,
      profile: (S.voiceProfile === 'zhixing' || S.voiceProfile === 'nansheng') ? S.voiceProfile : 'yujie',
      cur: 0, results: {}, listening: false, interim: '', kb: false, kbText: '', errMsg: '',
      startedAt: 0, saved: false
    };
    var stt = null, refs = {};

    var uTurns = sc.turns.map(function (t, i) { return { t: t, i: i }; }).filter(function (x) { return x.t.r === 'you'; });
    var scenWords = U.scenWords(sc);

    /* ------------------------------------------------ 工具 */
    function userTurnNo(idx) {
      for (var k = 0; k < uTurns.length; k++) if (uTurns[k].i === idx) return k + 1;
      return 0;
    }
    function isLastUserTurn(idx) { return uTurns.length && uTurns[uTurns.length - 1].i === idx; }
    function scrollBottom() {
      if (refs.chat) refs.chat.scrollTop = refs.chat.scrollHeight;
    }
    function speakText(text, ai) {
      HYSpeech.speak(text, ai ? { rate: st.rate, profile: st.profile } : { rate: st.rate });
    }

    function voiceInfoHtml() {
      var p = HYSpeech.profiles[st.profile] || HYSpeech.profiles.yujie;
      if (!HYSpeech.tts) return '<span class="vi-dot bad"></span>当前浏览器不支持朗读，AI 台词只显示文字。';
      var info = HYSpeech.voiceInfo(st.profile);
      if (!info.name) return '<span class="vi-dot wait"></span>正在加载本机语音…（' + p.label + '）';
      if (info.natural) return '<span class="vi-dot ok"></span>AI 声线：<b>' + p.label + '</b> · ' + esc(info.name) + '（神经语音）';
      return '<span class="vi-dot warn"></span>AI 声线：<b>' + p.label + '</b> · ' + esc(info.name) + '（基础语音，偏机械；用 <b>Edge</b> 打开可解锁自然神经语音）';
    }
    function refreshVoiceInfo() {
      var vi = el.querySelector('#voice-info');
      if (vi) vi.innerHTML = voiceInfoHtml();
    }

    /* ------------------------------------------------ 开场页 */
    function introHtml() {
      return '<div class="intro-wrap"><div class="intro card">' +
        '<div class="intro-top">' +
          '<div class="intro-head">' +
            '<div class="eyebrow">SCENE ' + sc.no + ' · ' + esc(GROUP(sc.group)) + ' · ' + U.levelLabel(sc.level) + '</div>' +
            '<h1 class="intro-title">' + esc(sc.title) + '</h1>' +
            '<div class="intro-en">' + esc(sc.en) + '</div>' +
          '</div>' +
          '<div class="intro-meta"><span class="glass-chip dark">' + icon('mic', 14) + ' ' + uTurns.length + ' 轮开口</span><span class="glass-chip dark">' + icon('clock', 14) + ' 约 ' + sc.minutes + ' 分钟</span><span class="glass-chip dark">' + icon('flame', 14) + ' ' + scenWords.length + ' 个关键词</span></div>' +
        '</div>' +
        '<p class="intro-bg">' + esc(sc.bg) + '</p>' +

        '<div class="intro-grid">' +
          '<div class="intro-sec"><h4>' + icon('target', 15) + ' 本场目标</h4><ul class="goal-list">' + sc.goals.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></div>' +
          '<div class="intro-sec"><h4>' + icon('users', 15) + ' 参会角色</h4><div class="role-list">' +
            sc.roles.map(function (r) {
              return '<div class="role-row">' + U.roleAvatar(r, 34) + '<div><b>' + esc(r.name) + (r.id === 'you' ? '<span class="you-tag">你</span>' : '') + '</b><small>' + esc(r.role) + '</small></div></div>';
            }).join('') +
          '</div></div>' +
        '</div>' +

        '<div class="intro-sec intro-words"><h4>' + icon('sparkles', 15) + ' 本场会练到的词 <small>点词听发音；绿色为必须用上，灰色为加分表达</small></h4>' +
          '<div class="side-words">' + scenWords.map(function (w) {
            return '<button class="sw' + (w.bonus ? ' bonus' : '') + '" data-say="' + esc(w.label) + '"><b>' + esc(w.label) + '</b><i>' + esc(w.cn) + '</i></button>';
          }).join('') + '</div></div>' +

        '<div class="intro-opts">' +
          '<div class="opt"><label>练习模式</label><div class="seg" role="group">' +
            '<button class="seg-btn' + (st.mode === 'guided' ? ' on' : '') + '" data-act="setmode" data-m="guided">引导模式<small>有提示句</small></button>' +
            '<button class="seg-btn' + (st.mode === 'challenge' ? ' on' : '') + '" data-act="setmode" data-m="challenge">挑战模式<small>无提示句</small></button>' +
          '</div></div>' +
          '<div class="opt"><label>AI 声线</label><div class="seg seg-voice" role="group">' +
            ['yujie', 'zhixing', 'nansheng'].map(function (k) {
              var p = HYSpeech.profiles[k];
              return '<button class="seg-btn slim' + (st.profile === k ? ' on' : '') + '" data-act="setvoice" data-v="' + k + '" title="' + esc(p.label) + '">' + esc(p.label) + '</button>';
            }).join('') +
          '</div></div>' +
          '<div class="opt"><label>AI 语速</label><div class="seg" role="group">' +
            [0.9, 1, 1.15].map(function (r) { return '<button class="seg-btn slim' + (st.rate === r ? ' on' : '') + '" data-act="setrate" data-r="' + r + '">' + rateLabel(r) + '</button>'; }).join('') +
          '</div></div>' +
          '<div class="opt"><label>其他</label><div class="seg">' +
            '<button class="seg-btn slim' + (st.showCn ? ' on' : '') + '" data-act="toggle-cn">' + icon('quote', 14) + ' 显示译文</button>' +
            '<button class="seg-btn slim' + (st.autoSpeak ? ' on' : '') + '" data-act="toggle-auto">' + icon('volume', 14) + ' 自动朗读</button>' +
            '<button class="seg-btn slim" data-act="testvoice">' + icon('play', 13) + ' 试听 AI 声音</button>' +
          '</div></div>' +
        '</div>' +
        '<div class="voice-info" id="voice-info">' + voiceInfoHtml() + '</div>' +

        '<div class="intro-cta">' +
          '<button class="btn btn-primary btn-lg" data-act="start">' + icon('play', 16) + ' 开始练习</button>' +
          '<button class="btn btn-ghost" data-act="exit">' + icon('arrowLeft', 15) + ' 返回列表</button>' +
          '<span class="intro-note">' + icon('info', 14) + (HYSpeech.stt ? '点击麦克风或按空格键开始说，再按一次结束；不方便开口时随时切换键盘输入' : '当前浏览器不支持语音识别，可用键盘输入作答（推荐 Edge / Chrome）') + '</span>' +
        '</div>' +
      '</div></div>';
    }

    function GROUP(g) { return { internal: '内部会议', client: '客户沟通', ops: '异常与谈判', data: '数据与项目', daily: '日常沟通', visit: '访客接待' }[g] || '场景'; }

    /* ------------------------------------------------ 练习界面骨架 */
    function runHtml() {
      return '<div class="practice' + (st.showCn ? ' show-cn' : '') + '">' +
        '<header class="pr-top">' +
          '<button class="pr-back" data-act="exit" title="退出练习">' + icon('arrowLeft', 18) + '</button>' +
          '<div class="pr-title"><b>' + esc(sc.title) + '</b><span>' + esc(sc.en) + '</span></div>' +
          '<div class="pr-progress"><div class="pr-dots" id="pr-dots"></div><span class="pr-count" id="pr-count"></span></div>' +
          '<div class="pr-tools">' +
            '<button class="tool' + (st.showCn ? ' on' : '') + '" data-act="toggle-cn" title="显示 / 隐藏中文译文">' + icon('quote', 15) + '<span>译文</span></button>' +
            '<button class="tool' + (st.mode === 'challenge' ? ' on' : '') + '" data-act="toggle-mode" title="切换引导 / 挑战模式">' + icon('sparkles', 15) + '<span>' + (st.mode === 'guided' ? '引导' : '挑战') + '</span></button>' +
            '<button class="tool" data-act="rate" title="切换 AI 语速">' + rateLabel(st.rate) + '</button>' +
            '<button class="tool' + (st.autoSpeak ? ' on' : '') + '" data-act="toggle-auto" title="自动朗读">' + icon('volume', 15) + '</button>' +
          '</div>' +
        '</header>' +
        '<div class="pr-body">' +
          '<div class="pr-main">' +
            '<div class="pr-chat" id="pr-chat"><div class="pr-stream" id="pr-stream"></div></div>' +
            '<div class="pr-dock" id="pr-dock"></div>' +
          '</div>' +
          '<aside class="pr-side" id="pr-side">' + sideHtml() + '</aside>' +
        '</div>' +
      '</div>';
    }

    function sideHtml() {
      return '<div class="side-block"><h4>' + icon('target', 15) + ' 本场目标</h4><ul class="goal-list">' + sc.goals.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="side-block"><h4>' + icon('sparkles', 15) + ' 本场关键词<span class="sb-n">' + scenWords.length + '</span></h4>' +
          '<p class="sb-tip">说到就算命中；灰色为加分表达。</p>' +
          '<div class="side-words">' + scenWords.map(function (w) {
            return '<span class="sw' + (w.bonus ? ' bonus' : '') + '" data-sw="' + (w.id == null ? '' : w.id) + '"><b>' + esc(w.label) + '</b><i>' + esc(w.cn) + '</i></span>';
          }).join('') + '</div></div>' +
        '<div class="side-block side-note"><h4>' + icon('lightbulb', 15) + ' 开口小贴士</h4><p>说得不完美没关系：先用关键词把意思说清楚，再追求流利。每轮可以先听 AI 的上一句，模仿它的句式。</p></div>';
    }

    function highlightSide(ids) {
      if (!refs.side) return;
      ids.forEach(function (id) {
        var n = refs.side.querySelector('[data-sw="' + id + '"]');
        if (n) n.classList.add('hit');
      });
    }

    /* ------------------------------------------------ 顶部进度 */
    function updateProgress() {
      if (!refs.dots) return;
      var html = '', label = '';
      var answered = 0, curK = -1;
      uTurns.forEach(function (x, k) {
        var res = st.results[x.i];
        var cls = '';
        if (res) { answered = k + 1; cls = res.skipped ? 'skip' : (res.score >= 85 ? 'a' : res.score >= 65 ? 'b' : 'c'); }
        else if (st.phase === 'run' && x.i === st.cur) { cls = 'now'; curK = k; }
        html += '<span class="pdot ' + cls + '" title="第 ' + (k + 1) + ' 轮"></span>';
      });
      refs.dots.innerHTML = html;
      if (st.phase === 'done') label = '已完成 ' + uTurns.length + ' 轮';
      else if (curK >= 0) label = '第 ' + (curK + 1) + ' / ' + uTurns.length + ' 轮';
      else label = '第 ' + Math.min(answered + 1, uTurns.length) + ' / ' + uTurns.length + ' 轮';
      refs.count.textContent = label;
    }

    /* ------------------------------------------------ 对话流 */
    function appendAi(t, idx) {
      var r = roles[t.r] || { name: t.r, role: '', initial: '?', hue: 200 };
      var msg = document.createElement('div');
      msg.className = 'msg ai';
      msg.setAttribute('data-idx', idx);
      msg.innerHTML =
        '<div class="msg-ava" style="--h:' + r.hue + '">' + esc(r.initial) + '</div>' +
        '<div class="msg-body">' +
          '<div class="msg-meta"><b>' + esc(r.name) + '</b><span>' + esc(r.role) + '</span>' +
            '<button class="msg-act" data-say="' + esc(t.t) + '" data-say-ai="1" title="重播这一句">' + icon('volume', 14) + '</button></div>' +
          '<div class="bubble">' + esc(t.t) + '</div>' +
          (t.cn ? '<div class="msg-cn">' + esc(t.cn) + '</div>' : '') +
        '</div>';
      refs.stream.appendChild(msg);
      scrollBottom();
    }

    function verdictFor(stars, res) {
      if (!res) return '';
      if (res.mustMiss && res.mustMiss.length === 0 && res.score >= 92) return '漂亮！关键词全部到位，可以直接进下一句。';
      if (res.mustMiss && res.mustMiss.length === 0) return '很稳，必须的关键词都命中了。';
      if (res.score >= 55) return '意思到了，还差 ' + res.mustMiss.length + ' 个关键词没说出来。';
      if (res.score >= 30) return '开口了！把标黄的关键词补进去会好很多。';
      return '先用关键词把意思说出来，再连成完整的句子。';
    }

    function keysHtml(t, res) {
      var out = '';
      (t.must || []).forEach(function (k) {
        var info = U.keyInfo(k), hit = res && res.mustHits && res.mustHits.indexOf(k) >= 0;
        out += '<span class="kchip must' + (res ? (hit ? ' hit' : ' miss') : '') + '">' + (res ? (hit ? '✓ ' : '✗ ') : '') + esc(info.label) + '<i>' + esc(info.cn) + '</i></span>';
      });
      (t.nice || []).forEach(function (k) {
        var info = U.keyInfo(k), hit = res && res.niceHits && res.niceHits.indexOf(k) >= 0;
        out += '<span class="kchip bonus' + (hit ? ' hit' : (res ? ' off' : '')) + '">' + (hit ? '+ ' : '') + esc(info.label) + '<i>' + esc(info.cn) + '</i></span>';
      });
      return out;
    }

    function missPanelHtml(t, res) {
      var mm = res.mustMiss || [], nm = res.niceMiss || [];
      if (!mm.length && !nm.length) {
        return '<div class="fb-miss all"><span class="fm-ico ok">' + icon('check', 13) + '</span>' +
          '<b>关键词全部说出来了</b><span class="fm-sub">必须词和加分表达都用上了</span></div>';
      }
      var out = '<div class="fb-miss">' +
        '<div class="fm-head"><span class="fm-ico">!</span><b>你还没说出来的关键词</b><span class="fm-count">' + (mm.length + nm.length) + ' 个</span></div>';
      if (mm.length) {
        out += '<div class="fm-row"><span class="fm-tag must">必须说到 · 缺 ' + mm.length + ' 个</span>' +
          mm.map(function (k) {
            var i = U.keyInfo(k);
            return '<span class="kchip must miss">✗ ' + esc(i.label) + '<i>' + esc(i.cn) + '</i></span>';
          }).join('') + '</div>';
      } else {
        out += '<div class="fm-row"><span class="fm-tag ok">必须说到</span><span class="fm-ok">' + icon('check', 12) + ' 全部说到了</span></div>';
      }
      if (nm.length) {
        out += '<div class="fm-row"><span class="fm-tag bonus">加分表达 · 缺 ' + nm.length + ' 个</span>' +
          nm.map(function (k) {
            var i = U.keyInfo(k);
            return '<span class="kchip bonus miss">+ ' + esc(i.label) + '<i>' + esc(i.cn) + '</i></span>';
          }).join('') + '</div>';
      }
      out += '<div class="fm-tip">' + (mm.length
        ? '点下方「重说一次」，把上面这些词补进句子里再说一遍。'
        : '必须词都到了。想更地道，可以点「重说一次」把加分表达也用上。') + '</div></div>';
      return out;
    }

    function sampleBlocks(t) {
      var out = '<div class="fb-sample"><div class="fs-head"><span>示范答案 ①</span><button class="msg-act" data-say="' + esc(t.sample) + '" title="听示范 ①">' + icon('volume', 14) + '</button></div>' +
        '<p>' + esc(t.sample) + '</p></div>';
      if (t.sample2) {
        out += '<div class="fb-sample alt"><div class="fs-head"><span>示范答案 ②<i class="fs-tag">换一种说法 · 同样覆盖全部关键词</i></span><button class="msg-act" data-say="' + esc(t.sample2) + '" title="听示范 ②">' + icon('volume', 14) + '</button></div>' +
          '<p>' + esc(t.sample2) + '</p></div>';
      }
      if (t.cn) out += '<div class="fs-cn">' + esc(t.cn) + '</div>';
      return out;
    }

    function feedbackHtml(t, res, skipped) {
      if (skipped) {
        return '<div class="fb skipped"><div class="fb-head"><div class="fb-mid"><b class="fb-v">已查看示范</b><span class="fb-sub">本轮不计分，建议点「重说一次」试着自己说出来</span></div></div>' +
          sampleBlocks(t) + '</div>';
      }
      var band = res.score >= 85 ? 'a' : res.score >= 65 ? 'b' : 'c';
      return '<div class="fb band-' + band + '">' +
        '<div class="fb-head">' +
          '<div class="fb-score"><b>' + res.score + '</b><small>内容分</small></div>' +
          '<div class="fb-mid">' + U.stars(res.stars, 14) + '<div class="fb-verdict">' + esc(verdictFor(res.stars, res)) + '</div></div>' +
          '<div class="fb-stat">关键词 ' + res.mustHits.length + '/' + res.mustTotal + '<br>加分 ' + res.niceHits.length + '/' + res.niceTotal + '</div>' +
        '</div>' +
        missPanelHtml(t, res) +
        '<div class="fb-keys"><span class="fk-label">全部关键词</span>' + keysHtml(t, res) + '</div>' +
        sampleBlocks(t) +
      '</div>';
    }

    function appendUser(idx, t, text, res, skipped) {
      var msg = document.createElement('div');
      msg.className = 'msg you';
      msg.setAttribute('data-idx', idx);
      msg.innerHTML =
        '<div class="msg-body">' +
          '<div class="msg-meta you-meta"><span>你</span><button class="msg-act" data-say="' + esc(skipped ? t.sample : text) + '" title="听一下你刚才说的">' + icon('volume', 14) + '</button></div>' +
          '<div class="bubble' + (skipped ? ' skipped' : '') + '">' + (skipped ? '（未作答，直接看了示范）' : esc(text)) + '</div>' +
          feedbackHtml(t, res, skipped) +
        '</div>' +
        '<div class="msg-ava you">' + esc(roles.you.initial) + '</div>';
      refs.stream.appendChild(msg);
      scrollBottom();
    }

    /* ------------------------------------------------ 输入区（dock） */
    function inputRowHtml() {
      var err = st.errMsg ? '<div class="err-banner">' + icon('info', 14) + '<span>' + esc(st.errMsg) + '</span></div>' : '';
      if (st.kb) {
        return '<div class="kb-wrap"><textarea id="kb-input" rows="2" placeholder="用英文输入你的回答，例如：Good morning, everyone. Let me share the update…">' + esc(st.kbText || '') + '</textarea>' +
          '<div class="kb-acts"><button class="btn btn-primary" data-act="send">' + icon('arrowRight', 15) + ' 提交</button>' +
          '<button class="btn btn-ghost" data-act="kb">' + icon('mic', 15) + ' 切回语音</button>' +
          '<button class="btn btn-ghost" data-act="skip">' + icon('eye', 15) + ' 看示范</button></div></div>' + err;
      }
      return '<div class="mic-row">' +
        '<div class="mic-box">' +
          '<button class="mic-btn' + (st.listening ? ' listening' : '') + '" data-act="mic" title="' + (st.listening ? '结束并提交' : '开始说话') + '">' + icon(st.listening ? 'stop' : 'mic', 26) + '</button>' +
          '<div class="mic-info">' +
            '<div class="mic-state">' + (st.listening ? '正在听你说…（按空格键或点按钮结束）' : '点击麦克风或按空格键，用英文说出这一轮') + '</div>' +
            '<div class="mic-sub">' + (st.listening ? '说多久都可以，只有按空格键或再点一次按钮才会结束并提交' : '空格键 = 开始 / 结束录音；也可以切到「键盘输入」打字作答') + '</div>' +
            '<div class="live' + (st.listening ? ' on' : '') + '" id="live-text">' + esc(st.interim || '') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="mic-side">' +
          '<button class="btn btn-ghost btn-sm" data-act="kb">' + icon('keyboard', 15) + ' 键盘输入</button>' +
          '<button class="btn btn-ghost btn-sm" data-act="skip">' + icon('eye', 15) + ' 看示范</button>' +
        '</div>' +
      '</div>' + err;
    }

    function refreshInput() {
      var row = el.querySelector('#input-row');
      if (!row) return;
      row.innerHTML = inputRowHtml();
      var ta = row.querySelector('#kb-input');
      if (ta) { ta.focus(); }
    }

    function renderDockForTurn() {
      var idx = st.cur, t = sc.turns[idx];
      st.kbText = ''; st.errMsg = ''; st.interim = '';
      refs.dock.innerHTML =
        '<div class="dock-in">' +
          '<div class="cue">' +
            '<div class="cue-top"><span class="cue-tag">' + icon('mic', 13) + ' 轮到你 · TURN ' + userTurnNo(idx) + ' / ' + uTurns.length + '</span>' +
              '<span class="cue-keys">' + keysHtml(t, null) + '</span></div>' +
            '<p class="cue-txt">' + esc(t.cue) + '</p>' +
            (st.mode === 'guided' && t.hint && t.hint.length ?
              '<details class="hint-box"><summary>' + icon('lightbulb', 14) + ' 不会说？看提示句（' + t.hint.length + '）</summary><ul>' +
              t.hint.map(function (h) { return '<li><button class="hint-say" data-say="' + esc(h) + '" title="听这一句">' + icon('volume', 13) + '</button><span>' + esc(h) + '</span></li>'; }).join('') +
              '</ul></details>' : '') +
          '</div>' +
          '<div class="input-row" id="input-row">' + inputRowHtml() + '</div>' +
        '</div>';
      scrollBottom();
    }

    function renderPostDock(res, idx) {
      var last = isLastUserTurn(idx);
      var nextLabel = last ? '完成练习 · 查看报告' : '下一句';
      var msg;
      if (res.skipped) msg = '本场已看示范 · 本轮不计分';
      else if (res.mustMiss.length === 0) msg = '必须的关键词全部命中' + (res.niceMiss.length ? '，还能再加 ' + res.niceMiss.length + ' 个加分表达' : '，加分表达也全中！');
      else msg = '还差 ' + res.mustMiss.length + ' 个关键词：' + res.mustMiss.map(function (k) { return U.keyInfo(k).label; }).join('、');
      refs.dock.innerHTML =
        '<div class="dock-in dock-post">' +
          '<div class="dp-score">' +
            '<div class="dp-num">' + (res.skipped ? '—' : res.score) + '</div>' +
            '<div class="dp-mid">' + (res.skipped ? '' : U.stars(res.stars, 13)) + '<small>' + (res.skipped ? '本轮未作答' : '本轮内容分') + '</small></div>' +
          '</div>' +
          '<div class="dp-msg">' + esc(msg) + '</div>' +
          '<div class="dp-acts">' +
            '<button class="btn btn-ghost" data-act="retry">' + icon('refresh', 15) + ' 重说一次</button>' +
            '<button class="btn btn-primary" data-act="next">' + nextLabel + ' ' + icon('arrowRight', 15) + '</button>' +
          '</div>' +
        '</div>';
    }

    /* ------------------------------------------------ 流程推进 */
    function advance() {
      if (!refs.dock) return;
      while (st.cur < sc.turns.length) {
        var t = sc.turns[st.cur];
        if (t.r === 'you') {
          updateProgress();
          renderDockForTurn();
          return;
        }
        appendAi(t, st.cur);
        if (st.autoSpeak) {
          HYSpeech.speak(t.t, { rate: st.rate, profile: st.profile });
        }
        st.cur++;
      }
      finish();
    }

    function answer(text) {
      text = String(text || '').trim();
      if (!text) { U.toast('没有识别到内容，再说一次试试', 'warn'); renderDockForTurn(); return; }
      if (stt) { stt.abort(); stt = null; }
      st.listening = false;
      var idx = st.cur, t = sc.turns[idx];
      var res = HYEngine.evalTurn(t, text);
      res.skipped = false;
      st.results[idx] = res;
      appendUser(idx, t, text, res, false);

      var ids = [];
      res.mustHits.concat(res.niceHits).forEach(function (k) { var ki = U.keyInfo(k); if (ki.id != null) ids.push(ki.id); });
      if (ids.length) HYStore.hitPractice(ids);
      highlightSide(ids);

      st.cur = idx + 1;
      updateProgress();
      renderPostDock(res, idx);
    }

    function skipTurn() {
      var idx = st.cur, t = sc.turns[idx];
      if (stt) { stt.abort(); stt = null; }
      st.listening = false;
      var res = { text: '', score: 0, stars: 0, skipped: true, mustHits: [], mustMiss: t.must || [], niceHits: [], niceMiss: t.nice || [], mustTotal: (t.must || []).length, niceTotal: (t.nice || []).length };
      st.results[idx] = res;
      appendUser(idx, t, '', res, true);
      st.cur = idx + 1;
      updateProgress();
      renderPostDock(res, idx);
    }

    function retryTurn() {
      var idx = st.cur - 1;
      if (idx < 0) return;
      var msg = refs.stream.querySelector('.msg.you[data-idx="' + idx + '"]');
      if (msg) msg.remove();
      delete st.results[idx];
      st.cur = idx;
      updateProgress();
      renderDockForTurn();
    }

    function nextTurn() {
      advance();
    }

    /* ------------------------------------------------ 会议报告 */
    function computeSummary() {
      var rows = [], hits = 0, total = 0, sum = 0, answered = 0;
      var used = {};
      uTurns.forEach(function (x, k) {
        var t = x.t, res = st.results[x.i] || { skipped: true, score: 0, mustHits: [], mustMiss: t.must || [], niceHits: [], niceMiss: t.nice || [] };
        rows.push({ t: t, res: res, idx: x.i, k: k + 1 });
        if (!res.skipped) {
          answered++;
          sum += res.score;
          hits += res.mustHits.length;
          total += (t.must || []).length;
          res.mustHits.concat(res.niceHits).forEach(function (kw) { var ki = U.keyInfo(kw); if (ki.id != null) used[ki.id] = 1; });
        }
      });
      var score = answered ? Math.round(sum / answered) : 0;
      return { rows: rows, hits: hits, total: total, score: score, stars: HYEngine.starsFor(score), answered: answered, usedIds: Object.keys(used).map(Number) };
    }

    function reportHtml(sm) {
      var secs = Math.max(1, Math.round((Date.now() - st.startedAt) / 1000));
      var mm = Math.floor(secs / 60), ss = secs % 60;
      var verdict = sm.score >= 85 ? '可以上会了！关键词和表达都很到位。' : sm.score >= 70 ? '表现稳健，再刷一遍把漏掉的词补上就很好。' : sm.score >= 50 ? '基本能开口了，重点把标黄关键词练熟再来一次。' : '已经迈出第一步，先看示范跟读，再挑战一次。';
      var rowsHtml = sm.rows.map(function (r) {
        var miss = r.res.mustMiss || [], nmiss = r.res.niceMiss || [];
        var missHtml = '';
        if (!r.res.skipped) {
          missHtml += miss.length
            ? '<span class="rp-miss"><b>还没说出</b>' + miss.map(function (k) { var i = U.keyInfo(k); return '<em>' + esc(i.label) + '<small>' + esc(i.cn) + '</small></em>'; }).join('') + '</span>'
            : '<span class="rp-ok">必须关键词全部命中</span>';
          if (nmiss.length) {
            missHtml += '<span class="rp-miss bonus"><b>加分没用上</b>' + nmiss.map(function (k) { var i = U.keyInfo(k); return '<em>' + esc(i.label) + '<small>' + esc(i.cn) + '</small></em>'; }).join('') + '</span>';
          }
        }
        return '<div class="rp-row">' +
          '<div class="rp-row-h"><span class="rp-row-n">第 ' + r.k + ' 轮</span>' +
            (r.res.skipped ? '<span class="hd-skip">看了示范</span>' : '<span class="rp-row-sc band-' + (r.res.score >= 85 ? 'a' : r.res.score >= 65 ? 'b' : 'c') + '">' + r.res.score + ' 分</span>') +
            missHtml +
          '</div>' +
          (r.res.text ? '<div class="rp-said">' + esc(r.res.text) + '</div>' : '') +
          '<details class="hd-sample"><summary>示范答案 ①</summary><p>' + esc(r.t.sample) + '</p><div class="fs-cn">' + esc(r.t.cn || '') + '</div></details>' +
          (r.t.sample2 ? '<details class="hd-sample"><summary>示范答案 ②</summary><p>' + esc(r.t.sample2) + '</p></details>' : '') +
        '</div>';
      }).join('');
      var usedWords = sm.usedIds.map(function (id) { var v = U.byId[id]; if (!v) return ''; var s = HYStore.vget(id).s; return '<span class="sw hit' + (s === 2 ? ' ok' : '') + '"><b>' + esc(v.w) + '</b><i>' + esc(v.cn) + '</i><em>' + (s === 2 ? '已掌握' : '学习中') + '</em></span>'; }).join('');
      if (!usedWords) usedWords = '<span class="sb-tip">这一场没有命中关键词，重说一次试试。</span>';
      return '<div class="report card">' +
        '<div class="rp-top">' +
          '<div class="rp-ring">' + U.ring(sm.score, 118, 10) + '<div class="ring-txt"><b>' + sm.score + '</b><small>本场总分</small></div></div>' +
          '<div class="rp-main">' +
            '<div class="eyebrow">PRACTICE REPORT · 练习报告</div>' +
            '<h2>' + esc(sc.title) + '</h2>' +
            '<div class="rp-stars">' + U.stars(sm.stars, 17) + '<span>' + esc(verdict) + '</span></div>' +
            '<div class="rp-stats">' +
              '<div><b>' + sm.hits + '/' + sm.total + '</b><small>关键词命中</small></div>' +
              '<div><b>' + sm.answered + '/' + uTurns.length + '</b><small>完成轮数</small></div>' +
              '<div><b>' + mm + '′' + String(ss).padStart(2, '0') + '″</b><small>练习用时</small></div>' +
              '<div><b>' + sm.usedIds.length + '</b><small>练到的词</small></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="rp-sec"><h4>逐轮回顾</h4>' + rowsHtml + '</div>' +
        '<div class="rp-sec"><h4>本次练到的词 <small>已自动记入 3000 词库进度</small></h4><div class="side-words">' + usedWords + '</div></div>' +
        '<div class="rp-note">' + icon('lightbulb', 15) + '<span>建议：先听一遍自己的回答，再点「再练一次」。第二遍把模式切到「挑战模式」，不看提示句完整说下来，这一场才算真正拿下。</span></div>' +
      '</div>';
    }

    function finish() {
      st.phase = 'done';
      if (stt) { stt.abort(); stt = null; }
      st.listening = false;
      var sm = computeSummary();
      if (!st.saved) {
        st.saved = true;
        HYStore.addSession({
          sid: sc.id, title: sc.title, score: sm.score, stars: sm.stars,
          seconds: Math.round((Date.now() - st.startedAt) / 1000),
          hits: sm.hits, total: sm.total, mode: st.mode,
          turns: sm.rows.map(function (r) {
            return {
              text: r.res.text || '', score: r.res.score || 0, stars: r.res.stars || 0, skipped: !!r.res.skipped,
              miss: (r.res.mustMiss || []).map(function (k) { var i = U.keyInfo(k); return { k: i.label, cn: i.cn }; }),
              sample: r.t.sample, sample2: r.t.sample2 || ''
            };
          })
        });
      }
      var wrap = document.createElement('div');
      wrap.innerHTML = reportHtml(sm);
      refs.stream.appendChild(wrap.firstChild);
      refs.dock.innerHTML =
        '<div class="dock-in dock-post dock-end">' +
          '<div class="dp-msg">' + icon('trophy', 16) + ' 本场得分 <b>' + sm.score + '</b> · 已保存到练习记录</div>' +
          '<div class="dp-acts">' +
            '<button class="btn btn-ghost" data-act="exit">返回列表</button>' +
            '<button class="btn btn-ghost" data-act="history">' + icon('clock', 15) + ' 练习记录</button>' +
            '<button class="btn btn-primary" data-act="again">' + icon('refresh', 15) + ' 再练一次</button>' +
          '</div>' +
        '</div>';
      updateProgress();
      setTimeout(function () {
        var rep = refs.stream.querySelector('.report');
        if (rep && rep.scrollIntoView) rep.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else scrollBottom();
      }, 80);
    }

    /* ------------------------------------------------ 语音输入 */
    function startMic() {
      if (st.listening) { if (stt) stt.stop(); return; }
      st.errMsg = '';
      HYSpeech.stopSpeak();
      stt = HYSpeech.createSTT({
        onStart: function () { st.listening = true; refreshInput(); },
        onInterim: function (text) {
          st.interim = text;
          var lt = el.querySelector('#live-text');
          if (lt) lt.textContent = text;
        },
        onNotice: function (code) {
          if (code !== 'no-speech') return;
          var lt = el.querySelector('#live-text');
          if (lt && !lt.textContent) lt.textContent = '（还没有听到声音，继续在听…说完点按钮结束）';
        },
        onEnd: function (text) {
          st.listening = false;
          st.interim = '';
          if (text) answer(text);
          else if (st.phase === 'run' && el.querySelector('#input-row')) {
            refreshInput();
            U.toast('没有听到内容，靠近麦克风再说一次', 'warn');
          }
        },
        onError: function (code) {
          st.listening = false;
          stt = null;
          st.errMsg = HYSpeech.errorText(code);
          if (code === 'no-speech' || code === 'aborted') {
            var row = el.querySelector('#input-row');
            if (row) refreshInput();
            U.toast(st.errMsg, 'warn');
          } else {
            st.kb = true; // 自动降级为键盘输入
            var row2 = el.querySelector('#input-row');
            if (row2) refreshInput();
            U.toast(st.errMsg, 'warn', 4200);
          }
        }
      });
      stt.start();
    }

    /* ------------------------------------------------ 状态切换 */
    function syncTops() {
      var p = el.querySelector('.practice');
      if (p) p.classList.toggle('show-cn', st.showCn);
      var tCn = el.querySelector('.tool[data-act="toggle-cn"]');
      if (tCn) tCn.classList.toggle('on', st.showCn);
      var tMode = el.querySelector('.tool[data-act="toggle-mode"]');
      if (tMode) { tMode.classList.toggle('on', st.mode === 'challenge'); tMode.querySelector('span').textContent = st.mode === 'guided' ? '引导' : '挑战'; }
      var tRate = el.querySelector('.tool[data-act="rate"]');
      if (tRate) tRate.textContent = rateLabel(st.rate);
      var tAuto = el.querySelector('.tool[data-act="toggle-auto"]');
      if (tAuto) tAuto.classList.toggle('on', st.autoSpeak);
    }

    function startRun(fresh) {
      if (fresh) {
        if (stt) { stt.abort(); stt = null; }
        HYSpeech.stopSpeak();
        st.phase = 'run'; st.cur = 0; st.results = {}; st.saved = false; st.listening = false; st.kb = false; st.kbText = ''; st.errMsg = ''; st.interim = '';
        st.startedAt = Date.now();
      }
      el.innerHTML = runHtml();
      refs.chat = el.querySelector('#pr-chat');
      refs.stream = el.querySelector('#pr-stream');
      refs.dock = el.querySelector('#pr-dock');
      refs.side = el.querySelector('#pr-side');
      refs.dots = el.querySelector('#pr-dots');
      refs.count = el.querySelector('#pr-count');
      updateProgress();
      advance();
    }

    function mountIntro() {
      el.innerHTML = introHtml();
      st.phase = 'intro';
      [250, 700, 1500].forEach(function (d) { setTimeout(function () { if (st.phase === 'intro') refreshVoiceInfo(); }, d); });
    }

    /* ------------------------------------------------ 事件 */
    function onClick(e) {
      var say = e.target.closest('[data-say]');
      if (say) {
        e.stopPropagation();
        speakText(say.getAttribute('data-say'), say.hasAttribute('data-say-ai'));
        return;
      }
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');

      if (act === 'exit') {
        if (st.phase === 'run' && !st.saved && uTurns.some(function (x) { return st.results[x.i]; })) {
          if (!window.confirm('练习还没结束，退出后本场进度不会保存。确定退出吗？')) return;
        }
        if (stt) stt.abort();
        HYSpeech.stopSpeak();
        location.hash = '#/meetings';
        return;
      }
      if (act === 'start') { startRun(true); return; }
      if (act === 'again') { startRun(true); return; }
      if (act === 'history') { if (stt) stt.abort(); HYSpeech.stopSpeak(); location.hash = '#/history'; return; }
      if (act === 'setmode') {
        st.mode = b.getAttribute('data-m') === 'challenge' ? 'challenge' : 'guided';
        HYStore.setSetting('mode', st.mode);
        el.querySelectorAll('[data-act="setmode"]').forEach(function (x) { x.classList.toggle('on', x === b); });
        return;
      }
      if (act === 'setrate') {
        st.rate = Number(b.getAttribute('data-r')) || 1;
        HYStore.setSetting('rate', st.rate);
        el.querySelectorAll('[data-act="setrate"]').forEach(function (x) { x.classList.toggle('on', x === b); });
        return;
      }
      if (act === 'toggle-cn') {
        st.showCn = !st.showCn; HYStore.setSetting('showCn', st.showCn);
        if (st.phase === 'intro') { el.querySelectorAll('[data-act="toggle-cn"]').forEach(function (x) { x.classList.toggle('on', st.showCn); }); }
        syncTops();
        return;
      }
      if (act === 'toggle-auto') {
        st.autoSpeak = !st.autoSpeak; HYStore.setSetting('autoSpeak', st.autoSpeak);
        if (st.phase === 'intro') { el.querySelectorAll('[data-act="toggle-auto"]').forEach(function (x) { x.classList.toggle('on', st.autoSpeak); }); }
        syncTops();
        if (!st.autoSpeak) HYSpeech.stopSpeak();
        return;
      }
      if (act === 'setvoice') {
        var pv = b.getAttribute('data-v');
        st.profile = (pv === 'zhixing' || pv === 'nansheng') ? pv : 'yujie';
        HYStore.setSetting('voiceProfile', st.profile);
        el.querySelectorAll('[data-act="setvoice"]').forEach(function (x) { x.classList.toggle('on', x === b); });
        refreshVoiceInfo();
        HYSpeech.speak("Hi, thanks for making time today. Let's get started.", { rate: st.rate, profile: st.profile });
        return;
      }
      if (act === 'testvoice') {
        HYSpeech.speak("Thanks for joining. Let's get started. I'd like to walk you through the numbers first.", { rate: st.rate, profile: st.profile });
        return;
      }
      if (act === 'rate') {
        var i = RATES.indexOf(st.rate);
        st.rate = RATES[(i + 1) % RATES.length];
        HYStore.setSetting('rate', st.rate);
        syncTops();
        return;
      }
      if (act === 'toggle-mode') {
        if (stt) { stt.abort(); stt = null; }
        st.listening = false;
        st.mode = st.mode === 'guided' ? 'challenge' : 'guided';
        HYStore.setSetting('mode', st.mode);
        syncTops();
        if (st.phase === 'run' && st.cur < sc.turns.length && sc.turns[st.cur].r === 'you' && !st.results[st.cur]) renderDockForTurn();
        U.toast(st.mode === 'guided' ? '已切换到引导模式：不会说时可展开提示句' : '已切换到挑战模式：提示句已隐藏', 'ok', 2000);
        return;
      }

      /* 以下只在 run 阶段 */
      if (st.phase !== 'run') return;
      if (act === 'mic') { startMic(); return; }
      if (act === 'kb') {
        if (stt) { stt.abort(); stt = null; }
        st.listening = false; st.interim = ''; st.kb = !st.kb;
        refreshInput();
        return;
      }
      if (act === 'send') {
        var ta = el.querySelector('#kb-input');
        var txt = ta ? ta.value.trim() : '';
        if (!txt) { U.toast('先输入你的英文回答', 'warn'); return; }
        st.kbText = txt;
        answer(txt);
        return;
      }
      if (act === 'skip') { skipTurn(); return; }
      if (act === 'retry') { retryTurn(); return; }
      if (act === 'next') { nextTurn(); return; }
    }

    function onInput(e) {
      if (e.target && e.target.id === 'kb-input') st.kbText = e.target.value;
    }
    function onKey(e) {
      if (e.target && e.target.id === 'kb-input') {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          var btn = el.querySelector('[data-act="send"]');
          if (btn) btn.click();
        }
      }
    }

    /* 空格键 = 录音开 / 关（输入框打字时不接管；开场页、反馈阶段不接管） */
    function onSpace(e) {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      var t = e.target;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) return;
      if (st.phase !== 'run' || st.kb) return;
      if (!el.querySelector('#input-row')) return;
      e.preventDefault();
      if (e.repeat) return;
      startMic();
    }

    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('keydown', onKey);
    window.addEventListener('keydown', onSpace);

    /* 进入：先显示开场页 */
    HYStore.setSetting('mode', st.mode);
    mountIntro();

    return function cleanup() {
      if (stt) { try { stt.abort(); } catch (e) { } stt = null; }
      HYSpeech.stopSpeak();
      el.removeEventListener('click', onClick);
      el.removeEventListener('input', onInput);
      el.removeEventListener('keydown', onKey);
      window.removeEventListener('keydown', onSpace);
    };
  };
})();
