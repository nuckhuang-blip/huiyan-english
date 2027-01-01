/* 会议句型库：按会议中的功能分组，例句取自 3000 词表例句与商务会议功能句 */
window.HY_PHRASES = [
  {
    id: 'open', title: '开场与议程', en: 'Opening & Agenda', desc: '准时开始、把议程说清楚，让所有人知道今天要解决什么。',
    items: [
      { en: "Thanks for joining. Let's get started.", cn: '感谢参加，我们开始吧。', tip: '最自然的开场；人还没到齐时可以加一句 Let’s wait two more minutes.' },
      { en: "Let's go through the agenda one by one.", cn: '我们逐项过一下议程。', tip: '把议程“逐项”过，等于告诉对方不会跑题。' },
      { en: "We have three things to cover today: volume, open issues, and next steps.", cn: '今天要过三件事：货量、未决问题和下一步。', tip: '开场直接报出“三件事”，是最高效的议程句。' },
      { en: "The first agenda item is the KPI rule.", cn: '第一项议程是指标规则。' },
      { en: "Just a quick one before we start.", cn: '开始前我简单说一句。', tip: '插入一个简短提醒时的过渡句。' },
      { en: "We have 30 minutes, so let's keep it short and focused.", cn: '我们有三十分钟，所以尽量简短聚焦。' },
      { en: "Bear with me—I'll share my screen now.", cn: '稍等，我现在共享屏幕。' },
      { en: "Can everyone hear me okay? Great, let's begin.", cn: '大家能听清吗？好，那我们开始。' }
    ]
  },
  {
    id: 'confirm', title: '确认与澄清', en: 'Confirming & Clarifying', desc: '没听清、不确定、要复述时，用这些句子把信息对齐，而不是含糊点头。',
    items: [
      { en: "Just to confirm, the cutoff is 5 pm, correct?", cn: '确认一下，截单时间是下午五点，对吗？', tip: 'Just to confirm 后面直接跟“你的理解 + 简短问句”。' },
      { en: "Just to be clear, we're talking about the November shipment.", cn: '说明白一点，我们说的是 11 月那票货。' },
      { en: "Let me make sure I understand: you need the report by Friday.", cn: '我确认一下理解得对不对：你周五前要这份报表。' },
      { en: "Could you clarify what you mean by “on time”?", cn: '能澄清一下你说的“准时”是指什么吗？' },
      { en: "Sorry, could you say that again, or rephrase it?", cn: '抱歉，能再说一遍，或者换个说法吗？' },
      { en: "Let me paraphrase what you said: the delay starts from the cutoff.", cn: '我转述一下你的意思：延误是从截单时间开始算的。' },
      { en: "Does that make sense to everyone?", cn: '大家都听明白了吗？' },
      { en: "Good question. Let me check and get back to you.", cn: '好问题，我核实一下再回复你。', tip: '不确定时不要硬答，这句既专业又给自己留时间。' }
    ]
  },
  {
    id: 'opinion', title: '表达观点', en: 'Giving Opinions', desc: '把立场说得有分量但不生硬：先给框架，再给理由。',
    items: [
      { en: "In my view, we should wait one more week.", cn: '在我看来，我们应该再等一周。' },
      { en: "From my side, there's no objection.", cn: '我这边没有异议。' },
      { en: "To be honest, the timeline is tight.", cn: '老实说，时间表很紧。', tip: 'To be honest 是软件表达，用来引出不同意见或坏消息。' },
      { en: "I see your point, but I'm not sure I agree.", cn: '我理解你的意思，但我不太同意。' },
      { en: "That's fair. I hadn't thought of that.", cn: '有道理，这点我之前没想到。' },
      { en: "Let me frame the question differently.", cn: '我换个方式表述这个问题。' },
      { en: "To be clear, this is about quality, not cost.", cn: '说清楚一点，这是质量问题，不是成本问题。' },
      { en: "The way I see it, speed matters more than price here.", cn: '我的看法是，这里速度比价格更重要。' }
    ]
  },
  {
    id: 'disagree', title: '异议与让步', en: 'Pushing Back & Compromise', desc: '反对要“对事不对人”：先承认对方，再拿数据或条件说话，最后给折中。',
    items: [
      { en: "I agree with you on that.", cn: '这点我同意你。' },
      { en: "I'm afraid I disagree with that approach.", cn: '恐怕我不认同这个做法。' },
      { en: "I have to push back on that point.", cn: '这一点我得反对一下。', tip: 'push back 比 disagree 柔和，但立场很清楚。' },
      { en: "With respect, that's not what the data shows.", cn: '恕我直言，数据不是这样显示的。' },
      { en: "I understand your concern, but let's look at the numbers.", cn: '我理解你的担忧，但我们看看数字。' },
      { en: "That's a fair point. Let me take it back to my team.", cn: '有道理，我带回去跟团队说。' },
      { en: "Can we find a compromise here?", cn: '我们能不能在这里找个折中方案？' },
      { en: "Let's agree to disagree and move on.", cn: '我们保留各自意见，继续往下。' }
    ]
  },
  {
    id: 'propose', title: '提出建议与方案', en: 'Proposing & Suggesting', desc: '提出方案、给出备选、谈条件时最常用的句式。',
    items: [
      { en: "I'd suggest we start with option A.", cn: '我建议我们先从方案 A 开始。' },
      { en: "Here's our proposal: we accept a 60-dollar increase and fix the rate for three months.", cn: '我们的方案是：接受每柜涨 60 美元，同时锁定运价三个月。' },
      { en: "As a backup, we can air-freight part of the order.", cn: '作为备用方案，我们可以把部分订单改空运。' },
      { en: "Could we run a pilot for one month first?", cn: '我们能不能先试点一个月？' },
      { en: "What if we split it into two batches?", cn: '如果我们分成两批走呢？' },
      { en: "Let's take the low-hanging fruit first.", cn: '我们先做容易见效的部分。' },
      { en: "That would be a quick win for us.", cn: '这对我们来说会是一个速赢点。' },
      { en: "Let's park it for now and come back to it later.", cn: '先放一放，稍后再回到这个话题。' }
    ]
  },
  {
    id: 'facilitate', title: '推进与掌控会议', en: 'Facilitating the Meeting', desc: '主持人 / 参会人都能用：拉回主题、控制时间、邀请发言、做小结。',
    items: [
      { en: "Let's not digress from the main point.", cn: '我们别偏离重点。' },
      { en: "Let's take this offline.", cn: '这个会后单独谈。', tip: '细节太多、或双方争执不下时，把它挪出会议是最专业的处理。' },
      { en: "Can we circle back to that in five minutes?", cn: '我们五分钟后回到这个问题，好吗？' },
      { en: "Who would like to jump in here?", cn: '这里谁想补充/发言？' },
      { en: "Let's hear from the Hong Kong office next.", cn: '接下来听听香港办公室的想法。' },
      { en: "We're running short on time, so let's move to the last item.", cn: '时间不多了，我们进入最后一项。' },
      { en: "Let me recap the last three points.", cn: '我回顾一下刚才的三点。' },
      { en: "To sum up, we have three actions today.", cn: '总结一下，今天我们有三个行动项。' }
    ]
  },
  {
    id: 'progress', title: '汇报进展与数据', en: 'Reporting Progress & Data', desc: '说清“到哪了、差多少、下一步是什么”，数字要配参照。',
    items: [
      { en: "We're on track for the go-live date.", cn: '上线日期目前按计划进行。' },
      { en: "We're two days behind schedule, but the issue is under control.", cn: '我们落后计划两天，但问题在可控范围内。' },
      { en: "The fix is in progress.", cn: '修复正在进行中。' },
      { en: "Let me walk you through the key figures.", cn: '我带大家过一下关键数字。' },
      { en: "Our on-time rate reached 93%, up 4 points month on month.", cn: '我们的准点率达到 93%，环比提升 4 个百分点。', tip: '报数字记得带参照：环比、同比、目标或基线。' },
      { en: "The error rate dropped to 2%, below our target.", cn: '差错率降到 2%，低于我们的目标。' },
      { en: "The data shows a clear trend: volume is picking up in Q4.", cn: '数据呈现明显趋势：四季度货量在回升。' },
      { en: "Compared with the baseline, we're ahead by 6%.", cn: '与基线相比，我们领先 6%。' }
    ]
  },
  {
    id: 'problem', title: '处理问题与坏消息', en: 'Bad News & Problem Solving', desc: '坏消息要“直说 + 原因 + 已做的动作 + 方案”，不要绕圈子。',
    items: [
      { en: "I'm afraid the shipment has been delayed.", cn: '恐怕这票货延误了。', tip: 'I’m afraid 是英文里最常用的“缓冲词”，后面直接接坏消息。' },
      { en: "We're still confirming the root cause.", cn: '我们还在确认根本原因。' },
      { en: "Here's what we've done so far.", cn: '这是我们目前已经做的。' },
      { en: "The situation is under control now.", cn: '现在情况已经可控。' },
      { en: "As a workaround, we can reroute the cargo through Singapore.", cn: '作为临时方案，我们可以让货物改经新加坡。' },
      { en: "We'll escalate this to the carrier today.", cn: '我们今天就把这件事升级给船公司。' },
      { en: "We'll send a corrective action plan by Friday.", cn: '我们周五前提交纠正措施计划。' },
      { en: "We can waive half of the fee as a gesture of goodwill.", cn: '我们可以减半收取费用，表示诚意。' }
    ]
  },
  {
    id: 'close', title: '收尾与会后跟进', en: 'Closing & Follow-up', desc: '会议结束前 60 秒：确认行动项、责任人和时间，然后发纪要。',
    items: [
      { en: "Any questions before we close?", cn: '结束前大家有问题吗？' },
      { en: "That's all from my side.", cn: '我这边就这些。' },
      { en: "I'll send the minutes right after the call.", cn: '我会后立刻发会议纪要。' },
      { en: "Let's agree on the next steps.", cn: '我们来确认下一步安排。' },
      { en: "I'll keep you in the loop.", cn: '我会随时知会你。' },
      { en: "Let's book a follow-up meeting on Friday.", cn: '我们约周五开个跟进会。' },
      { en: "Please send it by Friday at the latest.", cn: '请最晚周五前发出来。' },
      { en: "Thanks for your time, everyone. Talk to you soon.", cn: '感谢大家抽时间，回头聊。' }
    ]
  }
];
