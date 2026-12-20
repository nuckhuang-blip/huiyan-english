/* CDP 端到端测试：驱动 Edge 无头浏览器走完主要交互流程 */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9333;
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
    '--user-data-dir=' + TEMP + '/profile', '--window-size=1440,960', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 40; i++) {
    try { const list = await getJSON('http://127.0.0.1:' + PORT + '/json/list'); const page = list.find(t => t.type === 'page'); if (page) { wsUrl = page.webSocketDebuggerUrl; break; } } catch (e) { }
    await sleep(300);
  }
  if (!wsUrl) { console.error('no devtools'); proc.kill(); process.exit(1); }

  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const errors = []; const logs = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push('EXC: ' + (d.exception && d.exception.description || d.text) + ' :' + d.lineNumber); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE: ' + m.params.args.map(a => a.value || a.description).join(' '));
  };
  const send = (method, params = {}) => new Promise((res) => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) throw new Error('eval fail: ' + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || r.result.exceptionDetails.text) + ' || ' + expr.slice(0, 90));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64')); };
  const nav = async (hash, wait = 900) => { await ev(`location.hash=${JSON.stringify(hash)}`); await sleep(wait); };
  const click = async (sel, wait = 350) => { const ok = await ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.click(); return true;})()`); if (!ok) console.log('  !! click miss:', sel); await sleep(wait); return ok; };
  const log = (...a) => console.log(...a);
  const ensureKb = async () => {
    await ev(`(()=>{ if(!document.querySelector('#kb-input')) document.querySelector('[data-act="kb"]').click(); return !!document.querySelector('#kb-input'); })()`);
    await sleep(220);
  };
  const sendText = async (txt) => {
    await ensureKb();
    await ev(`(()=>{const t=document.querySelector('#kb-input'); t.value=${JSON.stringify(txt)}; t.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`);
    await sleep(80);
    await ev(`document.querySelector('[data-act="send"]').click(); 1`);
    await sleep(550);
  };

  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE + '#/home' });
  await sleep(1600);
  await ev(`window.confirm = () => true; 1`);

  /* ---------- 1. 会议练习完整流程 ---------- */
  log('== practice flow ==');
  await nav('#/meeting/standup', 900);
  await ev(`window.confirm = () => true; 1`);
  await shot('t01_intro');
  await click('[data-act="start"]', 700);
  log('after start: ai msgs =', await ev(`document.querySelectorAll('.msg.ai').length`), '| dock cue?', await ev(`!!document.querySelector('.cue-txt')`));
  await shot('t02_ai_first');
  await sendText('Good morning, everyone. Last week our volume reached 420 TEU.');
  log('partial -> score:', await ev(`document.querySelector('.fb-score b') && document.querySelector('.fb-score b').textContent`), '| verdict:', await ev(`document.querySelector('.fb-verdict') && document.querySelector('.fb-verdict').textContent`), '| postdock:', await ev(`document.querySelector('.dp-msg') && document.querySelector('.dp-msg').textContent`));
  await shot('t03_feedback_partial');
  await click('[data-act="retry"]', 400);
  log('after retry: you msgs =', await ev(`document.querySelectorAll('.msg.you').length`), '| cue back?', await ev(`!!document.querySelector('.cue-txt')`));
  await sendText(await ev(`HY_SCENARIOS[0].turns[1].sample`));
  log('full -> score:', await ev(`document.querySelector('.fb-score b').textContent`), '| stars on:', await ev(`document.querySelectorAll('.fb .st.on').length`), '| postdock:', await ev(`document.querySelector('.dp-msg').textContent`));
  await shot('t04_feedback_full');
  await click('[data-act="next"]', 700);
  log('after next: ai msgs =', await ev(`document.querySelectorAll('.msg.ai').length`), '| cue:', (await ev(`document.querySelector('.cue-txt').textContent`)).slice(0, 30), '| count:', await ev(`document.querySelector('#pr-count').textContent`));
  await click('.hint-box summary', 350);
  await shot('t05_turn2_hint');
  await click('[data-act="skip"]', 450);
  log('skip -> fb skipped?', await ev(`!!document.querySelector('.fb.skipped')`), '| dock:', await ev(`document.querySelector('.dp-msg').textContent`));
  await shot('t06_skipped');
  await click('[data-act="next"]', 600);
  await sendText(await ev(`HY_SCENARIOS[0].turns[5].sample`));
  log('turn3 full -> score:', await ev(`[...document.querySelectorAll('.msg.you .fb-score b')].pop().textContent`));
  await click('[data-act="next"]', 600);
  await sendText('Yes, I will send email to Hong Kong office tomorrow, thank you.');
  log('turn4 weak -> score:', await ev(`[...document.querySelectorAll('.msg.you .fb-score b')].pop().textContent`), '| missed must:', await ev(`[...document.querySelectorAll('.msg.you')].pop().querySelectorAll('.kchip.must.miss').length`));
  await shot('t07_feedback_weak');
  await click('[data-act="next"]', 800);
  log('finished: report?', await ev(`!!document.querySelector('.report')`), '| total:', await ev(`document.querySelector('.rp-ring .ring-txt b').textContent`), '| sessions stored:', await ev(`JSON.parse(localStorage.getItem('huiyan_v1')).sessions.length`), '| turns stored:', await ev(`JSON.parse(localStorage.getItem('huiyan_v1')).sessions[0].turns.length`), '| vocab touched:', await ev(`Object.keys(JSON.parse(localStorage.getItem('huiyan_v1')).vocab).length`));
  await shot('t08_report_top');
  await ev(`document.querySelector('.pr-chat').scrollTop = 99999; 1`); await sleep(300);
  await shot('t09_report_bottom');
  log('dock end buttons:', await ev(`[...document.querySelectorAll('#pr-dock [data-act]')].map(b=>b.getAttribute('data-act')).join(',')`));

  /* ---------- 2. 历史记录 ---------- */
  log('== history ==');
  await nav('#/history', 700);
  log('hist items:', await ev(`document.querySelectorAll('.hist-item').length`));
  await click('.hist-head', 400);
  await shot('t10_history_detail');

  /* ---------- 3. 词汇训练 ---------- */
  log('== drill ==');
  await nav('#/drill', 700);
  await click('[data-mode="listen"]', 200);
  await click('[data-act="go"]', 800);
  log('listen opts:', await ev(`document.querySelectorAll('.q-opt').length`), '| progress:', await ev(`document.querySelector('.q-prog span').textContent`));
  await shot('t11_listen');
  await click('.q-opt[data-pick="0"]', 450);
  log('after pick: ok marked?', await ev(`!!document.querySelector('.q-opt.ok')`), '| reveal:', await ev(`document.querySelector('#q-reveal').textContent.slice(0,40)`));
  await shot('t12_listen_answered');
  await sleep(1550);
  log('auto next -> progress:', await ev(`document.querySelector('.q-prog span').textContent`));
  await click('[data-act="quit"]', 600);
  log('after quit -> setup visible?', await ev(`!!document.querySelector('.drill-setup')`));
  await click('[data-mode="flash"]', 200);
  await click('[data-act="go"]', 700);
  await shot('t13_flash_front');
  await click('[data-act="flip"]', 850);
  await shot('t14_flash_back');
  for (let i = 0; i < 10; i++) {
    await click(`[data-act="ans"][data-v="${i < 7 ? 1 : 0}"]`, 260);
    if (i < 9) await click('[data-act="flip"]', 420);
  }
  await sleep(500);
  log('flash result?', await ev(`!!document.querySelector('.q-result')`), '| ring:', await ev(`document.querySelector('.qr-ring .ring-txt b').textContent`), '| wrong rows:', await ev(`document.querySelectorAll('.qr-w').length`));
  await shot('t15_flash_result');
  await click('[data-act="setup"]', 400);
  await click('[data-mode="cloze"]', 200);
  await click('[data-scope="biz"]', 200);
  await click('[data-act="go"]', 800);
  log('cloze sent:', (await ev(`document.querySelector('.q-sent').textContent`)).slice(0, 80), '| opts:', await ev(`[...document.querySelectorAll('.q-opt')].map(b=>b.textContent.trim()).join(' | ')`));
  await shot('t16_cloze');
  await click('.q-opt[data-pick="1"]', 500);
  await shot('t17_cloze_answered');
  await sleep(1500);
  await click('[data-act="quit"]', 600);

  /* ---------- 4. 词库 ---------- */
  log('== vocab ==');
  await nav('#/vocab', 700);
  log('rows initial:', await ev(`document.querySelectorAll('.v-row').length`), '| count:', await ev(`document.querySelector('#v-count').textContent`));
  await ev(`(()=>{const i=document.querySelector('#v-q'); i.value='deliver'; i.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`); await sleep(420);
  log('search deliver -> rows:', await ev(`document.querySelectorAll('.v-row').length`), '| count:', await ev(`document.querySelector('#v-count').textContent`));
  await shot('t18_vocab_search');
  await click('.v-row [data-master]', 350);
  log('mastered:', await ev(`HYStore.masteredCount()`), '| stats:', (await ev(`document.querySelector('#v-stats').textContent`)).replace(/\s+/g, ' '));
  await ev(`(()=>{const s=document.querySelector('#v-st'); s.value='2'; s.dispatchEvent(new Event('change',{bubbles:true})); return 1;})()`); await sleep(300);
  log('status=mastered rows:', await ev(`document.querySelectorAll('.v-row').length`));

  /* ---------- 5. 计划设置当前周 / 首页刷新 ---------- */
  log('== plan ==');
  await nav('#/plan', 700);
  await click('[data-setweek="3"]', 700);
  log('curWeek:', await ev(`HYStore.settings.curWeek`), '| cur card badge:', await ev(`document.querySelector('.wk-card.cur .wk-badge').textContent`));
  await nav('#/home', 700);
  log('home week title:', await ev(`document.querySelector('.wc-title').textContent`), '| stats:', (await ev(`document.querySelector('.stats').textContent`)).replace(/\s+/g, ' ').slice(0, 110));
  await shot('t19_home_after');

  /* ---------- 6. 移动端 ---------- */
  log('== mobile ==');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await nav('#/home', 700); await shot('m1_home');
  await nav('#/meetings', 700); await shot('m2_meetings');
  await nav('#/meeting/client-call', 700); await shot('m3_intro');
  await click('[data-act="start"]', 800); await shot('m4_practice');
  await sendText('Thanks for calling, David. I checked the tracking and the containers are delayed. The carrier skipped the port, and I am confirming the new ETA.');
  await shot('m5_feedback');
  await ev(`document.querySelector('.pr-chat').scrollTop = 99999; 1`); await sleep(250);
  await shot('m6_feedback_scrolled');
  await nav('#/vocab', 700); await shot('m7_vocab');
  await nav('#/drill', 700);
  await click('[data-mode="flash"]', 200); await click('[data-act="go"]', 700); await shot('m8_flash');
  await nav('#/plan', 700); await shot('m9_plan');

  log('\n== JS ERRORS (' + errors.length + ') ==');
  errors.slice(0, 14).forEach(e => log('  ' + e));

  ws.close(); proc.kill();
  process.exit(0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(1); });
