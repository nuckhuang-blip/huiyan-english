const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');
const ROOT = 'C:/Users/sz-nb15/Desktop/口语两千词/口语陪练网站/js';
const ls = {};
const ss = {};
const ctx = { console, URL, Date, JSON, Math, setTimeout, clearTimeout, Promise };
ctx.window = ctx; ctx.globalThis = ctx;
ctx.location = { origin: 'https://huiyan-english.app.workbuddy.host', href: 'https://huiyan-english.app.workbuddy.host/', pathname: '/', search: '', hash: '' };
ctx.localStorage = { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } };
ctx.sessionStorage = { getItem: k => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v); }, removeItem: k => { delete ss[k]; } };
ctx.history = { replaceState() { } };
ctx.navigator = { userAgent: 'Mozilla/5.0' };
ctx.addEventListener = () => { };
vm.createContext(ctx);
function load(f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }); }
load('ui.js');
load('store.js');
load('cloud.js');
const H = ctx.HYCloud;
const P = o => JSON.parse(JSON.stringify(o));
assert.ok(H && typeof H.mergeStates === 'function', 'HYCloud exposed');

const A = {
  vocab: { '1': { s: 1, n: 2, m: 0 }, '2': { s: 2, n: 1, m: 0 } },
  sessions: [{ ts: 100, sid: 'a', score: 80 }],
  drills: [{ ts: 50, mode: 'flash', scope: 'week', total: 10, correct: 8 }],
  days: { '2026-12-20': { meeting: 1, drill: 1, words: 4 } },
  settings: { rate: 1, curWeek: 1 },
  meta: { updatedAt: 1000 }
};
const B = {
  vocab: { '1': { s: 0, n: 3, m: 1 }, '3': { s: 1, n: 1, m: 1 } },
  sessions: [{ ts: 100, sid: 'a', score: 80 }, { ts: 200, sid: 'b', score: 90 }],
  drills: [{ ts: 150, mode: 'cloze', scope: 'due', total: 10, correct: 9 }],
  days: { '2026-12-20': { meeting: 2, drill: 1, words: 5 }, '2026-12-19': { meeting: 1, drill: 0, words: 0 } },
  settings: { rate: 1.2, curWeek: 3 },
  meta: { updatedAt: 2000 }
};
const M = P(H.mergeStates(A, B));
assert.deepStrictEqual(M.vocab['1'], { s: 1, n: 3, m: 1 });
assert.deepStrictEqual(M.vocab['2'], { s: 2, n: 1, m: 0 });
assert.deepStrictEqual(M.vocab['3'], { s: 1, n: 1, m: 1 });
assert.strictEqual(M.sessions.length, 2, 'sessions dedupe + union');
assert.strictEqual(M.sessions[0].sid, 'b', 'sessions sorted desc');
assert.strictEqual(M.drills.length, 2, 'drills union');
assert.deepStrictEqual(M.days['2026-12-20'], { meeting: 2, drill: 1, words: 5 });
assert.deepStrictEqual(M.days['2026-12-19'], { meeting: 1, drill: 0, words: 0 });
assert.strictEqual(M.settings.curWeek, 3, 'newer side settings win (remote 2000)');
assert.strictEqual(M.settings.rate, 1.2);

const M2 = P(H.mergeStates(M, B));
assert.deepStrictEqual(M2, M, 'merge idempotent with newer remote');
const M3 = P(H.mergeStates(M, A));
assert.deepStrictEqual(M3.vocab, M.vocab);
assert.strictEqual(M3.settings.curWeek, 3, 'merged meta stays newer, older settings do not override');
assert.deepStrictEqual(M3.sessions, M.sessions);
assert.deepStrictEqual(M3.days, M.days);

const A2 = Object.assign({}, A, { settings: { rate: 0.9, curWeek: 5 }, meta: { updatedAt: 3000 } });
const M4 = P(H.mergeStates(A2, B));
assert.strictEqual(M4.settings.curWeek, 5, 'newer local settings win');
assert.strictEqual(M4.settings.rate, 0.9);

// store: meta bump on local change, replaceState normalizes + stays silent
const S = ctx.HYStore;
S.replaceState({ vocab: { '7': { s: 2, n: 3, m: 0 } }, settings: { curWeek: 4 } });
assert.strictEqual(S.state.settings.voiceProfile, 'yujie', 'defaults filled');
assert.strictEqual(S.state.settings.curWeek, 4);
assert.strictEqual(S.state.meta.updatedAt, 0, 'replaceState does not bump meta');
S.vset(8, { s: 1 });
assert.ok(S.state.meta.updatedAt > 0, 'local save bumps updatedAt');

// signed-out local change must not try cloud sync
assert.strictEqual(H.signedIn, false);
assert.strictEqual(H.status, 'guest');
S.vset(9, { s: 1 });

console.log('PASS cloud merge + store meta tests');
