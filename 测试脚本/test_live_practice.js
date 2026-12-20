/* CDP 测试：说完话后列示「还没说出来的关键词」 */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9340;
const TEMP = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_cdp';
const SHOTS = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_shots';
const BASE = 'https://huiyan-english.app.workbuddy.host/?sharecode=L3EZOYFOT6';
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
    '--user-data-dir=' + TEMP + '/profile_live_practice', '--window-size=1440,1000', 'about:blank'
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
  const assert = (cond, msg) => { if (!cond) { console.log('  !! FAIL:', msg); throw new Error('assert fail: ' + msg); } console.log('  ok:', msg); };
  const ensureKb = async () => {
    await ev(`(()=>{ if(!document.querySelector('#kb-input')){ var b=document.querySelector('[data-act="kb"]'); if(b) b.click(); } return !!document.querySelector('#kb-input'); })()`);
    await sleep(220);
  };
  const sendText = async (txt, wait = 700) => {
    await ensureKb();
    await ev(`(()=>{const t=document.querySelector('#kb-input'); t.value=${JSON.stringify(txt)}; t.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`);
    await sleep(120);
    await ev(`document.querySelector('[data-act="send"]').click(); 1`);
    await sleep(wait);
  };

  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE + '#/meeting/standup' });
  await sleep(1200);
  await ev(`localStorage.removeItem('huiyan_v1')`);
  await send('Page.navigate', { url: BASE + '#/meeting/standup' });
  await sleep(1200);
  // 关闭自动朗读，避免无头环境干扰
  await ev(`(()=>{ HYStore.setSetting('autoSpeak', false); return 1; })()`);

  console.log('== 开场 ==');
  await click('[data-act="start"]', 900);

  console.log('== 情况一：必须词全中，加分表达漏 3 个 ==');
  await sendText('Good morning everyone. Last week our volume reached 420 TEU, and there is one issue.');
  let r = await ev(`(()=>{
    var fb=document.querySelector('.fb:not(.skipped)'); if(!fb) return null;
    var miss=fb.querySelector('.fb-miss');
    return {
      hasPanel: !!miss, isAll: !!(miss && miss.classList.contains('all')),
      title: (fb.querySelector('.fm-head b')||{}).textContent || '',
      count: (fb.querySelector('.fm-count')||{}).textContent || '',
      tags: Array.from(fb.querySelectorAll('.fm-tag')).map(function(x){return x.textContent;}),
      mustMiss: Array.from(fb.querySelectorAll('.fb-miss .kchip.must.miss')).map(function(x){return x.textContent;}),
      bonusMiss: Array.from(fb.querySelectorAll('.fb-miss .kchip.bonus.miss')).map(function(x){return x.textContent;}),
      tip: (fb.querySelector('.fm-tip')||{}).textContent || '',
      allLabel: (fb.querySelector('.fk-label')||{}).textContent || '',
      score: (fb.querySelector('.fb-score b')||{}).textContent || ''
    };
  })()`);
  assert(r && r.hasPanel && !r.isAll, '反馈卡出现「还没说出」面板');
  assert(r.title === '你还没说出来的关键词', '面板标题正确：' + r.title);
  assert(r.count === '3 个', '面板计数 3 个：' + r.count);
  assert(r.tags.join('|').indexOf('必须说到') >= 0 && r.tags.join('|').indexOf('缺 3 个') >= 0, '分组标签：' + r.tags.join(' / '));
  assert(r.mustMiss.length === 0, '必须词都命中时无 must.miss 词条');
  assert(r.bonusMiss.length === 3, '列出 3 个没说的加分表达：' + r.bonusMiss.join(' ; '));
  assert(r.tip.indexOf('重说一次') >= 0, '有重说提示：' + r.tip);
  assert(r.allLabel === '全部关键词', '保留全部关键词对照区');
  console.log('  score=' + r.score + ' | bonusMiss=' + r.bonusMiss.join(' ; '));
  await shot('v4_miss_bonus_only');

  console.log('== 情况二：重说一次，全部命中 ==');
  await click('[data-act="retry"]', 500);
  const sample1 = await ev(`HY_SCENARIOS[0].turns[1].sample`);
  await sendText(sample1);
  r = await ev(`(()=>{
    var fb=Array.from(document.querySelectorAll('.fb:not(.skipped)')).pop(); if(!fb) return null;
    var miss=fb.querySelector('.fb-miss');
    return {
      isAll: !!(miss && miss.classList.contains('all')),
      text: (miss||{}).textContent || '',
      mustMiss: fb.querySelectorAll('.fb-miss .kchip.must.miss').length,
      bonusMiss: fb.querySelectorAll('.fb-miss .kchip.bonus.miss').length,
      score: (fb.querySelector('.fb-score b')||{}).textContent || ''
    };
  })()`);
  assert(r && r.isAll && r.text.indexOf('关键词全部说出来了') >= 0, '全中时显示绿色「关键词全部说出来了」：' + r.text);
  assert(r.mustMiss === 0 && r.bonusMiss === 0, '全中时没有遗漏词条');
  console.log('  score=' + r.score);

  console.log('== 情况三：再重说一次，故意漏掉必须词 ==');
  await click('[data-act="retry"]', 500);
  await sendText('Good morning everyone.');
  r = await ev(`(()=>{
    var fb=Array.from(document.querySelectorAll('.fb:not(.skipped)')).pop(); if(!fb) return null;
    var miss=fb.querySelector('.fb-miss');
    return {
      isAll: !!(miss && miss.classList.contains('all')),
      title: (fb.querySelector('.fm-head b')||{}).textContent || '',
      count: (fb.querySelector('.fm-count')||{}).textContent || '',
      tags: Array.from(fb.querySelectorAll('.fm-tag')).map(function(x){return x.textContent;}),
      mustMiss: Array.from(fb.querySelectorAll('.fb-miss .kchip.must.miss')).map(function(x){return x.textContent;}),
      bonusMiss: Array.from(fb.querySelectorAll('.fb-miss .kchip.bonus.miss')).map(function(x){return x.textContent;}),
      tip: (fb.querySelector('.fm-tip')||{}).textContent || '',
      dock: (document.querySelector('.dp-msg')||{}).textContent || ''
    };
  })()`);
  assert(r && !r.isAll && r.title === '你还没说出来的关键词', '漏必须词 → 面板列出');
  assert(r.mustMiss.length === 2 && r.count === '5 个', '2 个必须词 + 3 个加分 = 5 个：' + r.count);
  assert(r.tags.join('|').indexOf('必须说到 · 缺 2 个') >= 0, '必须词分组显示缺 2 个：' + r.tags.join(' / '));
  assert(r.bonusMiss.length === 3, '加分表达也列出 3 个');
  assert(r.dock.indexOf('还差 2 个关键词') >= 0, '底部状态文字同步提示：' + r.dock);
  console.log('  mustMiss=' + r.mustMiss.join(' ; ') + ' | bonusMiss=' + r.bonusMiss.join(' ; '));
  await shot('v4_miss_must_and_bonus');

  console.log('== 汇报/记录页（线上跳过剩余轮次）==');
  // 跳过剩余轮次直到报告
  for (let i = 0; i < 10; i++) {
    const done = await ev(`!!document.querySelector('.report')`);
    if (done) break;
    await ensureKb();
    const hadSkip = await ev(`(()=>{var b=document.querySelector('[data-act="skip"]'); if(!b) return false; b.click(); return true;})()`);
    await sleep(450);
    if (hadSkip) {
      const nx = await ev(`(()=>{var b=document.querySelector('[data-act="next"]'); if(!b) return false; b.click(); return true;})()`);
      await sleep(500);
    } else {
      console.log('  no skip at iter', i, 'dock:', (await ev(`(document.querySelector('.pr-dock')||{}).textContent||''`)).slice(0,120), '| report:', await ev(`!!document.querySelector('.report')`), '| view:', await ev(`location.hash`), '| hasKb:', await ev(`!!document.querySelector('#kb-input')`));
      const nx2 = await ev(`(()=>{var b=document.querySelector('.pr-dock [data-act="next"]'); if(!b) return false; b.click(); return true;})()`);
      if (!nx2) break; await sleep(500);
    }
  }
  const rep = await ev(`(()=>{
    var rep=document.querySelector('.report'); if(!rep) return null;
    return {
      rows: rep.querySelectorAll('.rp-row').length,
      missLabels: Array.from(rep.querySelectorAll('.rp-miss')).map(function(x){return x.textContent.slice(0, 40);}),
      okLabels: Array.from(rep.querySelectorAll('.rp-ok')).map(function(x){return x.textContent;})
    };
  })()`);
  assert(rep && rep.rows === 4, '会议报告 4 行逐轮回顾');
  assert(rep.missLabels.some(x => x.indexOf('还没说出') >= 0) || rep.okLabels.length > 0, '报告逐轮使用「还没说出 / 必须关键词全部命中」文案：' + JSON.stringify(rep));
  await shot('v4_report_miss');

  console.log('== JS ERRORS (' + errors.length + ') ==');
  errors.slice(0, 6).forEach(e => console.log('  ' + e.slice(0, 220)));
  ws.close(); proc.kill();
  if (errors.length) process.exit(2);
})().catch(e => { console.error('TEST ERROR:', e.message); process.exit(1); });
