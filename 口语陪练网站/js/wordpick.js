/* 划词收录：在页面任意位置选中英文单词/短语 → 鼠标右键 → 加入「我的词库」；
   若该词已在 3000 词库或我的词库中，则提示「词库已有该单词」 */
(function () {
  var menu = null, cur = null;

  function ensureMenu() {
    if (menu) return menu;
    menu = document.createElement('div');
    menu.className = 'ctx-menu';
    menu.id = 'ctx-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML =
      '<div class="ctx-word"><b id="ctx-word-t"></b><span>加入后可在「我的词库」里复习</span></div>' +
      '<button type="button" class="ctx-item" id="ctx-add">' +
        '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>' +
        '<span>加入我的词库</span></button>';
    document.body.appendChild(menu);
    menu.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    menu.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('#ctx-add') : null;
      if (b && cur) addWord(cur.w, cur.ex);
      hide();
    });
    return menu;
  }

  function hide() {
    if (menu) menu.classList.remove('show');
    cur = null;
  }

  function clean(s) {
    return String(s || '')
      .replace(/[\u2018\u2019\u02bc`]/g, "'")
      .replace(/\s+/g, ' ')
      .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')
      .trim();
  }

  function validWord(w) {
    if (!w || w.length > 48) return false;
    if (!/[A-Za-z]/.test(w)) return false;
    if (!/^[A-Za-z][A-Za-z'\- ]*$/.test(w)) return false;
    if (w.split(' ').length > 5) return false;
    return true;
  }

  /* 取选中词所在的句子，作为「我的词库」里的例句上下文 */
  function contextOf(sel, word) {
    try {
      var node = sel.anchorNode;
      if (!node) return '';
      var text = node.nodeType === 3 ? node.data : (node.textContent || '');
      if (!text) return '';
      var lower = text.toLowerCase();
      var i = lower.indexOf(word.toLowerCase());
      var start = 0, end = text.length;
      if (i >= 0) {
        var before = text.slice(0, i), after = text.slice(i + word.length);
        var m1 = before.match(/[^.!?。！？]*$/);
        var m2 = after.match(/^[^.!?。！？]*[.!?。！？]?/);
        start = i - (m1 ? m1[0].length : 0);
        end = i + word.length + (m2 ? m2[0].length : 0);
      }
      var s = text.slice(start, end).replace(/\s+/g, ' ').trim();
      if (!s) {
        var el = node.nodeType === 3 ? node.parentElement : node;
        if (el) s = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160);
      }
      return s.slice(0, 180);
    } catch (e) { return ''; }
  }

  /* 没先选中、直接对着单词右键时：按光标位置取光标下的那个英文单词并选中它 */
  function wordAtPoint(x, y) {
    try {
      var range = null;
      if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(x, y);
      else if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode) { range = document.createRange(); range.setStart(p.offsetNode, p.offset); }
      }
      if (!range || !range.startContainer || range.startContainer.nodeType !== 3) return '';
      var node = range.startContainer, text = node.data, pos = range.startOffset;
      if (pos >= text.length) pos = text.length - 1;
      if (pos < 0) return '';
      var isCh = function (c) { return /[A-Za-z'\-]/.test(c); };
      if (!isCh(text[pos]) && !(pos > 0 && isCh(text[pos - 1]))) return '';
      if (!isCh(text[pos]) && pos > 0) pos--;
      var s = pos, e = pos;
      while (s > 0 && isCh(text[s - 1])) s--;
      while (e < text.length - 1 && isCh(text[e + 1])) e++;
      var word = text.slice(s, e + 1);
      if (!/[A-Za-z]/.test(word)) return '';
      var r2 = document.createRange();
      r2.setStart(node, s); r2.setEnd(node, e + 1);
      var sel2 = window.getSelection();
      sel2.removeAllRanges(); sel2.addRange(r2);
      return word;
    } catch (e) { return ''; }
  }

  function addWord(word, ex) {
    var w = clean(word);
    if (!w) return;
    var U = window.HY && HY.util;
    var inVocab = window.HYStore && HYStore.findVocab(w);
    var inCustom = window.HYStore && HYStore.hasCustom(w);
    if (inVocab) {
      if (U) U.toast('词库已有该单词：' + w + (inVocab.cn ? '（' + String(inVocab.cn).split('；')[0] + '）' : ''), 'warn', 2800);
      return;
    }
    if (inCustom) {
      if (U) U.toast('词库已有该单词：' + w + '（我的词库）', 'warn', 2800);
      return;
    }
    HYStore.addCustom(w, ex);
    if (U) U.toast('已加入我的词库：' + w, 'ok', 2600);
    try { window.dispatchEvent(new Event('hy-custom-change')); } catch (e) { }
  }

  document.addEventListener('contextmenu', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, [contenteditable="true"], #ctx-menu')) return;
    var sel = window.getSelection ? window.getSelection() : null;
    var w = clean(sel ? String(sel) : '');
    if (!validWord(w)) {
      /* 没有先选中文本：取鼠标下的单词并自动选中 */
      w = clean(wordAtPoint(e.clientX, e.clientY));
      if (!validWord(w)) { hide(); return; }
      sel = window.getSelection ? window.getSelection() : null;
    }
    var ex = contextOf(sel, w);
    cur = { w: w, ex: ex };
    e.preventDefault();
    var m = ensureMenu();
    m.querySelector('#ctx-word-t').textContent = w;
    m.classList.add('show');
    var x = e.clientX, y = e.clientY;
    var mw = 240, mh = 110;
    if (x + mw > window.innerWidth - 8) x = window.innerWidth - mw - 8;
    if (y + mh > window.innerHeight - 8) y = window.innerHeight - mh - 8;
    m.style.left = Math.max(8, x) + 'px';
    m.style.top = Math.max(8, y) + 'px';
  }, true);

  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('#ctx-menu')) return;
    hide();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', function () { hide(); }, true);
  window.addEventListener('resize', function () { hide(); });

  window.HYWordPick = { add: addWord, hide: hide, clean: clean };
})();
