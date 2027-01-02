/* 实时转写显示 + 说完立即提交展示（用假 STT 模拟识别事件） */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { EDGE, TEMP, BASE } = require('./_env');
const PORT = 9366;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url) { return new Promise((res, rej) => { http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej); }); }
(async () => {
  fs.mkdirSync(TEMP, { recursive: true });
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=' + path.join(TEMP, 'profile_rt_' + Date.now()), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 50; i++) { try { const l = await getJSON('http://127.0.0.1:' + PORT + '/json/list'); const p = l.find(t => t.type === 'page'); if (p) { wsUrl = p.webSocketDebuggerUrl; break; } } catch (e) { } await sleep(300); }
  if (!wsUrl) { console.error('no devtools'); proc.kill(); process.exit(1); }
  const ws = new WebSocket(wsUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; } if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + ((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE: ' + m.params.args.map(a => a.value || a.description).join(' ')); };
  const send = (method, params = {}) => new Promise(res => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result && r.result.result ? r.result.result.value : undefined; };
  const ok = (c, m) => { console.log((c ? '  ok: ' : '  !! FAIL: ') + m); if (!c) process.exitCode = 1; };

  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: BASE }); await sleep(4000);
  // 进入练习并开始
  await ev(`location.hash='#/meeting/order-intake'`); await sleep(900);
  await ev(`document.querySelector('[data-act="start"]').click()`); await sleep(1200);

  // 用假 STT 替换，便于手动触发 onStart/onInterim/onEnd
  await ev(`window.__h = null; HYSpeech.stopSpeak(); HYSpeech.speak = function(){ return Promise.resolve(true); };
    HYSpeech.createSTT = function(h){ window.__h = h; return { start: function(){ h.onStart && h.onStart(); }, stop: function(){ h.onEnd && h.onEnd(''); }, abort: function(){} }; };`);

  // 1) 点击麦克风 → 进入录音状态，实时转写区可见并显示占位提示
  await ev(`document.querySelector('[data-act="mic"]').click()`); await sleep(300);
  let s = JSON.parse(await ev(`JSON.stringify((function(){
    var lt = document.querySelector('#live-text'), btn = document.querySelector('.mic-btn');
    return { listening: !!(btn && btn.classList.contains('listening')), live: !!lt, display: lt ? getComputedStyle(lt).display : '', hint: lt ? lt.innerText.trim() : '' };
  })())`));
  ok(s.listening, '点击麦克风进入录音状态（live 区显示）');
  ok(s.live && s.display === 'block', '实时转写区在录音时可见');
  ok(/正在听/.test(s.hint), '未识别到内容时显示提示：' + s.hint.slice(0, 24));

  // 2) 识别到一半的话立刻显示（不用等结束）
  await ev(`window.__h.onInterim('we need two hundred cartons')`); await sleep(60);
  s = JSON.parse(await ev(`JSON.stringify((function(){ var lt=document.querySelector('#live-text'); return { txt: lt.innerText.trim(), display: getComputedStyle(lt).display, fs: getComputedStyle(lt).fontSize }; })())`));
  ok(s.txt === 'we need two hundred cartons', '说话中途实时显示识别内容：' + s.txt);
  ok(s.display === 'block', '实时内容可见');
  ok(parseFloat(s.fs) >= 15, '实时文字字号够大（' + s.fs + '）');

  await ev(`window.__h.onInterim('we need two hundred cartons by friday')`); await sleep(60);
  s = await ev(`document.querySelector('#live-text').innerText.trim()`);
  ok(s === 'we need two hundred cartons by friday', '识别内容更新会立即刷新：' + s);

  // 3) 一结束就把我说的内容展示成对话气泡（立刻出现，不等后续）
  await ev(`window.__h.onEnd('we need two hundred cartons by friday')`); await sleep(200);
  const mine = JSON.parse(await ev(`JSON.stringify((function(){
    var msgs = [...document.querySelectorAll('#pr-stream .msg')];
    var you = msgs.filter(function(m){ return m.querySelector('.you-meta'); });
    var last = you[you.length - 1];
    return { count: you.length, text: last ? (last.querySelector('.bubble') ? last.querySelector('.bubble').innerText : '') : '', listening: !!document.querySelector('.mic-btn.listening') };
  })())`));
  ok(mine.count >= 1 && /two hundred cartons by friday/.test(mine.text), '结束后立刻把回答展示成气泡：' + mine.text.slice(0, 60));
  ok(!mine.listening, '提交后回到非录音状态');

  ok(errors.length === 0, '全程 0 JS 报错（' + errors.length + '）' + (errors.length ? ' :: ' + errors.slice(0, 2).join(' || ') : ''));
  console.log(process.exitCode ? 'REALTIME TEST FAILED' : 'REALTIME TEST PASSED');
  ws.close(); proc.kill();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
