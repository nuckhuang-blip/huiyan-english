/* 测试公共环境：所有路径按本文件所在位置自动推导，换电脑无需修改任何测试脚本
 * 可用环境变量 HY_EDGE 覆盖浏览器路径；临时目录走系统 tmp，截图存 <tmp>/hy_shots
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = path.join(ROOT, '口语陪练网站');
const JS = path.join(SITE, 'js');
const TEMP = path.join(os.tmpdir(), 'hy_cdp');
const SHOTS = path.join(os.tmpdir(), 'hy_shots');
const toUrl = (p) => 'file:///' + p.replace(/\\/g, '/').replace(/^\/+/, '');

const EDGE = [
  process.env.HY_EDGE,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
].find((p) => p && fs.existsSync(p));

const BASE = toUrl(path.join(SITE, 'index.html'));
const LIVE = 'https://huiyan-english.app.workbuddy.host/?sharecode=L3EZOYFOT6';

module.exports = { ROOT, SITE, JS, TEMP, SHOTS, EDGE, BASE, LIVE };
