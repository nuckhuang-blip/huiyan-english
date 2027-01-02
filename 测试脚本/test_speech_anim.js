/* 单测：朗读按钮动画在语音播放期间保持，播完后移除（用 mock 的 speechSynthesis） */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ROOT = require('./_env').JS;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const listeners = {};
let utterance = null;
const ctx = { console, setTimeout, clearTimeout, Promise, Date, JSON, Math, String, Object, Number };
ctx.window = ctx; ctx.globalThis = ctx;
ctx.document = { addEventListener(t, fn) { listeners[t] = fn; } };
ctx.speechSynthesis = {
  getVoices() { return [{ name: 'Test Voice', lang: 'en-US', voiceURI: 'test' }]; },
  cancel() { utterance = null; },
  speak(u) { utterance = u; },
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
  // 1) 点击朗读按钮 → 加动画，播完自动移除
  const b1 = mkBtn();
  listeners.click({ target: { closest: sel => sel === '[data-say]' ? b1 : null } });
  const p1 = H.speak('Hello there. This is a test.');
  assert.strictEqual(b1.classList.contains('say-playing'), true, '动画在点击后立即生效，播放中保持');
  await sleep(90);
  assert.ok(utterance, '有语音开始播放');
  assert.strictEqual(b1.classList.contains('say-playing'), true, '播放中动画仍在');
  utterance.onend();
  await sleep(200);
  assert.ok(utterance, '延续第二句');
  utterance.onend();
  await p1;
  assert.strictEqual(b1.classList.contains('say-playing'), false, '全部播完后动画消失');

  // 2) 切换按钮：旧动画停止，新按钮动画开始
  const b2 = mkBtn(), b3 = mkBtn();
  listeners.click({ target: { closest: () => b2 } });
  const p2 = H.speak('One sentence only.');
  listeners.click({ target: { closest: () => b3 } });
  assert.strictEqual(b2.classList.contains('say-playing'), false, '切换按钮后旧按钮动画停止');
  assert.strictEqual(b3.classList.contains('say-playing'), true, '新按钮动画开始');
  const p3 = H.speak('Another one.');
  await sleep(90);
  utterance.onend();
  await p3;
  assert.strictEqual(b3.classList.contains('say-playing'), false, '新语音播完后动画消失');

  // 3) 手动打断（stopSpeak）也会清除动画
  const b4 = mkBtn();
  listeners.click({ target: { closest: () => b4 } });
  const p4 = H.speak('Interrupted sentence.');
  assert.strictEqual(b4.classList.contains('say-playing'), true);
  H.stopSpeak();
  assert.strictEqual(b4.classList.contains('say-playing'), false, 'stopSpeak 清除动画');
  await p4;
  console.log('PASS speech button animation test');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
