/* 语音能力：朗读（TTS，Web Speech Synthesis）与语音识别（STT，Web Speech Recognition），带完整降级 */
(function () {
  var synth = window.speechSynthesis || null;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var voices = [];
  var chosen = null;

  var PREFER = ['google us english', 'aria', 'jenny', 'guy', 'samantha', 'ava', 'allison', 'natural', 'google uk english female', 'daniel', 'zira', 'david', 'mark'];

  function refreshVoices() {
    if (!synth) return [];
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
    if (voices.length) pickVoice(true);
    return voices;
  }

  function scoreVoice(v) {
    var s = 0, n = (v.name || '').toLowerCase(), l = (v.lang || '').toLowerCase();
    if (l.indexOf('en-us') === 0) s += 6; else if (l.indexOf('en-gb') === 0) s += 4; else if (l.indexOf('en') === 0) s += 2; else return -99;
    if (v.localService) s += 1;
    for (var i = 0; i < PREFER.length; i++) { if (n.indexOf(PREFER[i]) >= 0) { s += 6 - i * 0.3; break; } }
    if (n.indexOf('natural') >= 0) s += 5;
    if (n.indexOf('google') >= 0) s += 3;
    if (n.indexOf('microsoft') >= 0) s += 2;
    return s;
  }

  function pickVoice(force) {
    if (chosen && !force) return chosen;
    var st = window.HYStore ? window.HYStore.settings : {};
    var want = st.voice;
    var best = null, bestS = -1e9;
    for (var i = 0; i < voices.length; i++) {
      var v = voices[i];
      if (want && v.voiceURI === want) { chosen = v; return v; }
      var s = scoreVoice(v);
      if (s > bestS) { bestS = s; best = v; }
    }
    chosen = best;
    return best;
  }

  if (synth) {
    refreshVoices();
    if (typeof synth.onvoiceschanged !== 'undefined') {
      synth.onvoiceschanged = function () { refreshVoices(); };
    }
  }

  function stopSpeak() {
    if (!synth) return;
    try { synth.cancel(); } catch (e) { }
  }

  function speak(text, opts) {
    opts = opts || {};
    if (!synth || !text) return Promise.resolve(false);
    try { synth.cancel(); } catch (e) { }
    return new Promise(function (resolve) {
      var settled = false, guard = null;
      function done(ok) { if (settled) return; settled = true; clearTimeout(guard); resolve(ok); }
      setTimeout(function () {
        try {
          var u = new SpeechSynthesisUtterance(String(text));
          var st = window.HYStore ? window.HYStore.settings : { rate: 1 };
          var v = pickVoice();
          if (v) { u.voice = v; u.lang = v.lang || 'en-US'; } else { u.lang = 'en-US'; }
          u.rate = opts.rate || st.rate || 1;
          u.pitch = 1; u.volume = 1;
          u.onend = function () { done(true); };
          u.onerror = function () { done(false); };
          guard = setTimeout(function () { done(true); }, Math.max(9000, String(text).length * 120));
          try { if (synth.paused) synth.resume(); } catch (e) { }
          synth.speak(u);
        } catch (e) { done(false); }
      }, 40);
    });
  }

  /* ---------------- 语音识别 ---------------- */
  function createSTT(handlers) {
    handlers = handlers || {};
    var rec = null, finalText = '', active = false, done = false;
    var silenceTimer = null, maxTimer = null, closeTimer = null;

    function clearTimers() {
      clearTimeout(silenceTimer); clearTimeout(maxTimer); clearTimeout(closeTimer);
      silenceTimer = maxTimer = closeTimer = null;
    }
    function finish(text, ok) {
      if (done) return;
      done = true; active = false; clearTimers();
      try { rec && rec.stop(); } catch (e) { }
      if (handlers.onEnd) handlers.onEnd(ok ? String(text || '').trim() : '');
    }
    function resetSilence() {
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(function () {
        if (active && finalText) stop();
        else if (active) { /* 还没听到内容，继续等 */ }
      }, 2600);
    }
    function start() {
      if (!SR) { if (handlers.onError) handlers.onError('unsupported'); return false; }
      finalText = ''; done = false; active = true;
      try { rec = new SR(); } catch (e) { if (handlers.onError) handlers.onError('unsupported'); return false; }
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 1;

      rec.onstart = function () { if (handlers.onStart) handlers.onStart(); };
      rec.onresult = function (e) {
        if (done) return;
        var it = '';
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var r = e.results[i];
          if (r.isFinal) finalText += (finalText ? ' ' : '') + String(r[0].transcript || '').trim();
          else it += r[0].transcript;
        }
        var shown = (finalText + ' ' + it).trim();
        if (handlers.onInterim) handlers.onInterim(shown);
        resetSilence();
      };
      rec.onerror = function (e) {
        var err = (e && e.error) || 'error';
        if (err === 'aborted' || done) return;
        if (err === 'no-speech') {
          if (!finalText) { done = true; active = false; clearTimers(); if (handlers.onError) handlers.onError('no-speech'); }
          return;
        }
        done = true; active = false; clearTimers();
        try { rec.abort(); } catch (e2) { }
        if (handlers.onError) handlers.onError(err);
      };
      rec.onend = function () {
        if (done) return;
        finish(finalText, true);
      };
      try { rec.start(); } catch (e) {
        done = true; active = false;
        if (handlers.onError) handlers.onError('start-failed');
        return false;
      }
      maxTimer = setTimeout(function () { stop(); }, 45000);
      return true;
    }
    function stop() {
      if (!active || done) return;
      clearTimers();
      try { rec && rec.stop(); } catch (e) { }
      closeTimer = setTimeout(function () { if (!done) finish(finalText, true); }, 900);
    }
    function abort() {
      if (done) return;
      done = true; active = false; clearTimers();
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

  window.HYSpeech = {
    tts: !!synth, stt: !!SR,
    refreshVoices: refreshVoices,
    voices: function () { return voices; },
    pickVoice: pickVoice,
    speak: speak, stopSpeak: stopSpeak,
    createSTT: createSTT,
    errorText: function (code) { return ERROR_TEXT[code] || ('语音识别出错（' + code + '），已切换为键盘输入。'); }
  };
})();
