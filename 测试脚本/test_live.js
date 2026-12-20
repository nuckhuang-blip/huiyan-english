/* 线上验证：新版资源加载、账号页云同步状态、无 JS 报错 */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9338;
const TEMP = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_cdp';
const SHOTS = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_shots';
const URL0 = 'https://huiyan-english.app.workbuddy.host/?sharecode=L3EZOYFOT6';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function getJSON(url) { return new Promise((resolve, reject) => { http.get(url, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } }); }).on('error', reject); }); }
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=' + TEMP + '/profile_live', '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 50; i++) { try { const list = await getJSON('http://127.0.0.1:' + PORT + '/json/list'); const p = list.find(t => t.type === 'page'); if (p) { wsUrl = p.webSocketDebuggerUrl; break; } } catch (e) { } await sleep(300); }
  if (!wsUrl) { console.error('no devtools'); proc.kill(); process.exit(1); }
  const ws = new WebSocket(wsUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; } if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push('EXC: ' + (d.exception && d.exception.description || d.text)); } if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE: ' + m.params.args.map(a => a.value || a.description).join(' ')); };
  const send = (method, params = {}) => new Promise((res) => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error('eval fail: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result && r.result.result ? r.result.result.value : undefined; };
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64')); };
  const assert = (c, m) => { if (!c) { console.log('  !! FAIL:', m); throw new Error(m); } console.log('  ok:', m); };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__errs=[]; window.addEventListener('error', function(e){ window.__errs.push({m:e.message, hash:location.hash, href:location.href.slice(0,120), stack:(e.error&&e.error.stack||'').slice(0,400), t:Date.now()}); });" });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: URL0 + '#/account' });
  await sleep(4500);
  let info = await ev(`({
    sdk: typeof window.WorkBuddyCloud, cloud: typeof window.HYCloud,
    ready: window.HYCloud && HYCloud.ready, signedIn: window.HYCloud && HYCloud.signedIn,
    status: window.HYCloud && HYCloud.status, sdkErr: window.HYCloud && HYCloud.sdkError,
    endpoint: window.HYCloud && HYCloud.config.endpoint,
    loginBtn: !!document.querySelector('[data-act="login"]'), btnTxt: ((document.querySelector('[data-act="login"]')||{}).textContent||'').trim(), btns: Array.from(document.querySelectorAll('#view button')).map(function(b){return b.getAttribute('data-act')+'|'+b.className;}),
    navCloud: !!document.querySelector('.nav-item[href="#/account"]'),
    body: (document.querySelector('#view') ? document.querySelector('#view').innerText : '').replace(/\\s+/g, ' ').slice(0, 160)
  })`);
  console.log(JSON.stringify(info));
  assert(info.sdk === 'object' && info.cloud === 'object', '线上已加载官方 SDK 与 cloud.js');
  assert(info.ready === true, 'HYCloud 初始化完成 ready=true');
  assert(!info.sdkErr, 'SDK 初始化无错误');
  assert(info.loginBtn && info.btnTxt.indexOf('使用 WorkBuddy 登录') >= 0, '账号页显示「使用 WorkBuddy 登录」按钮：' + info.btnTxt);
  assert(info.navCloud, '侧栏有「云同步」入口');
  assert(info.endpoint === 'https://huiyan-english.app.workbuddy.host', 'endpoint 指向线上域名：' + info.endpoint);
  await shot('live_v5_account');
  await ev(`location.hash = '#/home'`); await sleep(900);
  const home = await ev(`({title: document.title, nav: !!document.querySelector('.nav-item[href="#/account"]'), week: (document.querySelector('.wc-title')||{}).textContent || ''})`);
  assert(home.title.indexOf('会言') >= 0 && home.nav, '首页正常渲染且有云同步入口');
  await shot('live_v5_home');
  console.log('  win errs:', JSON.stringify(await ev('window.__errs')));
  console.log('  hash now:', await ev('location.hash'), '| body class:', await ev('document.body.className'), '| view html head:', (await ev("document.getElementById('view').innerHTML.slice(0,80)")));
  console.log('== JS ERRORS (' + errors.length + ') ==');
  errors.slice(0, 6).forEach(e => console.log('  ' + e.slice(0, 220)));
  ws.close(); proc.kill();
  if (errors.length) process.exit(2);
})().catch(e => { console.error('TEST ERROR:', e.message); process.exit(1); });
