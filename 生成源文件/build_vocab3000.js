/* 合并原 2000 词 + 新增 1000 词 → words_3000.json / data-vocab.js
   新增词条来自 _data/new/*.txt（w|pos|cn|ex|cat|pool），周次按新增顺序每 125 词一周 */
const fs = require('fs'), path = require('path');
global.window = {}; require('../口语陪练网站/js/data-vocab.js');
const old = window.HY_VOCAB.slice();
const IPAM = require('./_ipa_tmp/package/lib/en_UK.js');
const IPAM_US = require('./_ipa_tmp/package/lib/en_US.js');
const dir = path.join(__dirname, '_data', 'new');
const files = fs.readdirSync(dir).filter(f => /^\d+\.txt$/.test(f)).sort();
const raw = [];
for (const f of files) fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/).forEach(line => {
  line = line.trim(); if (!line || line.startsWith('#')) return;
  const p = line.split('|'); raw.push({ w: p[0].trim(), pos: p[1], cn: p[2], ex: p[3], cat: p[4] || 'b', pool: p[5] || '' });
});
if (raw.length !== 1000) throw new Error('new words ' + raw.length);
/* 手工补充音标（缩写、缺失词、短语里缺失的词） */
const MANUAL = {
  'wifi': 'ˈwaɪfaɪ', 'entrance': 'ˈentrəns', 'catalog': 'ˈkætəlɒɡ', '20GP': 'ˌtwenti ˈdʒiː piː', '40HQ': 'ˌfɔːti ˈeɪtʃ kjuː',
  'ATM': 'ˌeɪ tiː ˈem', 'SIM card': 'ˈsɪm kɑːd', 'GMT': 'ˌdʒiː em ˈtiː', 'QR code': 'ˌkjuː ˈɑː kəʊd', 'WeChat': 'ˈwiːtʃæt',
  'Yantian': 'ˈjænˈtjæn', 'Los Angeles': 'lɒs ˈændʒələs', 'Pacific time': 'pəˈsɪfɪk taɪm', 'Eastern time': 'ˈiːstən taɪm',
  'Christmas': 'ˈkrɪsməs', 'New Year': 'ˌnjuː ˈjɪə', 'Chinese New Year': 'ˌtʃaɪniːz ˌnjuː ˈjɪə', 'S/O': 'ˈes ˈəʊ',
  'VGM': 'ˌviː dʒiː ˈem', 'EIR': 'ˌiː aɪ ˈɑː', 'AWB': 'ˌeɪ dʌbljuː ˈbiː', 'BAF': 'ˌbiː eɪ ˈef', 'THC': 'ˌtiː eɪtʃ ˈsiː',
  'DOC fee': 'ˈdɒk fiː', 'CFS charge': 'ˌsiː ef ˈes tʃɑːdʒ', 'GRI': 'ˌdʒiː ɑːr ˈaɪ', 'PSS': 'ˌpiː es ˈes', 'KPI': 'ˌkeɪ piː ˈaɪ',
  'VAT': 'ˌviː eɪ ˈtiː', 'HR': 'ˌeɪtʃ ˈɑː', 'QC': 'ˌkjuː ˈsiː', 'CBM': 'ˌsiː biː ˈem', 'TEU': 'ˌtiː iː ˈjuː',
  'FOB': 'ˌef əʊ ˈbiː', 'CIF': 'ˌsiː aɪ ˈef', 'EXW': 'ˌiː eks ˈdʌbljuː', 'DDP': 'ˌdiː diː ˈpiː', 'USD': 'ˌjuː es ˈdiː',
  'RMB': 'ˌɑːr em ˈbiː', 'AWB': 'ˌeɪ dʌbljuː ˈbiː', 'IATA': 'aɪˈɑːtə', 'I\'m': 'aɪm', 'I\'d': 'aɪd', 'don\'t': 'dəʊnt',
  'doesn\'t': 'ˈdʌznt', 'o\'clock': 'əˈklɒk', 'how about you': 'haʊ əˈbaʊt juː', 'glad to meet you': 'ɡlæd tu miːt juː',
  'nice to meet you': 'naɪs tu miːt juː', 'see you': 'ˈsiː juː', 'how can I help': 'haʊ kæn aɪ help', 'I see': 'aɪ ˈsiː',
  'I owe you one': 'aɪ əʊ juː wʌn', 'I\'d be happy to': 'aɪd bi ˈhæpi tuː', 'I\'m free': 'aɪm friː', 'I\'m tied up': 'aɪm taɪd ʌp',
  'I\'m afraid': 'aɪm əˈfreɪd', 'low-hanging': 'ˌləʊ ˈhæŋɪŋ', 'take care': 'teɪk keə', 'say hello': 'seɪ həˈləʊ',
  'no rush': 'nəʊ rʌʃ', 'so far': 'səʊ fɑː', 'as usual': 'əz ˈjuːʒuəl', 'at least': 'ət liːst', 'a couple of': 'ə ˈkʌpl əv',
  'as soon as': 'əz suːn əz', 'take your time': 'teɪk jɔː taɪm', 'on my way': 'ɒn maɪ weɪ', 'on the phone': 'ɒn ðə fəʊn',
  'run late': 'rʌn leɪt', 'no worries': 'nəʊ ˈwʌriz', 'no problem': 'nəʊ ˈprɒbləm', 'of course': 'əv kɔːs',
  'not at all': 'nɒt ət ɔːl', 'my pleasure': 'maɪ ˈpleʒə', 'got it': 'ɡɒt ɪt', 'will do': 'wɪl duː', 'sure thing': 'ʃʊə θɪŋ',
  'leave it to me': 'liːv ɪt tu miː', 'in charge of': 'ɪn tʃɑːdʒ əv', 'take care of': 'teɪk keər əv', 'look after': 'lʊk ˈɑːftə',
  'depend on': 'dɪˈpend ɒn', 'count on': 'kaʊnt ɒn', 'rely on': 'rɪˈlaɪ ɒn', 'reach out': 'riːtʃ aʊt', 'feel free': 'fiːl friː',
  'help out': 'help aʊt', 'cover for': 'ˈkʌvə fɔː', 'step in': 'step ɪn', 'hold on': 'həʊld ɒn', 'hang on': 'hæŋ ɒn',
  'in a minute': 'ɪn ə ˈmɪnɪt', 'right away': 'raɪt əˈweɪ', 'as follows': 'əz ˈfɒləʊz', 'log in': 'lɒɡ ɪn', 'sign in': 'saɪn ɪn',
  'hand over': 'hænd ˈəʊvə', 'take over': 'teɪk ˈəʊvə', 'fill in': 'fɪl ɪn', 'on duty': 'ɒn ˈdjuːti', 'off duty': 'ɒf ˈdjuːti',
  'get through': 'ɡet θruː', 'call back': 'kɔːl bæk', 'pick up': 'pɪk ʌp', 'speak up': 'spiːk ʌp', 'put through': 'pʊt θruː',
  'speak to': 'spiːk tuː', 'this is': 'ðɪs ɪz', 'calling about': 'ˈkɔːlɪŋ əˈbaʊt', 'refer to': 'rɪˈfɜː tuː', 'out of date': 'aʊt əv deɪt',
  'check with': 'tʃek wɪð', 'get back to you': 'ɡet bæk tu juː', 'make sure': 'meɪk ʃʊə', 'read back': 'riːd bæk', 'go over': 'ɡəʊ ˈəʊvə',
  'walk through': 'wɔːk θruː', 'point out': 'pɔɪnt aʊt', 'hang up': 'hæŋ ʌp', 'cut off': 'kʌt ɒf', 'break up': 'breɪk ʌp',
  'loud and clear': 'laʊd ənd klɪə', 'on speaker': 'ɒn ˈspiːkə', 'wait a second': 'weɪt ə ˈsekənd', 'one moment': 'wʌn ˈməʊmənt',
  'wrong number': 'rɒŋ ˈnʌmbə', 'in order': 'ɪn ˈɔːdə', 'on board': 'ɒn bɔːd', 'confirm with': 'kənˈfɜːm wɪð', 'confirm receipt': 'kənˈfɜːm rɪˈsiːt',
  'issue date': 'ˈɪʃuː deɪt', 'empty pickup': 'ˈempti ˈpɪkʌp', 'before departure': 'bɪˈfɔː dɪˈpɑːtʃə', 'before sailing': 'bɪˈfɔː ˈseɪlɪŋ',
  'cutoff time': 'ˈkʌtɒf taɪm', 'free time': 'friː taɪm', 'in transit': 'ɪn ˈtrænzɪt', 'deal with': 'diːl wɪð', 'look into': 'lʊk ˈɪntuː',
  'pass on': 'pɑːs ɒn', 'on call': 'ɒn kɔːl', 'in case': 'ɪn keɪs', 'just in case': 'dʒʌst ɪn keɪs', 'on hold': 'ɒn həʊld', 'hold up': 'həʊld ʌp',
  'set off': 'set ɒf', 'en route': 'ˌɒn ˈruːt', 'on the way': 'ɒn ðə weɪ', 'due to arrive': 'djuː tu əˈraɪv', 'all in': 'ɔːl ɪn',
  'subject to': 'səbˈdʒekt tuː', 'port to port': 'pɔːt tu pɔːt', 'both ends': 'bəʊθ endz', 'face to face': 'feɪs tu feɪs', 'in person': 'ɪn ˈpɜːsn',
  'day off': 'deɪ ɒf', 'take leave': 'teɪk liːv', 'apply for': 'əˈplaɪ fɔː', 'fill out': 'fɪl aʊt', 'in advance': 'ɪn ədˈvɑːns',
  'come back': 'kʌm bæk', 'out of office': 'aʊt əv ˈɒfɪs', 'fill in for': 'fɪl ɪn fɔː', 'time off': 'taɪm ɒf', 'work from home': 'wɜːk frəm həʊm',
  'back to work': 'bæk tu wɜːk', 'catch up on': 'kætʃ ʌp ɒn', 'sit in': 'sɪt ɪn', 'agree on': 'əˈɡriː ɒn', 'split the difference': 'splɪt ðə ˈdɪfrəns',
  'meet halfway': 'miːt ˌhɑːfˈweɪ', 'free of charge': 'friː əv tʃɑːdʒ', 'settle the account': 'ˈsetl ði əˈkaʊnt', 'push for': 'pʊʃ fɔː',
  'book ahead': 'bʊk əˈhed', 'plan ahead': 'plæn əˈhed', 'quarter on quarter': 'ˈkwɔːtə ɒn ˈkwɔːtə', 'exceed target': 'ɪkˈsiːd ˈtɑːɡɪt',
  'under budget': 'ˈʌndə ˈbʌdʒɪt', 'close the gap': 'kləʊz ðə ɡæp', 'turn around': 'tɜːn əˈraʊnd', 'break even': 'breɪk ˈiːvn', 'roll out': 'rəʊl aʊt',
  'settle a claim': 'ˈsetl ə kleɪm', 'reject a claim': 'rɪˈdʒekt ə kleɪm', 'in full': 'ɪn fʊl', 'on arrival': 'ɒn əˈraɪvl', 'in good condition': 'ɪn ɡʊd kənˈdɪʃn',
  'claim against': 'kleɪm əˈɡenst', 'file a claim': 'faɪl ə kleɪm', 'third party': 'ˌθɜːd ˈpɑːti', 'time limit': 'taɪm ˈlɪmɪt', 'North America': 'ˌnɔːθ əˈmerɪkə',
  'Southeast Asia': 'ˌsaʊθiːst ˈeɪʒə', 'New Year': 'ˌnjuː ˈjɪə', 'do me a favor': 'duː miː ə ˈfeɪvə', 'thanks a lot': 'θæŋks ə lɒt',
  'would you mind': 'wʊd juː maɪnd', 'how about you': 'haʊ əˈbaʊt juː', 'don\'t mention it': 'dəʊnt ˈmenʃn ɪt', 'I\'d be happy to': 'aɪd bi ˈhæpi tuː',
  'long time no see': 'lɒŋ taɪm nəʊ siː', 'speak of the devil': 'spiːk əv ðə ˈdevl', 'by the way': 'baɪ ðə weɪ', 'guess what': 'ɡes wɒt',
  'see you': 'ˈsiː juː', 'first time': 'fɜːst taɪm', 'take a look': 'teɪk ə lʊk', 'have a seat': 'hæv ə siːt', 'wait a moment': 'weɪt ə ˈməʊmənt',
  'after-sales': 'ˈɑːftə seɪlz', 'one-stop': 'ˈwʌn stɒp', 'door to door': 'dɔː tu dɔː', 'value added service': 'ˈvæljuː ˈædɪd ˈsɜːvɪs',
  'high-visibility': 'haɪ ˌvɪzəˈbɪləti',
  'back-to-back': 'ˈbæk tu ˈbæk', 'stackable': 'ˈstækəbl', 'palletize': 'ˈpælətaɪz', 'barcode': 'ˈbɑːkəʊd', 'B/L': 'ˌbiː ˈel', 'original B/L': 'əˈrɪdʒənl ˌbiː ˈel', 'co-loader': 'ˈkəʊ ˌləʊdə', 'BL draft': 'ˌbiː ˈel drɑːft', 'transshipment': 'trænzˈʃɪpmənt', 'net 30': 'net ˈθɜːti', 'waitlist': 'ˈweɪtlɪst', 'double-digit': 'ˌdʌbl ˈdɪdʒɪt'
};
function clean(s){ return String(s||'').replace(/[\/\u200d]/g,'').replace(/\s+/g,' ').trim(); }
function ukNorm(raw){ let s=clean(raw); s=s.replace(/ɹ/g,'r').replace(/ɐ/g,'ə').replace(/ɛ/g,'e').replace(/ɡ/g,'ɡ').replace(/g/g,'ɡ'); return s; }
function usToUk(raw){
  let s=clean(raw).split(',')[0].trim();
  s=s.replace(/t[\u032c\u0329]?/g,'t').replace(/ɾ/g,'t');
  s=s.replace(/ɝ/g,'ɜː').replace(/ɚ/g,'ə');
  s=s.replace(/ɔɹ/g,'ɔː').replace(/ɑɹ/g,'ɑː').replace(/ɛɹ/g,'eə').replace(/ɪɹ/g,'ɪə').replace(/ʊɹ/g,'ʊə');
  s=s.replace(/oʊ/g,'əʊ').replace(/ɹ/g,'r').replace(/ɫ/g,'l').replace(/ɛ/g,'e').replace(/ɐ/g,'ə');
  s=s.replace(/ɑː/g,'@@').replace(/ɑ/g,'ɒ').replace(/@@/g,'ɑː');
  s=s.replace(/g/g,'ɡ');
  return s.replace(/\s+/g,' ').trim();
}
const missing = {};
function ipaOf(w) {
  if (MANUAL[w]) return MANUAL[w];
  const lw = w.toLowerCase();
  let r = IPAM.get(lw);
  if (r) return ukNorm(Array.isArray(r) ? r[0] : r);
  let ru = IPAM_US.get(lw);
  if (ru) return usToUk(Array.isArray(ru) ? ru[0] : ru);
  const parts = w.split(/\s+/);
  const outs = [];
  for (const p of parts) {
    if (MANUAL[p]) { outs.push(MANUAL[p]); continue; }
    let r2 = IPAM.get(p.toLowerCase());
    if (r2) { outs.push(ukNorm(Array.isArray(r2) ? r2[0] : r2)); continue; }
    let r3 = IPAM_US.get(p.toLowerCase());
    if (r3) { outs.push(usToUk(Array.isArray(r3) ? r3[0] : r3)); continue; }
    missing[p] = (missing[p] || 0) + 1; outs.push('?' + p);
  }
  return outs.join(' ');
}
const items = old.map(v => ({ i: v.i, w: v.w, ipa: v.ipa, pos: v.pos, cn: v.cn, ex: v.ex || '', cat: v.cat, wk: v.wk }));
raw.forEach((x, k) => {
  const idx = 2001 + k;
  items.push({ i: idx, w: x.w, ipa: ipaOf(x.w), pos: x.pos, cn: x.cn, ex: x.ex, cat: x.cat, wk: Math.min(8, Math.floor(k / 125) + 1) });
});
const badIpa = items.filter(v => /[?]/.test(v.ipa));
console.log('total', items.length, 'missing tokens:', Object.keys(missing).join(', ') || '(none)');
console.log('bad ipa words:', badIpa.length, badIpa.slice(0, 40).map(v => v.w + '→' + v.ipa).join(' | '));
const wk = {}; items.forEach(v => wk[v.wk] = (wk[v.wk] || 0) + 1); console.log('wk counts', JSON.stringify(wk));
const cat = {}; items.forEach(v => cat[v.cat] = (cat[v.cat] || 0) + 1); console.log('cat counts', JSON.stringify(cat));
if (!badIpa.length) {
  fs.writeFileSync(path.join(__dirname, 'words_3000.json'), JSON.stringify(items));
  fs.writeFileSync(path.join(__dirname, 'new_pools.json'), JSON.stringify(raw.map((x, k) => ({ i: 2001 + k, w: x.w, pool: x.pool }))));
  const js = '/* 数据来源：英语口语3000词_货代职场版.xlsx（3000词总表） */\nwindow.HY_VOCAB=' + JSON.stringify(items) + ';\n';
  fs.writeFileSync(path.join(__dirname, '../口语陪练网站/js/data-vocab.js'), js);
  console.log('written. sample new:', JSON.stringify(items.slice(2000, 2004)));
}
