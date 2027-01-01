/* 线上验证：登录拦截页、云服务 SDK、GitHub Pages 独立入口、无 JS 报错 */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const ENV = require('./_env');
const EDGE = ENV.EDGE, TEMP = ENV.TEMP, SHOTS = ENV.SHOTS;
const URL0 = ENV.LIVE;
const PAGES = 'https://nuckhuang-blip.github.io/huiyan-english/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url) { return new Promise((resolve, reject) => { http.get(url, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } }); }).on('error', reject); }); }
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const PORT = 9353;
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=' + path.join(TEMP, 'profile_live_' + Date.now()), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 50; i++) { try { const list = await getJSON('http://127.0.0.1:' + PORT + '/json/list'); const p = list.find(t => t.type === 'page'); if (p) { wsUrl = p.webSocketDebuggerUrl; break; } } catch (e) { } await sleep(300); }
  if (!wsUrl) { console.error('no devtools'); proc.kill(); process.exit(1); }
  const ws = new WebSocket(wsUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; } if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE: ' + m.params.args.map(a => a.value || a.description).join(' ')); };
  const send = (method, params = {}) => new Promise(res => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error('eval fail: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 200)); return r.result && r.result.result ? r.result.result.value : undefined; };
  const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64')); };
  const assert = (c, m) => { console.log((c ? '  ok: ' : '  !! FAIL: ') + m); if (!c) process.exitCode = 1; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: URL0 }); await sleep(5000);
  const info = JSON.parse(await ev(`JSON.stringify({
    title: document.title, sdk: typeof window.WorkBuddyCloud, cloud: typeof window.HYCloud,
    ready: window.HYCloud && HYCloud.ready, signedIn: window.HYCloud && HYCloud.signedIn, sdkErr: window.HYCloud && HYCloud.sdkError,
    gate: window.HYCloud && HYCloud.gate(), lock: document.body.classList.contains('auth-lock'),
    card: !!document.querySelector('.auth-card'), loginTitle: (document.querySelector('.auth-title')||{}).textContent || '',
    tabs: Array.from(document.querySelectorAll('.auth-tabs button')).map(b => b.textContent.trim()).join('|'),
    side: getComputedStyle(document.getElementById('sidebar')).display, home: !!document.querySelector('.home'),
    text: (document.body.innerText || '').replace(/\\s+/g, ' ').slice(0, 160)
  })`));
  console.log('  info:', JSON.stringify(info));
  assert(info.title.indexOf('会言') >= 0 && info.sdk === 'object' && info.cloud === 'object', '线上页面加载官方 SDK 与 cloud.js');
  assert(info.ready === true && !info.sdkErr, 'HYCloud 初始化完成且无 SDK 错误');
  assert(info.gate === true && info.signedIn === false, '线上域名开启登录拦截（未登录）');
  assert(info.lock && info.card && info.loginTitle.indexOf('登录你的学习账号') >= 0, '未登录时只显示登录页');
  assert(info.tabs === '登录|注册账号|忘记密码', '登录页含 登录 / 注册账号 / 忘记密码 三个入口');
  assert(info.side === 'none' && !info.home, '登录前侧栏隐藏且不渲染应用内容');
  await shot('live_auth_gate');
  let pagesOk = false;
  try {
    const pgh = await new Promise((res, rej) => { require('https').get(PAGES, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res({ ok: r.statusCode === 200, text: d })); }).on('error', rej); });
    pagesOk = pgh.ok && pgh.text.indexOf('huiyan-english.app.workbuddy.host') >= 0 && /location\.replace/.test(pgh.text);
    if (!pagesOk) console.log('  pages got:', pgh.ok, pgh.text.slice(0, 60));
  } catch (e) { console.log('  pages check err:', e.message); }
  assert(pagesOk, 'GitHub Pages 独立入口可访问并跳转到线上登录版：' + PAGES);
  assert(errors.length === 0, '线上 0 JS 报错（' + errors.length + '）' + (errors.length ? ' :: ' + errors.slice(0, 2).join(' || ') : ''));
  console.log(process.exitCode ? 'LIVE CHECK FAILED' : 'LIVE CHECK PASSED');
  ws.close(); proc.kill();
})().catch(e => { console.error('TEST ERROR:', e.message); process.exit(1); });
