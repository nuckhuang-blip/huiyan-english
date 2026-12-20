# 会言 · 口语陪练（国际货代版）

面向国际货运代理日常工作的英语口语陪练网站：纯静态站点（HTML + CSS + 原生 JS），包含词库、记忆训练、角色扮演场景、句型手册、学习计划与云同步。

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
│     ├─ data-vocab.js        ← 词库（window.HY_VOCAB），由 生成源文件/export_vocab.py 从 xlsx 导出
│     ├─ data-plan.js         ← 学习计划（window.HY_PLAN）
│     ├─ data-phrases.js      ← 句型库（window.HY_PHRASES）
│     ├─ data-scenarios.js    ← 角色扮演剧本（window.HY_SCENARIOS）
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
├─ 生成源文件/                ← 词库生成脚本与分块词表（_data/*.txt、classify.py、build_xlsx.py、export_vocab.py 等）
├─ 英语口语2000词_办公会议版.xlsx  ← 词库母表（2000词总表 / 8周学习计划 / 使用说明）
├─ 测试脚本/                  ← 无头 Edge CDP 端到端测试与单测（脚本内 BASE 路径为旧机绝对路径，换机需改）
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

### 词库 `HY_VOCAB`
- 每条：`{i, w, ipa, pos, cn, ex, cat:'g'|'b', wk}`；`i` 从 1 连续编号；`cat`：`g`=通用高频，`b`=商务/职场专项；`wk`=所属周次。
- 来源：`英语口语2000词_办公会议版.xlsx`「2000词总表」→ `python 生成源文件/export_vocab.py` 导出 `js/data-vocab.js`。
- 词条 `w` 会按小写、去连字符归一化后用于关键词匹配；多词短语（如 `follow up`、`on-time rate`）可以直接作为词条。

### 剧本 `HY_SCENARIOS`
- 每场字段：`id / no / title / en / group(internal|client|ops|data) / category / level(1-3) / minutes / week / bg / goal / goals[] / roles[{id,name,role?,initial,hue}] / turns[]`。
- `roles` 固定两位：AI 角色 + `you`（`name: "你 · Tom"`）。
- `turns` 通常 9 轮：AI 铺垫轮 `{r, t, cn}` 与用户轮交替，用户轮共 4 个：
  `{ r:'you', cue, hint[], sample, sample2, must[], nice[], cn }`。
- **硬性约束**：
  1. `must` / `nice` 的每个关键词都必须能在 `HY_VOCAB` 词表里找到（支持 `a|b` 备选、`follow up on|follow up|follow-up` 这种写法）；
  2. `sample` 与 `sample2` 必须用 `HYEngine.evalTurn(turn, sample)` 跑出 `score === 100`（must 与 nice 全部命中），且是自然口语、两句说法不一样；
  3. AI 台词与用户示范的英文风格要简单、常用，贴合货代公司真实沟通场景。

### 评分 `HYEngine`
- `score = round((must命中率 × 0.78 + nice命中率 × 0.22) × 100)`；不足 5 词 ×0.55，不足 3 词 ×0.5；星级阈值 92 / 75 / 55 / 30。
- 匹配允许词尾 `s|es|ed|d|ing`，保留 `'` 与 `%`。

### 存储与云同步
- 本地：`localStorage['huiyan_v1']`，`HYStore` 维护 `vocab/sessions/drills/settings/days/meta`。
- 云：`js/cloud.js` 登录 WorkBuddy 账号后，本地优先 + 1.2 秒防抖上传 + 按 `meta.updatedAt` 合并；`store.js` 的 `replaceState` 负责落地远端状态。

## 测试

`测试脚本/` 下为开发期使用的无头 Edge + CDP 测试（Node 原生 WebSocket，无额外依赖）：

- `test.js`：主要交互全流程
- `test_v2.js`：空格键开关录音 + 双示范答案
- `test_stt.js`：录音状态机（假 SpeechRecognition）
- `test_voice.js`：AI 声线选择
- `test_miss.js`：未说出关键词面板
- `test_cloud_unit.js`：云同步合并逻辑单测
- `test_live.js` / `test_live_practice.js` / `check_sidebar*.js`：线上环境验证

脚本路径统一由 `测试脚本/_env.js` 按脚本自身位置自动推导（站点目录、临时目录、Edge 路径），**换电脑无需改任何路径**；浏览器不在默认位置时可用环境变量 `HY_EDGE` 指定。例如 `node 测试脚本/test.js`。

## 发布上线

通过 WorkBuddy 的站点发布能力把 `口语陪练网站/` 目录部署到托管域名（`appId` 不变则线上链接不变）。发布前先跑一遍测试与 `node --check` 语法检查，并确认 `js/data-vocab.js`、`js/data-scenarios.js` 改动已通过关键词/满分校验。

## 换一台电脑继续开发

1. 在新电脑安装并登录**同一个 WorkBuddy 账号**；
2. 克隆本仓库（`git clone <仓库地址>`），在 WorkBuddy 里打开该文件夹作为工作区；
3. 如需旧电脑的对话与定时任务：WorkBuddy 设置 → 数据导入 → 从另一台电脑导入；
4. 需要部署/管理云服务时，用同一个 WorkBuddy 账号操作（应用 ID 与云数据库挂在账号下，不在电脑上）；
5. 开发前先 `git pull`，收工后 `git add -A && git commit && git push`，避免两台电脑各改各的造成冲突；
6. 账号凭据只存本机（Windows 凭据管理器 / 各机自行配置），**不要**写进仓库、README 或提交信息；令牌泄露后及时在 GitHub 吊销并换新。两台电脑尽量不要同时改同一个文件，改动尽量按文件/模块分开，推送前先 `git pull --rebase`。

## 当前进度与下一步

已完成：
- 2000 词库 + 9 场商务会议剧本（36 个用户轮，每轮双示范满分）
- 手动结束录音、空格键开关录音、AI 御姐音声线、未说出关键词面板
- WorkBuddy 云同步（登录 + 学习进度云端保存）、首页入口条与侧栏入口

进行中 / 待做：
- 词库扩到 3000 词（补 1000 个词及音标、词性、释义、例句、分类、周次，并同步学习计划与 `data-vocab.js`）
- 剧本扩到 30 场，覆盖会议、访客接待、日常工作沟通、工作汇报、任务交接、接受客户订单等货代场景（面向东南亚与北美同事，用词简单常用），并让 3000 词尽量都被剧本关键词覆盖
