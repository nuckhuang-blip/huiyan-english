const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const path = require('path').join(require('./_env').JS, 'speech.js');
const src = fs.readFileSync(path, 'utf8');

let instances = [];
class FakeSR {
  constructor() { this.started = false; this.stopped = false; this.aborted = false; this.failStart = 0; instances.push(this); }
  start() {
    if (this.failStart > 0) { this.failStart--; throw new Error('InvalidStateError'); }
    this.started = true; this.stopped = false;
    if (this.onstart) this.onstart();
  }
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    setTimeout(() => { if (this.onend) this.onend(); }, 25);
  }
  abort() { this.aborted = true; if (this.onerror) this.onerror({ error: 'aborted' }); if (this.onend) this.onend(); }
}
const sandbox = { window: { SpeechRecognition: FakeSR }, setTimeout, clearTimeout, console, Promise, Date, Math, String, Array };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const HYSpeech = sandbox.window.HYSpeech;
assert(HYSpeech, 'HYSpeech exported');
assert.strictEqual(HYSpeech.stt, true);
assert(!/45000|2600|maxTimer|silenceTimer/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no auto-stop timers left in code');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function fire(rec, parts) { // parts: [{t:'text', final:bool}]
  const results = parts.map(p => { const r = [{ transcript: p.t }]; r.isFinal = !!p.final; return r; });
  rec.onresult({ resultIndex: 0, results });
}

(async () => {
  let log = { start: 0, interim: [], end: [], err: [], notice: [] };
  const stt = HYSpeech.createSTT({
    onStart: () => log.start++,
    onInterim: (t) => log.interim.push(t),
    onNotice: (c) => log.notice.push(c),
    onEnd: (t) => log.end.push(t),
    onError: (c) => log.err.push(c),
  });

  // 1) start, speak, then stay silent for 3.4s (> old 2.6s silence auto-stop)
  stt.start();
  const r1 = instances[0];
  assert(r1.started, 'rec started');
  fire(r1, [{ t: 'good morning everyone', final: true }]);
  await sleep(3400);
  assert.strictEqual(log.end.length, 0, 'no auto end after 3.4s silence');
  assert.strictEqual(log.err.length, 0, 'no error while silent');
  assert.strictEqual(stt.isActive(), true, 'still listening');

  // 2) browser ends the session by itself (silence timeout) -> auto resume, no submit
  r1.onend();
  await sleep(400);
  assert.strictEqual(log.end.length, 0, 'browser-ended session must not submit');
  assert(instances.length >= 2 && instances[instances.length - 1].started, 'auto resumed on new instance');
  const r2 = instances[instances.length - 1];
  assert.strictEqual(stt.isActive(), true, 'still active after resume');

  // 3) no-speech error -> notice, keep listening
  r2.onerror({ error: 'no-speech' });
  await sleep(50);
  assert.deepStrictEqual(log.notice, ['no-speech'], 'notice fired');
  assert.strictEqual(log.end.length, 0, 'no-speech does not end');
  assert.strictEqual(stt.isActive(), true);
  r2.onend();
  await sleep(320);
  const r3 = instances[instances.length - 1];
  assert(r3.started && r3 !== r2, 'resumed again after no-speech end');

  // 4) continue speaking (final + interim), long speech across restarts
  fire(r3, [{ t: 'the rate increase', final: true }]);
  r3.onend(); // simulate another browser-side timeout mid sentence
  await sleep(320);
  const r4 = instances[instances.length - 1];
  assert(r4.started, 'resumed mid sentence');
  fire(r4, [{ t: 'is confirmed', final: false }]);
  assert.strictEqual(log.interim[log.interim.length - 1], 'good morning everyone the rate increase is confirmed', 'text kept across resumes');

  // 5) user presses stop: submits last shown text (final + interim)
  stt.stop();
  await sleep(120);
  assert.strictEqual(log.end.length, 1, 'submitted exactly once on user stop');
  assert.strictEqual(log.end[0], 'good morning everyone the rate increase is confirmed');
  assert.strictEqual(stt.isActive(), false);
  await sleep(1800);
  assert.strictEqual(log.end.length, 1, 'close timer does not double submit');

  // 6) restart failures: after 5 failed restarts, ends with what was heard (never hangs)
  log = { start: 0, interim: [], end: [], err: [], notice: [] };
  instances = [];
  const stt2 = HYSpeech.createSTT({
    onStart: () => log.start++, onInterim: () => { }, onNotice: () => { },
    onEnd: (t) => log.end.push(t), onError: (c) => log.err.push(c),
  });
  stt2.start();
  const a = instances[0];
  fire(a, [{ t: 'hello team', final: true }]);
  FakeSR.prototype.failStart = 0;
  // make every future start fail
  const origStart = FakeSR.prototype.start;
  FakeSR.prototype.start = function () { this.failStart = 1; return origStart.call(this); };
  a.onend();
  await sleep(2500);
  FakeSR.prototype.start = origStart;
  assert.strictEqual(log.end.length, 1, 'gave up after repeated restart failures');
  assert.strictEqual(log.end[0], 'hello team', 'keeps captured text on give-up');
  assert.strictEqual(stt2.isActive(), false);

  // 7) fatal error (network) -> onError, ended
  log = { start: 0, interim: [], end: [], err: [], notice: [] };
  instances = [];
  const stt3 = HYSpeech.createSTT({
    onStart: () => log.start++, onInterim: () => { }, onNotice: () => { },
    onEnd: (t) => log.end.push(t), onError: (c) => log.err.push(c),
  });
  stt3.start();
  instances[0].onerror({ error: 'network' });
  await sleep(50);
  assert.deepStrictEqual(log.err, ['network']);
  assert.strictEqual(log.end.length, 0);
  assert.strictEqual(stt3.isActive(), false);

  // 8) abort -> no end callback
  log = { start: 0, interim: [], end: [], err: [], notice: [] };
  instances = [];
  const stt4 = HYSpeech.createSTT({ onStart: () => { }, onInterim: () => { }, onEnd: (t) => log.end.push(t), onError: (c) => log.err.push(c) });
  stt4.start();
  instances[0].onend = () => { };
  stt4.abort();
  await sleep(60);
  assert.strictEqual(log.end.length, 0);

  // 9) non-continuous stop before any result: empty submit once
  log = { start: 0, interim: [], end: [], err: [], notice: [] };
  instances = [];
  const stt5 = HYSpeech.createSTT({ onStart: () => { }, onInterim: () => { }, onEnd: (t) => log.end.push(t), onError: (c) => log.err.push(c) });
  stt5.start();
  stt5.stop();
  await sleep(100);
  assert.deepStrictEqual(log.end, ['']);
  await sleep(1700);
  assert.deepStrictEqual(log.end, ['']);

  console.log('ALL STT TESTS PASSED');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
