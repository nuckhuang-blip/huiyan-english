/* 单测：朗读整段一次性播放（不拆句）；播放期间按钮动画保持，播完/切换/打断时移除 */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ROOT = require('./_env').JS;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const listeners = {};
let utterance = null, spoken = [];
const ctx = { console, setTimeout, clearTimeout, Promise, Date, JSON, Math, String, Object, Number };
ctx.window = ctx; ctx.globalThis = ctx;
ctx.document = { addEventListener(t, fn) { listeners[t] = fn; } };
ctx.speechSynthesis = {
  getVoices() { return [{ name: 'Test Voice', lang: 'en-US', voiceURI: 'test' }]; },
  cancel() { if (utterance && utterance.onerror) { try { utterance.onerror(); } catch (e) { } } utterance = null; },
  speak(u) { utterance = u; spoken.push(u); },
  paused: false, resume() { }, onvoiceschanged: null
};
ctx.SpeechSynthesisUtterance = function (t) { this.text = t; this.onend = null; this.onerror = null; };
ctx.HYStore = { settings: { rate: 1 } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'speech.js'), 'utf8'), ctx, { filename: 'speech.js' });
const H = ctx.HYSpeech;
const mkBtn = () => { const s = new Set(); return { classList: { add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c) } }; };

(async () => {
  assert.ok(H && H.tts, 'mock tts available');

  // 1) 整段一次读完：多条句子只产生 1 个 utterance，文字完整
  const text = "Thanks for joining. Let's get started. I'd like to walk you through the numbers first.";
  const b1 = mkBtn();
  listeners.click({ target: { closest: sel => sel === '[data-say]' ? b1 : null } });
  const p1 = H.speak(text);
  assert.strictEqual(spoken.length, 1, '整段只读一次（不拆句）');
  assert.strictEqual(utterance.text, text, '完整文本一次读出');
  assert.strictEqual(b1.classList.contains('say-playing'), true, '点击后按钮立即进入播放动画');
  await sleep(40);
  assert.strictEqual(b1.classList.contains('say-playing'), true, '播放中动画保持');
  utterance.onend();
  await p1;
  assert.strictEqual(b1.classList.contains('say-playing'), false, '播完后动画消失');

  // 2) 切换按钮：旧动画停止，新按钮动画开始；新语音播完移除
  const b2 = mkBtn(), b3 = mkBtn();
  listeners.click({ target: { closest: () => b2 } });
  const p2 = H.speak('One sentence only.');
  listeners.click({ target: { closest: () => b3 } });
  const p3 = H.speak('Another one.');
  assert.strictEqual(b2.classList.contains('say-playing'), false, '切换按钮后旧按钮动画停止');
  assert.strictEqual(b3.classList.contains('say-playing'), true, '新按钮动画开始');
  await sleep(30);
  assert.strictEqual(spoken.length, 3, '共 3 次整段朗读');
  utterance.onend();
  await p3;
  assert.strictEqual(b3.classList.contains('say-playing'), false, '新语音播完后动画消失');
  await p2.catch(() => { });

  // 3) 手动打断（stopSpeak）清除动画
  const b4 = mkBtn();
  listeners.click({ target: { closest: () => b4 } });
  const p4 = H.speak('Interrupted sentence.');
  assert.strictEqual(b4.classList.contains('say-playing'), true);
  H.stopSpeak();
  assert.strictEqual(b4.classList.contains('say-playing'), false, 'stopSpeak 清除动画');
  await p4;
  console.log('PASS speech button animation test');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
