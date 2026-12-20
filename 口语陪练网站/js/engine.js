/* 口语评分引擎：关键词命中判定 + 本轮评分（纯函数，浏览器 / Node 通用） */
(function (root) {
  function baseClean(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/[\u2019\u2018`]/g, "'")
      .replace(/[^a-z0-9'%]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* 生成两种归一化形式：连字符拆成空格 / 连字符直接去掉（照顾 on-time / on time / ontime） */
  function variants(s) {
    var raw = String(s == null ? '' : s).replace(/-/g, ' ');
    var spaced = baseClean(raw);
    var joined = baseClean(String(s == null ? '' : s).replace(/-/g, ''));
    var out = [' ' + spaced + ' '];
    if (joined !== spaced) out.push(' ' + joined + ' ');
    return out;
  }

  function esc(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /* 单词末尾允许常见词形变化：s / es / ed / d / ing */
  function matchAlt(transVariants, alt) {
    var a = String(alt).toLowerCase().trim();
    if (!a) return false;
    var kv = variants(a);
    for (var i = 0; i < kv.length; i++) {
      var tokens = kv[i].trim().split(' ');
      var head = tokens.slice(0, -1).map(esc);
      var last = esc(tokens[tokens.length - 1]) + "(?:s|es|ed|d|ing)?";
      var src = '(?:^| )' + head.concat([last]).join(' ') + '(?= |$)';
      var re;
      try { re = new RegExp(src, 'i'); } catch (e) { continue; }
      for (var j = 0; j < transVariants.length; j++) {
        if (re.test(transVariants[j])) return true;
      }
    }
    return false;
  }

  /* key 支持 "a|b" 表示任一命中即可 */
  function hitKeyword(transcript, key) {
    if (!transcript) return false;
    var tv = variants(transcript);
    var alts = String(key).split('|');
    for (var i = 0; i < alts.length; i++) {
      if (matchAlt(tv, alts[i])) return true;
    }
    return false;
  }

  function starsFor(score) {
    if (score >= 92) return 5;
    if (score >= 75) return 4;
    if (score >= 55) return 3;
    if (score >= 30) return 2;
    if (score > 0) return 1;
    return 0;
  }

  function evalTurn(turn, transcript) {
    var text = String(transcript == null ? '' : transcript).trim();
    var must = (turn && turn.must) || [];
    var nice = (turn && turn.nice) || [];
    var mustHits = must.filter(function (k) { return hitKeyword(text, k); });
    var niceHits = nice.filter(function (k) { return hitKeyword(text, k); });
    var mustMiss = must.filter(function (k) { return mustHits.indexOf(k) < 0; });
    var niceMiss = nice.filter(function (k) { return niceHits.indexOf(k) < 0; });
    var words = text ? text.split(/\s+/).filter(function (w) { return /[a-z0-9]/i.test(w); }).length : 0;
    var score = 0;
    if (words > 0) {
      var mr = must.length ? mustHits.length / must.length : 1;
      var nr = nice.length ? niceHits.length / nice.length : 1;
      var content = nice.length ? (mr * 0.78 + nr * 0.22) : mr;
      score = Math.round(content * 100);
      if (words < 5) score = Math.round(score * 0.55);
      if (words < 3) score = Math.round(score * 0.5);
    }
    return {
      text: text, score: score, stars: starsFor(score), words: words,
      mustHits: mustHits, mustMiss: mustMiss, niceHits: niceHits, niceMiss: niceMiss,
      mustTotal: must.length, niceTotal: nice.length
    };
  }

  root.HYEngine = { hitKeyword: hitKeyword, evalTurn: evalTurn, variants: variants, starsFor: starsFor };
})(typeof window !== 'undefined' ? window : globalThis);
