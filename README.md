# 会言 · 货代职场口语陪练

面向国际货运代理日常工作的英语口语陪练网站：纯静态站点（HTML + CSS + 原生 JS），包含 3000 词库、词汇训练、30 场角色扮演场景、句型手册、8 周学习计划与云同步。

- 线上地址：<https://huiyan-english.app.workbuddy.host/?sharecode=L3EZOYFOT6>
- 托管应用 ID：`wbapp_2VoPZ6K3kkQk96GrmRBk85`（WorkBuddy 托管发布，静态站点）
- 云数据库：WorkBuddy 云服务 `public.practice_states`（只存用户学习进度，不存源码）

## 目录结构

```
口语两千词/
├─ 口语陪练网站/              ← 网站源码（发布目录）
│  ├─ index.html
│  ├─ css/style.css
│  └─ js/
│     ├─ data-vocab.js        ← 3000 词库（window.HY_VOCAB），由 生成源文件/export_vocab.py 导出
│     ├─ data-plan.js         ← 8 周学习计划（window.HY_PLAN），每周 375 词
│     ├─ data-phrases.js      ← 句型库（window.HY_PHRASES）
│     ├─ data-scenarios.js    ← 原有 9 场剧本（window.HY_SCENARIOS）
│     ├─ data-scenarios-2.js  ← 新增 21 场剧本（场景 10–30），由 生成源文件/build_scenarios.js 合成
│     ├─ engine.js            ← 评分引擎 HYEngine（关键词命中 + 本轮得分，纯函数）
│     ├─ store.js             ← 本地存储 HYStore（localStorage 键 huiyan_v1）
│     ├─ speech.js            ← 朗读 HYSpeech（AI 声线体系）+ 语音识别 createSTT
│     ├─ cloud.js             ← 云同步 HYCloud（WorkBuddy OAuth 登录 + 拉取/合并/上传）
│     ├─ ui.js / app.js       ← 通用 UI 与路由框架
│     ├─ view-core.js         ← 首页 / 场景列表 / 句型 / 计划 / 记录
│     ├─ view-practice.js     ← 场景练习（角色扮演流程、评分反馈、报告）
│     ├─ view-vocab.js        ← 词库 / 词汇训练
│     ├─ view-account.js      ← 云同步页
│     └─ vendor/workbuddy-cloud-sdk.js  ← 官方云 SDK（本地托管）
├─ 生成源文件/                ← 词库与剧本的源数据、生成脚本与体检脚本
│  ├─ words_3000.json         ← 3000 词最终数据（i/w/ipa/pos/cn/ex/cat/wk），导出与建表的唯一来源
│  ├─ _data/                  ← 原 2000 词分块词表；_data/new/01–07.txt 为新增 1000 词（w|pos|cn|ex|cat|pool）
│  ├─ scenarios/a10_13.js … a28_30.js  ← 21 场新剧本源文件（每场 9 轮、4 个用户轮）
│  ├─ build_vocab3000.js      ← 合并旧 2000 + 新 1000、补音标、写 words_3000.json 与 data-vocab.js（依赖 ipa-dict 音标包）
│  ├─ export_vocab.py         ← 由 words_3000.json 导出 js/data-vocab.js
│  ├─ build_xlsx_3000.py      ← 由 words_3000.json 生成《英语口语3000词_货代职场版.xlsx》
│  ├─ build_scenarios.js      ← 合并 scenarios/*.js → js/data-scenarios-2.js
│  ├─ check_data.js           ← 数据体检：词库/场景结构、关键词在词表内、双示范满分、词汇覆盖统计
│  └─ new_pools.json          ← 新增 1000 词的主题分组（每个主题对应一场新场景）
├─ 英语口语3000词_货代职场版.xlsx  ← 词库母表（3000词总表 / 8周学习计划 / 使用说明）
├─ 测试脚本/                  ← 无头 Edge CDP 端到端测试与单测（路径由 _env.js 按脚本位置自动推导，换机无需改）
└─ .workbuddy/memory/         ← 项目工作日志与约定（YYYY-MM-DD.md）
```

## 本地运行

直接双击 `口语陪练网站/index.html` 即可打开（纯静态，无构建步骤）。也可以起一个静态服务器：

```bash
cd 口语陪练网站
python -m http.server 8080
# 浏览器打开 http://localhost:8080
```

> 语音识别（STT）依赖浏览器 Web Speech 服务：**推荐 Microsoft Edge**（走微软服务可用）；Chrome 需连 Google 语音服务，本机环境不可用；WorkBuddy 内置预览不支持 Web Speech，可用键盘输入模式练习。
> 朗读（TTS）优先选神经语音，默认声线为「御姐音」。

## 数据约定（改词库 / 加剧本时务必遵守）

### 词库 `HY_VOCAB`（3000 条）
- 每条：`{i, w, ipa, pos, cn, ex, cat:'g'|'b', wk}`；`i` 从 1 连续编号。
- 前 2000 条：原《2000 词》内容与周次保持不变（`i` 1–2000，`wk` 1–8，每周 250 词）。
- 新 1000 条：`i` 2001–3000，按 21 个主题分组接在后面，每 125 词一周（`wk` 由新增序号每 125 个递增），每周合计 375 词。`cat`：`b`=货代职场词（673 条），`g`=通用高频（327 条）；全库合计 1927 条通用高频 + 1073 条货代职场。
- 词条 `w` 会按小写、去连字符归一化后用于关键词匹配；多词短语（如 `follow up on`、`visitor pass`）可以直接作为词条。

### 场景 `HY_SCENARIOS`（30 场）
- 每场字段：`id / no / title / en / group / category / level(1-3) / minutes / week / bg / goal / goals[] / roles[{id,name,role?,initial,hue}] / turns[]`。
- `group` 取值：`internal` 内部会议、`client` 客户沟通、`ops` 异常与谈判、`data` 数据与项目、`daily` 日常沟通、`visit` 访客接待。
- 30 场分布：原有 9 场（01–09）+ 新增 21 场（10–30）——
  访客接待 5 场（接机、办公室参观、仓库装柜、工厂验厂、展会摊位）；日常沟通 6 场（早间跟进、周一寒暄、请人帮忙、电话确认邮件、跨时区约会议、请假）；任务交接 2 场（班次交接、客户交接）；工作汇报 2 场（周报、季度业绩）；接受客户订单 3 场（电话接单、订舱确认单证、询价报价）；异常与谈判 3 场（旺季舱位、账单争议、货损索赔）。
- 每场 9 轮：AI 铺垫轮 `{r,t,cn}` 与用户轮交替，用户轮共 4 个：
  `{ r:'you', cue, hint[], sample, sample2, must[], nice[], cn }`。
- **硬性约束**（`node 生成源文件/check_data.js` 自动校验）：
  1. `must` / `nice` 的每个关键词备选都必须能在 `HY_VOCAB` 里找到（支持 `a|b` 备选）；
  2. `sample` 与 `sample2` 必须用 `HYEngine.evalTurn(turn, sample)` 跑出 `score === 100`（must 与 nice 全部命中），两句说法要不一样、自然口语；
  3. 英文风格简单、常用，贴合货代公司日常（东南亚 + 北美同事、不同英语水平），不堆砌复杂词；
  4. 新场景关键词优先取自 `new_pools.json` 中对应主题的新增词，未做关键词的主题词也会出现在提示句/台词里。

### 评分 `HYEngine`
- `score = round((must命中率 × 0.78 + nice命中率 × 0.22) × 100)`；不足 5 词 ×0.55，不足 3 词 ×0.5；星级阈值 92 / 75 / 55 / 30。
- 匹配允许词尾 `s|es|ed|d|ing`（**多词短语只对最后一个词做词形变化**，第一个词须原形，如 `break up` 不能写成 `breaking up`），保留 `'` 与 `%`。

### 存储与云同步
- 本地：`localStorage['huiyan_v1']`，`HYStore` 维护 `vocab/sessions/drills/settings/days/meta`。
- 云：`js/cloud.js` 登录 WorkBuddy 账号后，本地优先 + 1.2 秒防抖上传 + 按 `meta.updatedAt` 合并；`store.js` 的 `replaceState` 负责落地远端状态。

## 重新生成与体检

```bash
# 改了 scenarios/*.js 后：合成站点剧本 + 全量体检
node 生成源文件/build_scenarios.js
node 生成源文件/check_data.js --detail   # 打印每个主题词池的关键词/文本覆盖，缺失词一目了然
# 改了 words_3000.json 后：导出词库与重建 xlsx
python 生成源文件/export_vocab.py
python 生成源文件/build_xlsx_3000.py
```

当前体检结果（截至 3000 词 / 30 场版本）：30 场、120 个用户轮，全部双示范满分；关键词共用到 942 个词条（其中新增词 782 个）；场景文本覆盖 3000 词中的 1928 个，新增 1000 词全部出现在场景里。

## 测试

`测试脚本/` 下为开发期使用的无头 Edge + CDP 测试（Node 原生 WebSocket，无额外依赖）：

- `test.js`：主要交互全流程
- `test_v2.js`：空格键开关录音 + 双示范答案
- `test_stt.js`：录音状态机（假 SpeechRecognition）
- `test_voice.js`：AI 声线选择
- `test_miss.js`：未说出关键词面板
- `test_cloud_unit.js`：云同步合并逻辑单测
- `test_live.js` / `test_live_practice.js` / `check_sidebar*.js`：线上环境验证
- `test_3000.js`：3000 词 / 30 场景版本冒烟测试（首页、30 张场景卡、7 个分组筛选、场景开场、词库/训练/计划页文案、0 JS 报错）

测试脚本的路径统一由 `测试脚本/_env.js` 按脚本自身位置自动推导（站点目录、临时目录、Edge 路径），**换电脑无需改任何路径**；浏览器不在默认位置时可用环境变量 `HY_EDGE` 指定。例如 `node 测试脚本/test.js`、`node 测试脚本/test_3000.js`。

## 发布上线

通过 WorkBuddy 的站点发布能力把 `口语陪练网站/` 目录部署到托管域名（`appId` 不变则线上链接不变）。发布前先跑一遍测试与 `node --check 口语陪练网站/js/*.js`，并确认 `check_data.js` 通过。

## 独立入口（GitHub Pages）

- 独立地址 `https://nuckhuang-blip.github.io/huiyan-english/`（仓库已公开，`gh-pages` 分支只有品牌化跳转页）。
- 该入口会自动跳转到线上登录版 `https://huiyan-english.app.workbuddy.host/?sharecode=L3EZOYFOT6`。
- 重建入口页：`GH_TOKEN=<token> node 生成源文件/_gh_pages_deploy.js`（令牌走环境变量，不落盘）。

## 划词收纳（我的词库）

- 文件：`js/wordpick.js`（右键菜单 + 选中词校验/收录）、`js/store.js` 的 `custom` 数组与 `addCustom/removeCustom/findVocab/hasCustom`、`js/view-vocab.js` 的「我的词库」筛选。
- 收录规则：选中词先按小写归一化，再做常见词形变化比对（s/es/ed/ing/er/est 等）；命中 3000 词库提示「词库已有该单词」，命中我的词库提示「词库已有该单词（我的词库）」，否则写入本机 + 云端。
- 例句：自动截取选中词所在句子作为上下文，存进 `ex`。
- 我的词库会随云同步合并（`HYCloud.mergeStates` 已并入 `custom`）。

## 用户系统（邮箱 + 密码）

- 登录 / 注册 / 忘记密码三个入口，注册用**邮箱验证码 + 设置密码**，之后用邮箱 + 密码登录；会话与学习进度云端保存，换设备可继续。
- 后端复用 WorkBuddy 云服务的内置认证（邮箱验证码 / 注册 / 密码登录 / 找回密码 / 退出），因此**线上域名**会自动开启登录拦截（未登录只显示登录页，不渲染应用内容）。
- 相关文件：`js/cloud.js`（登录/注册/会话恢复/同步）、`js/view-login.js`（登录页视图）、`js/app.js`（登录拦截 + 路由）、`js/view-account.js`（账号页：邮箱、改密码、立即同步、退出）。
- 本地 `file://` 打开不受登录拦截影响（云服务来源锁定只认线上域名），进度存本机浏览器。

## 换一台电脑继续开发

1. 在新电脑安装并登录**同一个 WorkBuddy 账号**；
2. 克隆本仓库（`git clone https://github.com/nuckhuang-blip/huiyan-english.git`），在 WorkBuddy 里打开该文件夹作为工作区；
3. 如需旧电脑的对话与定时任务：WorkBuddy 设置 → 数据导入 → 从另一台电脑导入；
4. 需要部署/管理云服务时，用同一个 WorkBuddy 账号操作（应用 ID 与云数据库挂在账号下，不在电脑上）；
5. 开发前先 `git pull`，收工后 `git add -A && git commit && git push`，避免两台电脑各改各的造成冲突。
6. 账号凭据只存本机（Windows 凭据管理器 / 各机自行配置），**不要**写进仓库、README 或提交信息；令牌泄露后及时在 GitHub 吊销并换新。两台电脑尽量不要同时改同一个文件，改动尽量按文件/模块分开，推送前先 `git pull --rebase`。

## 当前进度

已完成：
- 词库 3000 词（通用高频 1927 + 货代职场 1073），8 周 × 375 词计划
- 30 场货代工作场景（原有 9 场 + 新增 21 场），120 个用户轮，每轮两条满分示范
- 手动结束录音、空格键开关录音、AI 御姐音声线、未说出关键词面板
- 录音时实时显示转写文字（结束后立刻变成回答气泡并评分）；**录音不设时长上限**，浏览器自动结束会话或重启失败都会持续续听，只有用户按停才提交；AI 台词整段一次性连续朗读；录音动画仅为静态红钮 + 小圆点闪烁
- WorkBuddy 云同步（登录 + 学习进度云端保存）、首页入口条与侧栏入口
- 用户系统（邮箱验证码注册 + 邮箱/密码登录 + 忘记密码 + 退出），线上域名自动登录拦截
- GitHub Pages 独立入口 `nuckhuang-blip.github.io/huiyan-english/`，自动跳转线上登录版
- 划词收录：页面任意位置选中英文单词/短语 → 鼠标右键 →「加入我的词库」；已在 3000 词库或我的词库里会提示「词库已有该单词」；我的词库在词库页可查看/朗读/移除，随云端同步
- 朗读按钮播放动画（播完自动停止）、录音动画简化为静态红钮 + 小圆点闪烁

待做 / 可选优化：
- 旧 2000 词中仍有约 1070 个基础/通用词未出现在场景文本里（可作为后续在提示句中逐步补充的素材）
