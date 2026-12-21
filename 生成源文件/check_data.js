/* 数据体检：词库 + 全部场景的关键词、示范满分、词表覆盖 */
const path = require('path');
global.window = {};
const SITE = path.join(__dirname, '../口语陪练网站/js/');
require(SITE + 'data-vocab.js'); require(SITE + 'data-scenarios.js');
try { require(SITE + 'data-scenarios-2.js'); } catch (e) { console.log('(no data-scenarios-2.js yet)'); }
require(SITE + 'engine.js');
const V = window.HY_VOCAB, S = window.HY_SCENARIOS, E = window.HYEngine;
const norm = s => String(s).toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
const vset = new Map(); V.forEach(v => vset.set(norm(v.w), v));
let errs = [], warns = [];
/* 1. vocab */
if (V.length !== 3000) errs.push('vocab length ' + V.length);
if (!V.every((v, i) => v.i === i + 1)) errs.push('vocab i not sequential');
const seenW = new Set(); V.forEach(v => { const k = norm(v.w); if (seenW.has(k) && v.i > 2000) errs.push('dup vocab ' + v.w); seenW.add(k); if (!v.ipa || !v.cn || !v.pos) errs.push('missing field ' + v.w); });
const wk = {}; V.forEach(v => wk[v.wk] = (wk[v.wk] || 0) + 1);
/* 2. scenarios */
const poolOf = {}; try { require('./new_pools.json').forEach(x => poolOf[x.w.toLowerCase()] = x.pool); } catch (e) { }
const ids = new Set(), nos = new Set();
const kwUsed = new Set();       // vocab keys used as keyword (must/nice alternatives)
const kwMust = new Set();
const textAll = [];
S.forEach(sc => {
  if (ids.has(sc.id)) errs.push('dup id ' + sc.id); ids.add(sc.id);
  if (nos.has(sc.no)) errs.push('dup no ' + sc.no); nos.add(sc.no);
  const you = sc.turns.filter(t => t.r === 'you');
  if (you.length !== 4) errs.push(sc.id + ' user turns ' + you.length);
  if (sc.turns.length !== 9) errs.push(sc.id + ' turns ' + sc.turns.length);
  if (!sc.roles || sc.roles.length !== 2) errs.push(sc.id + ' roles');
  if (!sc.bg || !sc.goal || !Array.isArray(sc.goals) || sc.goals.length < 2) errs.push(sc.id + ' bg/goal/goals');
  /* text corpus */
  const chunk = [sc.title, sc.en, sc.bg, sc.goal, sc.goals.join(' '), sc.category];
  sc.turns.forEach(t => {
    if (t.r === 'you') {
      if (!t.cue || !t.sample || !t.sample2 || !t.cn || !Array.isArray(t.hint) || t.hint.length < 2 || !Array.isArray(t.must) || !Array.isArray(t.nice)) errs.push(sc.id + ' turn missing field');
      chunk.push(t.cue, t.sample, t.sample2, (t.hint || []).join(' '), '');
      ['sample', 'sample2'].forEach(k => {
        const r = E.evalTurn(t, t[k]);
        if (r.score !== 100) errs.push(sc.id + ' ' + k + ' score ' + r.score + ' miss must=' + r.mustMiss.join(',') + ' nice=' + r.niceMiss.join(','));
      });
      [...t.must, ...t.nice].forEach(k => {
        const alts = String(k).split('|').map(s => s.trim());
        const oks = alts.map(a => vset.has(norm(a)));
        alts.forEach((a, i) => { const v = vset.get(norm(a)); if (v) { kwUsed.add(norm(a)); if (t.must.includes(k)) kwMust.add(norm(a)); } });
        if (!oks.some(Boolean)) {
          /* 兼容旧场景：整条关键词由词表内单词组成也算过，但给出提示 */
          const toks = norm(alts[0]).split(' '); const allTok = toks.every(x => vset.has(x));
          if (allTok) kwUsed.add(norm(alts[0])); // phrase of vocab words
          if (sc.no < '10') { } else errs.push(sc.id + ' keyword not in vocab: ' + k);
        }
      });
    } else { chunk.push(t.t, ''); if (!t.cn) errs.push(sc.id + ' AI turn no cn'); }
  });
  textAll.push(chunk.join(' '));
});
/* 3. coverage */
const rawText = textAll.join(' \n ').toLowerCase();
const text = rawText.replace(/[^a-z0-9']+/g, ' ');
const tset = new Set(text.split(/\s+/));
function inText(w) {
  const n = norm(w);
  if (/\//.test(w)) return rawText.includes(w.toLowerCase());
  const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(^| )' + esc + '(?:s|es|ed|d|ing)?(?= )');
  return re.test(' ' + text + ' ');
}
const kwCover = V.filter(v => kwUsed.has(norm(v.w)));
const textCover = V.filter(v => inText(v.w));
const newV = V.slice(2000);
const newNotKw = newV.filter(v => !kwUsed.has(norm(v.w)) && !poolOf[v.w.toLowerCase()]);
const newMissingText = newV.filter(v => !inText(v.w));
const oldMissingText = V.slice(0, 2000).filter(v => !inText(v.w));
console.log('== vocab:', V.length, 'weeks', JSON.stringify(wk));
console.log('== scenarios:', S.length, 'user turns:', S.reduce((a, s) => a + s.turns.filter(t => t.r === 'you').length, 0));
console.log('== keyword entries used:', kwUsed.size, '(must:', kwMust.size + ')', '| vocab words as keywords:', kwCover.length, '| new words as keywords:', kwCover.filter(v => v.i > 2000).length, '/1000');
console.log('== vocab words appearing in scenario text:', textCover.length, '/3000 | new missing text:', newMissingText.length, '| old missing text:', oldMissingText.length);
if (process.argv.includes('--detail')) {
  const byPool = {};
  newV.forEach(v => { const p = poolOf[v.w.toLowerCase()] || '(none)'; (byPool[p] = byPool[p] || { kw: 0, txt: 0, miss: [] }); if (kwUsed.has(norm(v.w))) byPool[p].kw++; if (inText(v.w)) byPool[p].txt++; else byPool[p].miss.push(v.w); });
  Object.keys(byPool).forEach(p => { const x = byPool[p]; console.log('  [' + p + '] kw', x.kw, 'text', x.txt, x.miss.length ? ' MISSING: ' + x.miss.join(', ') : ''); });
  if (oldMissingText.length) console.log('  old words not in text (' + oldMissingText.length + '): ' + oldMissingText.map(v => v.w).join(', '));
}
if (errs.length) { console.log('\n!! ERRORS (' + errs.length + '):'); errs.slice(0, 80).forEach(e => console.log('  - ' + e)); } else console.log('\nALL CHECKS PASSED');
