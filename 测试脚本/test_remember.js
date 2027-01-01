/* 记住上次登录的账号密码：登录保存 → 退出后回填 → 取消勾选清除 */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { EDGE, TEMP, LIVE } = require('./_env');
const ACCT = require('../生成源文件/_test_account.json');
const PORT = 9363;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url) { return new Promise((res, rej) => { http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej); }); }
(async () => {
  fs.mkdirSync(TEMP, { recursive: true });
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=' + path.join(TEMP, 'profile_rem_' + Date.now()), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 50; i++) { try { const l = await getJSON('http://127.0.0.1:' + PORT + '/json/list'); const p = l.find(t => t.type === 'page'); if (p) { wsUrl = p.webSocketDebuggerUrl; break; } } catch (e) { } await sleep(300); }
  const ws = new WebSocket(wsUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; } if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text)); };
  const send = (method, params = {}) => new Promise(res => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 200)); return r.result && r.result.result ? r.result.result.value : undefined; };
  const ok = (c, m) => { console.log((c ? '  ok: ' : '  !! FAIL: ') + m); if (!c) process.exitCode = 1; };
  const waitFor = async (expr, ms, label) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(expr)) return true; } catch (e) { } await sleep(250); } console.log('  timeout:', label || expr); return false; };
  const setVal = async (sel, v) => ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(!e)return false; e.value=${JSON.stringify(v)}; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); return true;})()`);
  const click = async sel => ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(!e)return false; e.click(); return true;})()`);
  const clearStore = async () => ev(`localStorage.removeItem('huiyan_remember_v1')`);

  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: LIVE }); await sleep(4500);
  await waitFor(`!!(window.HYCloud && HYCloud.ready && document.querySelector('.auth-card'))`, 20000, 'auth card');
  await clearStore();
  await ev(`location.reload()`); await sleep(4500);
  await waitFor(`!!(window.HYCloud && HYCloud.ready && document.querySelector('.auth-card'))`, 20000, 'auth card after clear');

  // 1. 初次进入：无保存记录，checkbox 默认勾选，输入框为空
  let st = JSON.parse(await ev(`JSON.stringify({
    hasCb: !!document.querySelector('#au-remember'),
    checked: (document.querySelector('#au-remember')||{}).checked,
    email: (document.querySelector('#au-email')||{}).value || '',
    pwd: (document.querySelector('#au-pwd')||{}).value || ''
  })`));
  ok(st.hasCb && st.checked === true, '登录页有「记住账号和密码」勾选框且默认勾选');
  ok(st.email === '' && st.pwd === '', '未保存记录时邮箱、密码为空');

  // 2. 输入账号密码并登录
  await setVal('#au-email', ACCT.email);
  await setVal('#au-pwd', ACCT.password);
  await click('.auth-submit');
  const logged = await waitFor(`!!(window.HYCloud && HYCloud.signedIn && !document.querySelector('.auth-card'))`, 20000, 'login ok');
  ok(logged, '输入邮箱+密码登录成功');
  await sleep(500);
  const saved = JSON.parse(await ev(`(function(){try{var o=JSON.parse(localStorage.getItem('huiyan_remember_v1')||'null'); if(!o) return 'null'; return JSON.stringify({email:o.email, on:o.on, pwd:decodeURIComponent(escape(atob(o.pwd)))});}catch(e){return 'err '+e.message;}})()`));
  ok(saved && saved.email === ACCT.email && saved.pwd === ACCT.password && saved.on === true, '登录成功后本机已记录账号和密码（加密存储）');

  // 3. 退出登录 → 登录页应自动回填邮箱、密码，勾选框保持勾选
  await ev(`location.hash='#/account'`); await sleep(900);
  await ev(`window.confirm=function(){return true}`);
  await click('[data-act="logout"]');
  const out1 = await waitFor(`!!(window.HYCloud && !HYCloud.signedIn && document.querySelector('.auth-card'))`, 15000, 'logout1');
  ok(out1, '退出登录回到登录页');
  await sleep(400);
  st = JSON.parse(await ev(`JSON.stringify({
    email: (document.querySelector('#au-email')||{}).value || '',
    pwd: (document.querySelector('#au-pwd')||{}).value || '',
    checked: (document.querySelector('#au-remember')||{}).checked
  })`));
  ok(st.email === ACCT.email, '再次进入登录页自动回填上次邮箱：' + st.email);
  ok(st.pwd === ACCT.password, '再次进入登录页自动回填上次密码');
  ok(st.checked === true, '勾选框保持勾选');

  // 4. 页面刷新后应仍自动回填
  await ev(`location.reload()`); await sleep(4500);
  await waitFor(`!!(window.HYCloud && HYCloud.ready && document.querySelector('.auth-card'))`, 20000, 'auth card reload');
  st = JSON.parse(await ev(`JSON.stringify({email:(document.querySelector('#au-email')||{}).value||'', pwd:(document.querySelector('#au-pwd')||{}).value||''})`));
  ok(st.email === ACCT.email && st.pwd === ACCT.password, '刷新页面后仍自动回填邮箱和密码');

  // 5. 取消勾选并登录 → 应清除记录
  await click('#au-remember');
  const nowChecked = await ev(`document.querySelector('#au-remember').checked`);
  ok(nowChecked === false, '可以取消勾选「记住账号和密码」');
  await click('.auth-submit');
  const logged2 = await waitFor(`!!(window.HYCloud && HYCloud.signedIn && !document.querySelector('.auth-card'))`, 20000, 'login2');
  ok(logged2, '取消勾选后仍可正常登录');
  await sleep(500);
  const after = await ev(`localStorage.getItem('huiyan_remember_v1')`);
  ok(after === null, '取消勾选登录后本机记录已清除');

  // 6. 再退出 → 登录页不再回填
  await ev(`location.hash='#/account'`); await sleep(900);
  await ev(`window.confirm=function(){return true}`);
  await click('[data-act="logout"]');
  await waitFor(`!!(window.HYCloud && !HYCloud.signedIn && document.querySelector('.auth-card'))`, 15000, 'logout2');
  await sleep(400);
  st = JSON.parse(await ev(`JSON.stringify({email:(document.querySelector('#au-email')||{}).value||'', pwd:(document.querySelector('#au-pwd')||{}).value||''})`));
  ok(st.email === '' && st.pwd === '', '清除记录后登录页不再回填');

  ok(errors.length === 0, '全程 0 JS 报错' + (errors.length ? ' :: ' + errors.slice(0, 2).join(' || ') : ''));
  console.log(process.exitCode ? 'REMEMBER TEST FAILED' : 'REMEMBER TEST PASSED');
  ws.close(); proc.kill();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
