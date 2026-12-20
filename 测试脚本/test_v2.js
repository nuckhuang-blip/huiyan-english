/* CDP 端到端测试（v2）：空格键开关录音 + 双示范答案 */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9334;
const TEMP = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_cdp';
const SHOTS = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_shots';
const BASE = 'file:///C:/Users/sz-nb15/Desktop/口语两千词/口语陪练网站/index.html';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function getJSON(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } }); }).on('error', reject);
  });
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
    '--remote-debugging-port=' + PORT, '--remote-allow-origins=*',
    '--user-data-dir=' + TEMP + '/profile_v2', '--window-size=1440,980', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 40; i++) {
    try { const list = await getJSON('http://127.0.0.1:' + PORT + '/json/list'); const page = list.find(t => t.type === 'page'); if (page) { wsUrl = page.webSocketDebuggerUrl; break; } } catch (e) { }
    await sleep(300);
  }
  if (!wsUrl) { console.error('no devtools'); proc.kill(); process.exit(1); }

  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push('EXC: ' + (d.exception && d.exception.description || d.text)); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE: ' + m.params.args.map(a => a.value || a.description).join(' '));
  };
  const send = (method, params = {}) => new Promise((res) => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) throw new Error('eval fail: ' + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || r.result.exceptionDetails.text) + ' || ' + expr.slice(0, 100));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64')); };
  const click = async (sel, wait = 350) => { const ok = await ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.click(); return true;})()`); if (!ok) console.log('  !! click miss:', sel); await sleep(wait); return ok; };
  const pressSpace = async () => { await ev(`(()=>{var t=document.querySelector('#kb-input')||document.body; t.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true,cancelable:true})); return 1;})()`); await sleep(250); };
  const assert = (cond, msg) => { if (!cond) { console.log('  !! FAIL:', msg); throw new Error('assert fail: ' + msg); } console.log('  ok:', msg); };

  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 980, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE + '#/meeting/standup' });
  await sleep(1300);
  await ev(`localStorage.removeItem('huiyan_v1')`);
  await send('Page.navigate', { url: BASE + '#/meeting/standup' });
  await sleep(1200);

  // 用可控的假识别器替换 createSTT
  await ev(`(()=>{
    window.__sttLog = []; window.__stt = null;
    HYSpeech.createSTT = function (handlers) {
      window.__stt = { handlers: handlers, started: false, stopped: false };
      return {
        start: function () { window.__stt.started = true; window.__sttLog.push('start'); if (handlers.onStart) handlers.onStart(); return true; },
        stop: function () { window.__stt.stopped = true; window.__sttLog.push('stop'); },
        abort: function () { window.__sttLog.push('abort'); },
        isActive: function () { return window.__stt.started && !window.__stt.stopped; }
      };
    };
    return 1;
  })()`);

  console.log('== 开场页 ==');
  assert(await ev(`!!document.querySelector('[data-act="start"]')`), 'intro 显示');
  await click('[data-act="start"]', 900);
  await sleep(500);
  assert(await ev(`!!document.querySelector('#input-row .mic-btn')`), '进入练习，麦克风按钮存在');
  assert(await ev(`document.querySelector('.mic-sub').textContent.indexOf('空格键') >= 0`), '麦克风区提示包含「空格键」');

  console.log('== 空格键开关录音 ==');
  await pressSpace();
  let st = await ev(`({log: window.__sttLog.slice(), listening: !!document.querySelector('.mic-btn.listening'), state: (document.querySelector('.mic-state')||{}).textContent || ''})`);
  assert(st.log.join(',') === 'start' && st.listening, '第一次按空格 → 开始录音（listening）  log=' + st.log.join(','));
  assert(st.state.indexOf('空格键') >= 0, '录音中提示提到空格键结束：' + st.state);
  await shot('v2_space_listening');

  // 模拟说了一句（interim）
  await ev(`window.__stt.handlers.onInterim('Good morning everyone we had a delay in one shipment')`);
  await pressSpace();
  st = await ev(`({log: window.__sttLog.slice()})`);
  assert(st.log.join(',') === 'start,stop', '第二次按空格 → 停止录音（不自动提交，等待识别收尾）  log=' + st.log.join(','));

  // 识别器收尾回调 → 提交并出反馈
  await ev(`window.__stt.handlers.onEnd('Good morning everyone we had a delay in one shipment')`);
  await sleep(500);
  let fb = await ev(`(()=>{var m=document.querySelectorAll('.msg.you'); var last=m[m.length-1]; return {samples: last.querySelectorAll('.fb-sample').length, alt: !!last.querySelector('.fb-sample.alt'), altText: (last.querySelector('.fb-sample.alt p')||{}).textContent || '', first: (last.querySelector('.fb-sample p')||{}).textContent || '', score: (last.querySelector('.fb-score b')||{}).textContent||'', toasts: document.body.innerText.indexOf('示范答案 ②')>=0};})()`);
  assert(fb.samples === 2 && fb.alt, '反馈卡有两条示范答案（① + ②）');
  const real = await ev(`HY_SCENARIOS[0].turns[1].sample2`);
  assert(fb.altText === real, '示范 ② 内容与剧本 sample2 一致');
  assert(fb.altText !== fb.first, '示范 ① 与 ② 是不同说法');
  console.log('   score=' + fb.score + ' | ①: ' + fb.first.slice(0, 58) + '… | ②: ' + fb.altText.slice(0, 58) + '…');
  await shot('v2_feedback_two_samples');

  // 反馈后（无输入区）按空格不应触发录音
  const logBefore = await ev(`window.__sttLog.length`);
  await pressSpace();
  const logAfter = await ev(`window.__sttLog.length`);
  assert(logAfter === logBefore, '反馈展示阶段按空格不触发录音（日志条数不变 ' + logBefore + '→' + logAfter + '）');

  // 键盘输入模式下按空格不触发录音
  await click('[data-act="next"]', 600);            // 到第 2 个 AI 话轮（Sarah 的问题）
  await sleep(400);
  // 现在应是第 2 个用户轮输入区；切换键盘输入
  await click('[data-act="kb"]', 350);
  const kbOk = await ev(`!!document.querySelector('#kb-input')`);
  assert(kbOk, '切到键盘输入后出现输入框');
  await ev(`(()=>{var t=document.querySelector('#kb-input'); t.focus(); t.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true,cancelable:true})); return 1;})()`);
  await sleep(250);
  const kbLog = await ev(`window.__sttLog.slice()`);
  assert(kbLog.length === logBefore, '键盘输入框内按空格不触发录音（日志仍为 ' + kbLog.join(',') + '）');

  // 切回语音，重新用空格开始，再用「看示范」流程走完剩余轮次
  await click('[data-act="kb"]', 300);
  await pressSpace();
  st = await ev(`window.__sttLog.slice()`);
  assert(st.length === kbLog.length + 1 && st[st.length - 1] === 'start', '切回语音后空格又能开始录音  log=' + st.join(','));
  await pressSpace();
  const afterStop = await ev(`window.__sttLog.slice()`);
  assert(afterStop[afterStop.length - 1] === 'stop', '再按空格停止  log=' + afterStop.join(','));
  await ev(`window.__stt.handlers.onEnd('')`);      // 按停但没说话 → 空结果
  await sleep(400);
  st = await ev(`({log: window.__sttLog.slice(), listening: !!document.querySelector('.mic-btn.listening')})`);
  assert(!st.listening, '空结果后回到待录音状态');
  // 空结果这条是否被当作回答提交？没有 .msg.you 新增
  let youCount = await ev(`document.querySelectorAll('.msg.you').length`);
  assert(youCount === 1, '空结果不提交为回答（仍是 1 条你的消息）');

  // 看示范：点击 skip → 反馈里应有两条示范
  await click('[data-act="skip"]', 600);
  fb = await ev(`(()=>{var m=document.querySelectorAll('.msg.you'); var last=m[m.length-1]; return {samples: last.querySelectorAll('.fb-sample').length, alt: !!last.querySelector('.fb-sample.alt')};})()`);
  assert(fb.samples === 2 && fb.alt, '看示范的反馈里同样有两条示范答案');

  // 走完剩下轮次（全部看示范）
  for (let i = 0; i < 8; i++) {
    const done = await ev(`!!document.querySelector('.report')`);
    if (done) break;
    const hasNext = await click('[data-act="next"]', 650);
    await sleep(350);
    if (await ev(`!!document.querySelector('.report')`)) break;
    if (await ev(`!!document.querySelector('[data-act="skip"]')`)) { await click('[data-act="skip"]', 500); }
    else if (!hasNext) break;
  }
  await sleep(700);
  const rep = await ev(`(()=>{var r=document.querySelector('.report'); if(!r) return null; return {rows: r.querySelectorAll('.rp-row').length, details: r.querySelectorAll('details.hd-sample').length, summaries: Array.from(r.querySelectorAll('details.hd-sample summary')).map(function(s){return s.textContent;})};})()`);
  assert(rep && rep.rows === 4, '会议报告出现，逐轮回顾 4 轮');
  assert(rep.details === 8, '报告里每轮两条示范（4×2=8 个折叠项），实际 ' + (rep && rep.details));
  assert(rep.summaries.filter(s => s.indexOf('②') >= 0).length === 4, '每轮都有「示范答案 ②」');
  await shot('v2_report');

  const stored = await ev(`(()=>{var s=JSON.parse(localStorage.getItem('huiyan_v1')).sessions; var t=s[s.length-1].turns; return {n:t.length, allSample2: t.every(function(x){return !!x.sample2;}), s1: t[0].sample.slice(0,30), s2: t[0].sample2.slice(0,30)};})()`);
  assert(stored.n === 4 && stored.allSample2, '练习记录里每轮都保存了 sample 和 sample2');
  console.log('   stored sample: ' + stored.s1 + '… / sample2: ' + stored.s2 + '…');

  // 历史记录详情
  await ev(`location.hash='#/history'`); await sleep(800);
  await click('.hist-item .hist-head', 500);
  const hd = await ev(`(()=>{var t=document.querySelector('.hd-turn'); if(!t) return null; return {details: t.querySelectorAll('details.hd-sample').length, sums: Array.from(t.querySelectorAll('details.hd-sample summary')).map(function(s){return s.textContent;})};})()`);
  assert(hd && hd.details === 2, '练习记录详情里也有两条示范答案：' + (hd ? hd.sums.join(' / ') : ''));
  await shot('v2_history_detail');

  console.log('\n== JS ERRORS (' + errors.length + ') ==');
  errors.slice(0, 8).forEach(e => console.log('  ', e));
  ws.close(); proc.kill();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('TEST ABORTED:', e.message); process.exit(1); });
