/* 语音能力：朗读（TTS，Web Speech Synthesis）与语音识别（STT，Web Speech Recognition），带完整降级 */
(function () {
  var synth = window.speechSynthesis || null;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var voices = [];
  var chosenMap = {};
  var speakSeq = 0;
  var curBtn = null;   /* 当前正在播放语音的按钮（用于播放动画） */

  function clearPlaying() {
    if (curBtn) { try { curBtn.classList.remove('say-playing'); } catch (e) { } curBtn = null; }
  }
  function markPlaying(btn) {
    if (!btn) return;
    if (curBtn && curBtn !== btn) { try { curBtn.classList.remove('say-playing'); } catch (e) { } }
    curBtn = btn;
    btn.classList.add('say-playing');
  }

  /* AI 声线：pitch 越低越低沉成熟；prefer 为优先声音名称片段（越靠前越优先），avoid 为回避 */
  var PROFILES = {
    yujie: {
      label: '御姐音', gender: 'f', pitch: 0.84, rate: 0.96,
      prefer: ['aria', 'sonia', 'ava', 'emma', 'michelle', 'google uk english female', 'google us english', 'libby', 'natasha', 'clara', 'samantha', 'karen', 'moira', 'tessa', 'victoria', 'fiona', 'allison', 'serena', 'kate', 'zoe'],
      avoid: ['xiaoxiao', 'xiaoyi', 'zira', 'hazel', 'susan']
    },
    zhixing: {
      label: '知性女声', gender: 'f', pitch: 0.97, rate: 1,
      prefer: ['jenny', 'libby', 'emma', 'aria', 'ava', 'google us english', 'sonia', 'michelle', 'samantha', 'karen', 'zoe', 'victoria', 'fiona', 'zira'],
      avoid: ['xiaoxiao', 'xiaoyi']
    },
    nansheng: {
      label: '沉稳男声', gender: 'm', pitch: 0.9, rate: 0.97,
      prefer: ['andrew', 'brian', 'guy', 'christopher', 'eric', 'steffan', 'ryan', 'thomas', 'david', 'mark', 'george', 'daniel', 'alex', 'google uk english male'],
      avoid: []
    },
    neutral: {
      label: '标准', gender: '', pitch: 1, rate: 1,
      prefer: ['aria', 'jenny', 'ava', 'sonia', 'emma', 'google us english', 'google uk english female', 'libby', 'samantha', 'zira', 'guy', 'andrew', 'brian', 'david', 'mark'],
      avoid: ['xiaoxiao', 'xiaoyi']
    }
  };
  var FEMALE_RE = /(aria|jenny|sonia|libby|michelle|emma|ava|natasha|clara|samantha|karen|moira|tessa|victoria|fiona|allison|susan|zira|hazel|catherine|linda|heera|female|woman|nicky|joelle|serena|kate|martha|zoe|veena|katja|lekha|sara|nancy|amber|cora|elizabeth|monica|margaret|melina|google us english)/;
  var MALE_RE = /(guy|andrew|brian|christopher|eric|roger|steffan|ryan|thomas|david|mark|george|james|daniel|alex|fred|aaron|eddy|reed|rocko|grandpa|senior|male|liam|chris|brandon|jacob|kevin|adam|tony|jason|tom|harry|oliver|noah|ethan)/;

  function voiceGender(v) {
    var n = (v.name || '').toLowerCase();
    if (FEMALE_RE.test(n)) return 'f';
    if (MALE_RE.test(n)) return 'm';
    return '';
  }
  /* 神经网络 / 在线自然语音（Edge 的 Online (Natural)、macOS 的 Enhanced 等）远比本机 SAPI 自然 */
  function isNatural(n) { return /natural|neural|online|premium|enhanced/.test(n); }

  function refreshVoices() {
    if (!synth) return [];
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
    if (voices.length) chosenMap = {};
    return voices;
  }

  function scoreVoice(v, prof) {
    var n = (v.name || '').toLowerCase(), l = (v.lang || '').toLowerCase();
    if (l.indexOf('en') !== 0) return -999;
    var s = 0;
    if (l.indexOf('en-us') === 0) s += 6; else if (l.indexOf('en-gb') === 0) s += 5; else s += 1;
    if (isNatural(n)) s += 40;
    else if (n.indexOf('google') >= 0) s += 16;
    else if (!v.localService) s += 6;
    if (v.localService && !isNatural(n) && n.indexOf('google') < 0) s -= 6; // 本机 SAPI 偏机械
    var g = voiceGender(v);
    if (prof.gender) {
      if (g === prof.gender) s += 8;
      else if (g && g !== prof.gender) return -999;
      else s -= 6;
    }
    for (var i = 0; i < prof.prefer.length; i++) { if (n.indexOf(prof.prefer[i]) >= 0) { s += 26 - i * 1.2; break; } }
    for (var k = 0; k < (prof.avoid || []).length; k++) { if (n.indexOf(prof.avoid[k]) >= 0) { s -= 40; break; } }
    return s;
  }

  function pickVoice(force, profile) {
    profile = PROFILES[profile] ? profile : 'neutral';
    if (chosenMap[profile] && !force) return chosenMap[profile];
    var st = window.HYStore ? window.HYStore.settings : {};
    var want = st.voice;
    if (want) {
      for (var j = 0; j < voices.length; j++) if (voices[j].voiceURI === want) { chosenMap[profile] = voices[j]; return voices[j]; }
    }
    var prof = PROFILES[profile];
    var best = null, bestS = -1e9, any = null, anyS = -1e9;
    for (var i = 0; i < voices.length; i++) {
      var v = voices[i], s = scoreVoice(v, prof);
      if (s > anyS) { anyS = s; any = v; }
      if (s > bestS) { bestS = s; best = v; }
    }
    chosenMap[profile] = best || any || null;
    return chosenMap[profile];
  }

  function voiceInfo(profile) {
    var v = pickVoice(false, profile);
    if (!v) return { name: '', natural: false, lang: '' };
    return { name: v.name || '', natural: isNatural((v.name || '').toLowerCase()), lang: v.lang || '' };
  }

  if (synth) {
    refreshVoices();
    if (typeof synth.onvoiceschanged !== 'undefined') {
      synth.onvoiceschanged = function () { refreshVoices(); };
    }
  }

  function stopSpeak() {
    speakSeq++;
    clearPlaying();
    if (!synth) return;
    try { synth.cancel(); } catch (e) { }
  }

  /* 按句子切开：逐句朗读、句间留一点停顿，比整段一口气念自然，也避免长句被浏览器截断 */
  function splitSentences(text) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return [];
    var parts;
    try { parts = t.split(/(?<=[.!?…])\s+(?=["'“‘(]?[A-Z0-9])/); } catch (e) { parts = [t]; }
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!p) continue;
      if (out.length && out[out.length - 1].length < 14) out[out.length - 1] += ' ' + p;
      else out.push(p);
    }
    return out;
  }

  function speak(text, opts) {
    opts = opts || {};
    if (!synth || !text) { clearPlaying(); return Promise.resolve(false); }
    var profile = PROFILES[opts.profile] ? opts.profile : 'neutral';
    var prof = PROFILES[profile];
    try { synth.cancel(); } catch (e) { }
    var seq = ++speakSeq;
    var sents = splitSentences(text);
    if (!sents.length) return Promise.resolve(false);
    var st = opts.rate || (window.HYStore ? window.HYStore.settings.rate : 1) || 1;
    var rate = Math.max(0.5, Math.min(2, st * prof.rate));
    var v = pickVoice(false, profile);
    var lang = v && v.lang ? v.lang : 'en-US';

    function one(s) {
      return new Promise(function (resolve) {
        if (seq !== speakSeq) { resolve(false); return; }
        var settled = false, guard = null;
        function done(ok) { if (settled) return; settled = true; clearTimeout(guard); resolve(ok); }
        try {
          var u = new SpeechSynthesisUtterance(s);
          if (v) u.voice = v;
          u.lang = lang;
          u.rate = rate; u.pitch = prof.pitch; u.volume = 1;
          u.onend = function () { done(true); };
          u.onerror = function () { done(false); };
          guard = setTimeout(function () { done(true); }, Math.max(8000, s.length * 150 / rate));
          try { if (synth.paused) synth.resume(); } catch (e) { }
          synth.speak(u);
        } catch (e) { done(false); }
      });
    }

    var chain = Promise.resolve(true);
    sents.forEach(function (s, i) {
      chain = chain.then(function () {
        if (seq !== speakSeq) return false;
        return new Promise(function (res) { setTimeout(res, i === 0 ? 40 : 130); }).then(function () { return one(s); });
      });
    });
    return chain.then(function (ok) {
      if (seq === speakSeq) clearPlaying();
      return ok;
    });
  }

  /* ---------------- 语音识别 ----------------
     只在用户主动点「结束」时才停止并提交：不做静音自动收尾，也不设最长时长上限。
     浏览器自行结束识别会话（静音超时、服务断开等）时自动续听，绝不自动提交。 */
  function createSTT(handlers) {
    handlers = handlers || {};
    var rec = null, finalText = '', shownText = '', active = false, done = false, stopping = false;
    var closeTimer = null, restartTimer = null, restartCount = 0;

    function clearTimers() {
      clearTimeout(closeTimer); clearTimeout(restartTimer);
      closeTimer = restartTimer = null;
    }
    function finish(text, ok) {
      if (done) return;
      done = true; active = false; stopping = false; clearTimers();
      try { rec && rec.stop(); } catch (e) { }
      if (handlers.onEnd) handlers.onEnd(ok ? String(text == null ? '' : text).trim() : '');
    }
    function attach() {
      try { rec = new SR(); } catch (e) { return false; }
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 1;
      rec.onstart = function () { restartCount = 0; if (handlers.onStart) handlers.onStart(); };
      rec.onresult = function (e) {
        if (done) return;
        var it = '';
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var r = e.results[i];
          if (r.isFinal) finalText += (finalText ? ' ' : '') + String(r[0].transcript || '').trim();
          else it += r[0].transcript;
        }
        shownText = (finalText + ' ' + it).trim();
        if (handlers.onInterim) handlers.onInterim(shownText);
      };
      rec.onerror = function (e) {
        var err = (e && e.error) || 'error';
        if (done || err === 'aborted') return;
        if (err === 'no-speech') {
          // 暂时没听到声音：不结束，交给 onend 续听
          if (handlers.onNotice) handlers.onNotice('no-speech');
          return;
        }
        // 权限 / 设备 / 服务类错误：无法继续听，结束并上报
        done = true; active = false; stopping = false; clearTimers();
        try { rec.abort(); } catch (e2) { }
        if (handlers.onError) handlers.onError(err);
      };
      rec.onend = function () {
        if (done) return;
        if (stopping) { finish(shownText || finalText, true); return; }
        // 浏览器自行收尾：换一个全新识别实例自动续听，绝不自动提交
        rec = null;
        resume();
      };
      return true;
    }
    function resume() {
      if (done || stopping || !active) return;
      clearTimeout(restartTimer);
      restartTimer = setTimeout(function () {
        if (done || stopping || !active) return;
        try {
          if (!rec) attach();
          rec.start();
        } catch (e) {
          restartCount++;
          if (restartCount >= 5) { finish(shownText || finalText, true); return; }
          attach(); // 换一个识别实例再试
          resume();
        }
      }, 200);
    }
    function start() {
      if (!SR) { if (handlers.onError) handlers.onError('unsupported'); return false; }
      finalText = ''; shownText = ''; done = false; stopping = false; active = true; restartCount = 0;
      if (!attach()) { done = true; active = false; if (handlers.onError) handlers.onError('unsupported'); return false; }
      try { rec.start(); } catch (e) {
        done = true; active = false;
        if (handlers.onError) handlers.onError('start-failed');
        return false;
      }
      return true;
    }
    function stop() {
      // 用户主动结束：收尾并提交（优先用已确认文本，没有则用最后显示的识别文本）
      if (done || !active || stopping) return;
      stopping = true;
      clearTimers();
      try { rec && rec.stop(); } catch (e) { }
      closeTimer = setTimeout(function () { if (!done) finish(shownText || finalText, true); }, 1500);
    }
    function abort() {
      if (done) return;
      done = true; active = false; stopping = false; clearTimers();
      try { rec && rec.abort(); } catch (e) { }
    }
    return { start: start, stop: stop, abort: abort, isActive: function () { return active; } };
  }

  var ERROR_TEXT = {
    unsupported: '当前浏览器不支持语音识别，已切换为键盘输入。推荐使用 Edge 或 Chrome。',
    'not-allowed': '没有麦克风权限。请在地址栏左侧允许麦克风后重试，或直接用键盘输入。',
    'service-not-allowed': '浏览器禁止了语音识别服务。请检查权限设置，或改用键盘输入。',
    network: '语音识别服务连接失败（Chrome 在国内可能连不上识别服务）。建议改用 Edge 浏览器，或先用键盘输入。',
    'audio-capture': '没有检测到麦克风设备。请检查设备后重试，或先用键盘输入。',
    'no-speech': '没有听到声音。靠近麦克风再说一次，或切换键盘输入。',
    'start-failed': '语音识别启动失败，已切换为键盘输入。',
    'language-not-supported': '当前浏览器不支持英语识别，请改用键盘输入。'
  };

  /* 点击任意「朗读」按钮 → 按钮进入播放动画；语音播完（speak 的 Promise 结束）或被打断时移除 */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-say]') : null;
    if (b) markPlaying(b);
  }, true);

  window.HYSpeech = {
    tts: !!synth, stt: !!SR,
    profiles: PROFILES,
    refreshVoices: refreshVoices,
    voices: function () { return voices; },
    pickVoice: pickVoice,
    voiceInfo: voiceInfo,
    speak: speak, stopSpeak: stopSpeak,
    createSTT: createSTT,
    errorText: function (code) { return ERROR_TEXT[code] || ('语音识别出错（' + code + '），已切换为键盘输入。'); }
  };
})();
