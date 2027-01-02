/* 划词收录 + 我的词库 + 播放/录音动画 冒烟测试（无头 Edge + CDP，本地 index.html） */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { EDGE, TEMP, BASE } = require('./_env');
const PORT = 9364;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url) { return new Promise((res, rej) => { http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej); }); }
(async () => {
  fs.mkdirSync(TEMP, { recursive: true });
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=' + path.join(TEMP, 'profile_wp_' + Date.now()), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 50; i++) { try { const l = await getJSON('http://127.0.0.1:' + PORT + '/json/list'); const p = l.find(t => t.type === 'page'); if (p) { wsUrl = p.webSocketDebuggerUrl; break; } } catch (e) { } await sleep(300); }
  if (!wsUrl) { console.error('no devtools'); proc.kill(); process.exit(1); }
  const ws = new WebSocket(wsUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; } if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + ((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE: ' + m.params.args.map(a => a.value || a.description).join(' ')); };
  const send = (method, params = {}) => new Promise(res => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result && r.result.result ? r.result.result.value : undefined; };
  const ok = (c, m) => { console.log((c ? '  ok: ' : '  !! FAIL: ') + m); if (!c) process.exitCode = 1; };
  const go = async h => { await ev(`location.hash='${h}'`); await sleep(700); };

  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: BASE }); await sleep(4000);

  // 页面内工具：找到页面文字里的一个词并选中 + 触发右键
  await ev(`window.__testPick = function(word){
    var root = document.querySelector('#view') || document.body;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var i = n.data.toLowerCase().indexOf(word.toLowerCase());
      if (i >= 0) {
        var r = document.createRange();
        r.setStart(n, i); r.setEnd(n, i + word.length);
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
        var evt = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 400, clientY: 400 });
        n.parentElement.dispatchEvent(evt);
        var m = document.querySelector('#ctx-menu');
        return JSON.stringify({ found: true, prevented: evt.defaultPrevented, menuShow: !!(m && m.classList.contains('show')), menuWord: (m && m.querySelector('#ctx-word-t')) ? m.querySelector('#ctx-word-t').textContent : '' });
      }
    }
    return JSON.stringify({ found: false });
  };`);

  // 清空我的词库
  await ev(`(function(){ HYStore.customWords().slice().forEach(function(x){ HYStore.removeCustom(x.w); }); })()`);
  await go('#/home');

  // 页面里找一个不在词库里的真实单词
  const pick = JSON.parse(await ev(`JSON.stringify((function(){
    var root = document.querySelector('#view');
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var m = n.data.match(/[A-Za-z][A-Za-z'-]{3,}/g) || [];
      for (var i = 0; i < m.length; i++) { if (!HYStore.findVocab(m[i]) && !HYStore.hasCustom(m[i])) return { word: m[i] }; }
    }
    return null;
  })())`));
  ok(!!pick, '页面上找到可用单词（' + (pick && pick.word) + '）');

  // 1. 收录一个不在词库里的词
  const r1 = JSON.parse(await ev(`__testPick(${JSON.stringify(pick.word)})`));
  ok(r1.found && r1.prevented, '右键选中单词拦截浏览器默认菜单');
  ok(r1.menuShow && r1.menuWord.toLowerCase() === pick.word.toLowerCase(), '弹出划词菜单并显示选中词：' + r1.menuWord);

  await ev(`document.querySelector('#ctx-add').click()`); await sleep(400);
  let toast = await ev(`document.querySelector('#toast').innerText`);
  ok(/已加入我的词库/.test(toast) && new RegExp(pick.word, 'i').test(toast), '点击「加入我的词库」提示成功：' + toast.replace(/\s+/g, ' '));
  let custom = JSON.parse(await ev(`JSON.stringify(HYStore.customWords())`));
  ok(custom.length === 1 && custom[0].w === pick.word.toLowerCase(), '我的词库新增 1 词：' + (custom[0] && custom[0].w));
  ok(!!custom[0].ex && custom[0].ex.length > 0, '自动记录选中词所在句子作为例句：' + (custom[0].ex || '').slice(0, 60));

  // 2. 右键一个词库里已有的词 → 提醒「词库已有该单词」
  await sleep(2400);
  const existWord = await ev(`(function(){
    var root = document.querySelector('#view');
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var m = n.data.match(/[A-Za-z][A-Za-z'-]{4,}/g) || [];
      for (var i = 0; i < m.length; i++) { if (HYStore.findVocab(m[i])) return m[i]; }
    }
    return '';
  })()`);
  ok(!!existWord, '页面上找到词库已有的词：' + existWord);
  if (existWord) {
    await ev(`__testPick(${JSON.stringify(existWord)})`);
    await ev(`document.querySelector('#ctx-add').click()`); await sleep(400);
    toast = await ev(`document.querySelector('#toast').innerText`);
    ok(/词库已有该单词/.test(toast), '已有词提示「词库已有该单词」：' + toast.replace(/\s+/g, ' '));
    custom = JSON.parse(await ev(`JSON.stringify(HYStore.customWords())`));
    ok(custom.length === 1, '已有词不会重复加入我的词库（仍为 1 词）');
  }

  // 3. 右键刚收录的词 → 提醒已在「我的词库」
  await sleep(2600);
  await ev(`__testPick(${JSON.stringify(pick.word)})`);
  await ev(`document.querySelector('#ctx-add').click()`); await sleep(400);
  toast = await ev(`document.querySelector('#toast').innerText`);
  ok(/词库已有该单词/.test(toast) && /我的词库/.test(toast), '重复收录提示已在「我的词库」：' + toast.replace(/\s+/g, ' '));
  custom = JSON.parse(await ev(`JSON.stringify(HYStore.customWords())`));
  ok(custom.length === 1, '我的词库不重复收录');

  // 4. 词库页「我的词库」筛选 + 移除
  await go('#/vocab');
  await ev(`document.querySelector('#v-cat button[data-cat="my"]').click()`); await sleep(500);
  let rows = await ev(`document.querySelectorAll('#v-list .v-row-my').length`);
  let txt = await ev(`document.querySelector('#v-list').innerText`);
  let myLabel = await ev(`document.querySelector('#v-cat button[data-cat="my"]').innerText`);
  ok(rows === 1 && new RegExp(pick.word, 'i').test(txt), '词库页「我的词库」显示收录的词');
  ok(/我的词库 1/.test(myLabel), '筛选按钮显示数量：' + myLabel);
  await ev(`document.querySelector('#v-list [data-rm]').click()`); await sleep(500);
  rows = await ev(`document.querySelectorAll('#v-list .v-row-my').length`);
  custom = JSON.parse(await ev(`JSON.stringify(HYStore.customWords())`));
  ok(rows === 0 && custom.length === 0, '点击移除后从我的词库删除');

  // 5. 录音动画：只保留简单呼吸（recBreath），不再有扩散环
  await go('#/drill');
  const recAnim = JSON.parse(await ev(`JSON.stringify((function(){
    var box = document.createElement('div'); box.className = 'mic-box';
    box.innerHTML = '<button class="mic-btn listening"></button><div class="mic-info"><div class="mic-state">正在听你说</div></div>';
    document.body.appendChild(box);
    var b = box.querySelector('.mic-btn'), st = box.querySelector('.mic-state');
    var cs = getComputedStyle(b), before = getComputedStyle(b, '::before'), dot = getComputedStyle(st, '::before');
    var res = { anim: cs.animationName, bg: cs.backgroundColor, beforeContent: before.content, dotAnim: dot.animationName, dotContent: dot.content };
    box.remove();
    return res;
  })())`));
  ok(recAnim.anim === 'none' && recAnim.bg === 'rgb(196, 69, 60)', '录音按钮改为静态红底（无缩放/扩散动画）：anim=' + recAnim.anim);
  ok(recAnim.beforeContent === 'none', '录音不再有扩散圆环（::before content=' + recAnim.beforeContent + '）');
  ok(recAnim.dotAnim === 'recDot', '仅保留小圆点闪烁 recDot（实际 ' + recAnim.dotAnim + '）');

  // 6. 播放按钮动画：点击加 say-playing，切换/停止后移除
  await go('#/vocab');
  const sayRes = JSON.parse(await ev(`JSON.stringify((function(){
    var btns = document.querySelectorAll('#v-list [data-say]');
    if (!btns.length) return { no: true };
    var b1 = btns[0], b2 = btns[1];
    b1.click();
    var a1 = b1.classList.contains('say-playing');
    b2.click();
    var a2 = b2.classList.contains('say-playing');
    var a1after = b1.classList.contains('say-playing');
    HYSpeech.stopSpeak();
    var a2after = b2.classList.contains('say-playing');
    return { tts: HYSpeech.tts, a1: a1, a1after: a1after, a2: a2, a2after: a2after };
  })())`));
  ok(!sayRes.no, '词库页有朗读按钮');
  if (sayRes.tts) {
    ok(sayRes.a1 && sayRes.a2 && !sayRes.a1after, '点击朗读按钮出现播放动画，切换按钮时旧按钮动画停止');
    ok(!sayRes.a2after, '停止朗读后播放动画消失');
  } else {
    console.log('  (headless has no TTS; animation covered by unit test)');
  }

  ok(errors.length === 0, '全程 0 JS 报错（' + errors.length + '）' + (errors.length ? ' :: ' + errors.slice(0, 2).join(' || ') : ''));
  console.log(process.exitCode ? 'WORDPICK TEST FAILED' : 'WORDPICK TEST PASSED');
  ws.close(); proc.kill();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
