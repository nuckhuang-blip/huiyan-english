/* 合并 scenarios/*.js → 口语陪练网站/js/data-scenarios-2.js */
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, 'scenarios');
const files = fs.readdirSync(dir).filter(f => /\.js$/.test(f)).sort();
let all = [];
for (const f of files) {
  delete require.cache[require.resolve(path.join(dir, f))];
  const arr = require(path.join(dir, f));
  all = all.concat(arr);
}
const out = '/* 新增场景 10–30：访客接待 / 日常沟通 / 任务交接 / 工作汇报 / 接受客户订单 / 旺季订舱与异常（关键词均取自 3000 词表） */\n' +
  'window.HY_SCENARIOS = (window.HY_SCENARIOS || []).concat(' + JSON.stringify(all) + ');\n';
fs.writeFileSync(path.join(__dirname, '../口语陪练网站/js/data-scenarios-2.js'), out);
console.log('scenarios built:', all.length, 'ids:', all.map(s => s.id).join(', '));
