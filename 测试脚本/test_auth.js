/* 线上账号系统 E2E：登录拦截 / 错误提示 / 密码登录 / 同步 / 账号页 / 退出 / 注册流程 */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { EDGE, TEMP, LIVE } = require('./_env');
const PORT = 9349;
const ACCT = require('../生成源文件/_test_account.json');
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url) { return new Promise((res, rej) => { http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej); }); }
async function gget(url) { let last; for (let i = 0; i < 6; i++) { try { const r = await fetch(url); if (r.ok) return await r.json(); last = new Error('HTTP ' + r.status); } catch (e) { last = e; } await sleep(1500); } throw last || new Error('gm fetch failed'); }
async function gm(addr) {
  const g = await gget('https://api.guerrillamail.com/ajax.php?f=get_email_address&lang=en');
  return { email: g.email_addr, sid: g.sid_token };
}
async function gmCode(sid, waitMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < waitMs) {
    await sleep(3000);
    let m; try { m = await gget('https://api.guerrillamail.com/ajax.php?f=check_email&seq=0&sid_token=' + sid); } catch (e) { continue; }
    const list = (m.list || []).filter(x => !/Welcome to Guerrilla Mail/i.test(x.mail_subject || ''));
    if (list.length) {
      const d = await gget('https://api.guerrillamail.com/ajax.php?f=fetch_email&email_id=' + list[0].mail_id + '&sid_token=' + sid);
      const body = (d.mail_body || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
      const mm = body.match(/\b(\d{6})\b/); if (mm) return mm[1];
    }
  }
  return null;
}
(async () => {
  fs.mkdirSync(TEMP, { recursive: true });
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=' + path.join(TEMP, 'profile_auth_' + Date.now()), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 50; i++) { try { const l = await getJSON('http://127.0.0.1:' + PORT + '/json/list'); const p = l.find(t => t.type === 'page'); if (p) { wsUrl = p.webSocketDebuggerUrl; break; } } catch (e) { } await sleep(300); }
  if (!wsUrl) { console.error('no devtools'); proc.kill(); process.exit(1); }
  const ws = new WebSocket(wsUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; } if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE: ' + m.params.args.map(a => a.value || a.description).join(' ')); };
  const send = (method, params = {}) => new Promise(res => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result && r.result.result ? r.result.result.value : undefined; };
  const ok = (c, m) => { console.log((c ? '  ok: ' : '  !! FAIL: ') + m); if (!c) process.exitCode = 1; };
  const waitFor = async (expr, ms, label) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(expr)) return true; } catch (e) { } await sleep(250); } console.log('  timeout waiting:', label || expr); return false; };
  const setVal = async (sel, val) => { await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(!e) return false; e.value=${JSON.stringify(val)}; e.dispatchEvent(new Event('input',{bubbles:true})); return true;})()`); };
  const click = async sel => ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(!e) return false; e.click(); return true;})()`);
  const text = async () => ev(`document.body.innerText`);

  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: LIVE }); await sleep(4500);
  let booted = await waitFor(`!!(window.HYCloud && HYCloud.ready)`, 20000, 'cloud sdk ready');
  if (!booted) { await send('Page.navigate', { url: LIVE }); await sleep(6000); booted = await waitFor(`!!(window.HYCloud && HYCloud.ready)`, 25000, 'cloud sdk ready(2)'); }
  let t = await text();
  ok(/登录你的学习账号/.test(t), '线上未登录时显示登录页（阻止进入应用）');
  ok(/注册账号/.test(t) && /忘记密码/.test(t), '登录页有「注册账号」「忘记密码」入口');
  const st = await ev(`JSON.stringify({lock:document.body.classList.contains('auth-lock'),signed:HYCloud.signedIn,ready:HYCloud.ready,side:getComputedStyle(document.getElementById('sidebar')).display,tab:getComputedStyle(document.getElementById('tabbar')).display,home:!!document.querySelector('.home')})`);
  const s = JSON.parse(st);
  ok(s.lock && !s.signed && s.ready && s.side === 'none' && s.tab === 'none' && !s.home, '登录拦截生效（侧栏/底栏隐藏，未渲染应用内容）');

  // 空提交校验
  await click('.auth-submit'); await sleep(300);
  ok(/请输入邮箱/.test(await text()), '空邮箱提交有校验提示');

  // 错误密码
  await setVal('#au-email', ACCT.email); await setVal('#au-pwd', 'WrongPass!123');
  await click('.auth-submit');
  const gotErr = await waitFor(`/邮箱或密码不正确/.test(document.body.innerText) && !HYCloud.busy`, 20000, 'wrong password error');
  t = await text();
  ok(gotErr && /邮箱或密码不正确/.test(t), '错误密码显示「邮箱或密码不正确」');
  ok(!(await ev('HYCloud.signedIn')), '错误密码不会登录');

  // 正确密码登录
  await setVal('#au-pwd', ACCT.password);
  await click('.auth-submit');
  const logged = await waitFor(`!!(window.HYCloud && HYCloud.signedIn && !document.body.classList.contains('auth-lock') && document.querySelector('.home'))`, 15000, 'login success');
  ok(logged, '正确邮箱+密码登录成功并进入应用首页');
  const after = JSON.parse(await ev(`JSON.stringify({signed:HYCloud.signedIn,user:HYCloud.user.email||HYCloud.user.name,status:HYCloud.status,lock:document.body.classList.contains('auth-lock'),side:getComputedStyle(document.getElementById('sidebar')).display})`));
  ok(after.signed && after.user === ACCT.email && after.side !== 'none', '登录态与用户信息正确（' + after.user + '），侧栏恢复显示');
  const synced = await waitFor(`HYCloud.status==='synced'||HYCloud.status==='pending'`, 12000, 'synced');
  ok(synced, '登录后云同步完成（status=' + (await ev('HYCloud.status')) + '）');

  // 账号页
  await ev(`location.hash='#/account'`); await sleep(900);
  t = await text();
  ok(t.includes(ACCT.email) && /修改密码/.test(t) && /立即同步/.test(t) && /退出登录/.test(t), '账号页显示邮箱、修改密码、立即同步、退出登录');
  ok(/云同步已开启|已同步|同步中/.test(t), '账号页显示同步状态');

  // 登录态下访问 #/login 应回首页
  await ev(`location.hash='#/login'`); await sleep(700);
  ok(!(await ev(`document.body.classList.contains('auth-lock')`)), '已登录访问 #/login 不回到登录页');
  await ev(`location.hash='#/home'`); await sleep(500);

  // 退出登录
  await ev(`location.hash='#/account'`); await sleep(600);
  await ev(`window.confirm=function(){return true}`);
  await click('[data-act="logout"]');
  const out = await waitFor(`!!(window.HYCloud && !HYCloud.signedIn && document.querySelector('.auth-card'))`, 10000, 'logout to login page');
  ok(out, '退出登录后回到登录页并拦截应用');
  ok(await ev(`document.body.classList.contains('auth-lock')`), '退出后 auth-lock 生效');

  // 注册流程（真实临时邮箱）
  const box = await gm();
  await click('[data-tab="signup"][role="tablist"] .auth-tabs button[data-tab="signup"], .auth-tabs button[data-tab="signup"]');
  await sleep(400);
  await setVal('#au-email', box.email);
  await click('#au-send');
  const sent = await waitFor(`/验证码已发送到/.test(document.querySelector('.auth-msg.ok')?document.querySelector('.auth-msg.ok').innerText:'')`, 12000, 'code sent');
  ok(sent, '注册页点击「获取验证码」提示已发送（' + box.email + '）');
  const code = await gmCode(box.sid, 90000);
  ok(!!code, '临时邮箱收到 6 位验证码' + (code ? '（' + code + '）' : ''));
  if (code) {
    const pwd = 'Huiyan@2027';
    await setVal('#au-code', code); await setVal('#au-pwd', pwd); await setVal('#au-pwd2', pwd);
    await click('.auth-submit');
    const reg = await waitFor(`!!(window.HYCloud && HYCloud.signedIn && !document.body.classList.contains('auth-lock') && !document.querySelector('.auth-card'))`, 15000, 'signup success');
    ok(reg, '填写验证码与密码后注册成功并自动登录');
    ok((await ev(`HYCloud.user.email`)) === box.email, '新账号会话邮箱正确');
    await waitFor(`HYCloud.status==='synced'||HYCloud.status==='pending'`, 12000, 'new user synced');
    ok(/已同步|待同步|同步中/.test(await ev('HYCloud.statusLabel()')), '新账号完成首次云端同步：' + (await ev('HYCloud.statusLabel()')));
    // 退出，用新密码重新登录
    await ev(`location.hash='#/account'`); await sleep(600);
    await ev(`window.confirm=function(){return true}`); await click('[data-act="logout"]');
    await waitFor(`!!(window.HYCloud && !HYCloud.signedIn && document.querySelector('.auth-card'))`, 10000, 'logout2');
    await setVal('#au-email', box.email); await setVal('#au-pwd', pwd); await click('.auth-submit');
    const relog = await waitFor(`!!(window.HYCloud && HYCloud.signedIn && !document.body.classList.contains('auth-lock') && !document.querySelector('.auth-card'))`, 15000, 'relogin');
    ok(relog, '新账号退出后用邮箱+密码可重新登录');
  }
  ok(errors.length === 0, '全程 0 JS 报错' + (errors.length ? ' :: ' + errors.slice(0, 3).join(' || ') : ''));
  console.log(process.exitCode ? 'AUTH E2E FAILED' : 'AUTH E2E PASSED');
  ws.close(); proc.kill();
})().catch(e => { console.error('ERR', e); process.exit(1); });
