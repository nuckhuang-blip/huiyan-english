const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const SRC = fs.readFileSync(require('path').join(require('./_env').JS, 'speech.js'), 'utf8');

function makeSynth(defs) {
  return {
    onvoiceschanged: null, paused: false, spoken: [], cancelled: 0,
    getVoices() { return defs.map(v => Object.assign({ voiceURI: v.name, localService: true }, v)); },
    cancel() { this.cancelled++; },
    resume() { },
    speak(u) { this.spoken.push(u); setTimeout(() => { if (u.onend) u.onend(); }, 8); }
  };
}
function load(defs) {
  class Utt { constructor(t) { this.text = t; } }
  const win = { speechSynthesis: makeSynth(defs) };
  const sb = { window: win, SpeechSynthesisUtterance: Utt, setTimeout, clearTimeout, console, Promise, Date, Math, String, Array, Object };
  vm.createContext(sb);
  vm.runInContext(SRC, sb);
  return win.HYSpeech;
}
const EDGE = [
  { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US', localService: false },
  { name: 'Microsoft Jenny Online (Natural) - English (United States)', lang: 'en-US', localService: false },
  { name: 'Microsoft Guy Online (Natural) - English (United States)', lang: 'en-US', localService: false },
  { name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB', localService: false },
  { name: 'Microsoft Libby Online (Natural) - English (United Kingdom)', lang: 'en-GB', localService: false },
  { name: 'Microsoft Ryan Online (Natural) - English (United Kingdom)', lang: 'en-GB', localService: false },
  { name: 'Microsoft Zira - English (United States)', lang: 'en-US', localService: true },
  { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true },
  { name: 'Microsoft Mark - English (United States)', lang: 'en-US', localService: true },
  { name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', lang: 'zh-CN', localService: false }
];
const CHROME = [
  { name: 'Google US English', lang: 'en-US', localService: false },
  { name: 'Google UK English Female', lang: 'en-GB', localService: false },
  { name: 'Google UK English Male', lang: 'en-GB', localService: false },
  { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true },
  { name: 'Microsoft Mark - English (United States)', lang: 'en-US', localService: true },
  { name: 'Microsoft Zira - English (United States)', lang: 'en-US', localService: true }
];
const SAPI = EDGE.slice(6, 9);
const MAC = [
  { name: 'Samantha', lang: 'en-US', localService: true },
  { name: 'Alex', lang: 'en-US', localService: true },
  { name: 'Ava (Premium)', lang: 'en-US', localService: true },
  { name: 'Tom', lang: 'en-US', localService: true },
  { name: 'Kate', lang: 'en-GB', localService: true }
];

// --- voice picking ---
let H = load(EDGE);
assert.strictEqual(H.voiceInfo('yujie').name, 'Microsoft Aria Online (Natural) - English (United States)');
assert.strictEqual(H.voiceInfo('yujie').natural, true);
assert.strictEqual(H.voiceInfo('zhixing').name.indexOf('Jenny') >= 0, true);
assert.strictEqual(H.voiceInfo('nansheng').name.indexOf('Guy') >= 0, true);
assert.strictEqual(H.voiceInfo('neutral').name.indexOf('Aria') >= 0, true);
console.log('EDGE  yujie=%s | zhixing=%s | nansheng=%s', H.voiceInfo('yujie').name, H.voiceInfo('zhixing').name, H.voiceInfo('nansheng').name);

H = load(CHROME);
assert.strictEqual(H.voiceInfo('yujie').name, 'Google UK English Female', 'Chrome -> mature UK female');
assert.strictEqual(H.voiceInfo('yujie').natural, false);
assert.strictEqual(H.voiceInfo('zhixing').name, 'Google US English');
assert.strictEqual(H.voiceInfo('nansheng').name, 'Google UK English Male');
console.log('CHROME yujie=%s | zhixing=%s | nansheng=%s', H.voiceInfo('yujie').name, H.voiceInfo('zhixing').name, H.voiceInfo('nansheng').name);

H = load(SAPI);
assert(H.voiceInfo('yujie').name.indexOf('Zira') >= 0, 'SAPI-only falls back to female Zira');
assert(H.voiceInfo('nansheng').name.indexOf('David') >= 0, 'SAPI-only male -> David');
console.log('SAPI  yujie=%s | nansheng=%s', H.voiceInfo('yujie').name, H.voiceInfo('nansheng').name);

H = load(MAC);
assert.strictEqual(H.voiceInfo('yujie').name, 'Ava (Premium)');
assert.strictEqual(H.voiceInfo('zhixing').name, 'Ava (Premium)');
assert.strictEqual(H.voiceInfo('nansheng').name, 'Alex');
console.log('MAC   yujie=%s | zhixing=%s | nansheng=%s', H.voiceInfo('yujie').name, H.voiceInfo('zhixing').name, H.voiceInfo('nansheng').name);

// --- speak: per-sentence, pitch/rate/voice applied ---
(async () => {
  H = load(EDGE);
  const synth = H && (function () { return null; })();
  const s = load(EDGE);
  // grab synth via closing over load: re-implement
  class Utt { constructor(t) { this.text = t; } }
  const syn = makeSynth(EDGE);
  const win = { speechSynthesis: syn };
  const sb = { window: win, SpeechSynthesisUtterance: Utt, setTimeout, clearTimeout, console, Promise, Date, Math, String, Array, Object };
  vm.createContext(sb); vm.runInContext(SRC, sb);
  const HS = win.HYSpeech;

  const text = "Thanks for joining. Let's get started. I'd like to walk you through the numbers first.";
  const t0 = Date.now();
  await HS.speak(text, { rate: 1, profile: 'yujie' });
  const dt = Date.now() - t0;
  assert.strictEqual(syn.spoken.length, 1, '整段一次连续读完，got ' + syn.spoken.length);
  assert.strictEqual(syn.spoken[0].text, text, '完整文本一次读出');
  const u0 = syn.spoken[0];
  assert.strictEqual(u0.pitch, 0.84, 'yujie pitch');
  assert(Math.abs(u0.rate - 0.96) < 1e-9, 'yujie rate factor');
  assert.strictEqual(u0.voice.name.indexOf('Aria') >= 0, true, 'Aria voice');
  assert(dt < 200, 'no per-sentence gaps, got ' + dt);

  // neutral default: pitch 1, rate factor 1
  syn.spoken = [];
  await HS.speak('Good morning.', { rate: 1 });
  assert.strictEqual(syn.spoken[0].pitch, 1);
  assert.strictEqual(syn.spoken[0].rate, 1);

  // zhixing + 1.15 user rate
  syn.spoken = [];
  await HS.speak('Hello there.', { rate: 1.15, profile: 'zhixing' });
  assert.strictEqual(syn.spoken[0].pitch, 0.97);
  assert(Math.abs(syn.spoken[0].rate - 1.15) < 1e-9);

  // short fragments: one utterance
  syn.spoken = [];
  await HS.speak('Yes. Correct.', { profile: 'yujie' });
  assert.strictEqual(syn.spoken.length, 1, 'short text one utterance');

  // stopSpeak interrupts the single utterance
  syn.spoken = [];
  const long = 'One two three four five six. Two two three four five six. Three two three four five six. Four two three four five six.';
  const p = HS.speak(long, { profile: 'yujie' });
  await new Promise(r => setTimeout(r, 30));
  HS.stopSpeak();
  await p;
  assert.strictEqual(syn.spoken.length, 1, 'single utterance started, spoken=' + syn.spoken.length);
  assert(syn.cancelled >= 2, 'cancel called on stop');

  // abbreviations intact (no sentence splitting anymore)
  syn.spoken = [];
  await HS.speak('We ship to the U.S. and the EU every week.', { profile: 'yujie' });
  assert.strictEqual(syn.spoken.map(u => u.text).join(' '), 'We ship to the U.S. and the EU every week.', 'U.S. stays intact');

  console.log('ALL VOICE TESTS PASSED');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
