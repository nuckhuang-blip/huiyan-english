/* 为 9 场会议的 36 个用户话轮追加第二条示范答案 sample2，并逐条用评分引擎验证满分 */
const fs = require('fs');
const vm = require('vm');
const ENV = require('./_env');
const FILE = require('path').join(ENV.JS, 'data-scenarios.js');
const ENGF = require('path').join(ENV.JS, 'engine.js');

const S2 = [
  // standup
  "Hi everyone, good morning. Here's the Shenzhen update. We moved a total volume of 420 TEU last week, that's 8% higher than the week before. Before the details, I want to flag one issue: a shipment to Singapore was delayed at the port.",
  "The delay comes from the typhoon: the vessel had to skip the port call. As a result, the shipment is running about two days behind schedule, and the ETA has changed from Wednesday to Friday. We're checking a backup option with the carrier now.",
  "Right now the situation is still under control, so I'd rather not escalate it yet. I'll send the client a written update before EOD and keep you in the loop. If we hear nothing from the carrier by tomorrow, I will escalate.",
  "What I need is for the Hong Kong office to confirm an alternative routing by Wednesday. Can you follow up with them on my behalf? I'll write the conclusion into Friday's daily report.",
  // client-call
  "Thank you for calling, David. I checked the tracking before we spoke, and I have to be honest: both containers are delayed. The carrier skipped the port call, and space is really tight in peak season. I'm confirming the updated ETA with them right now.",
  "I completely understand how tough this timing is for you. The latest ETA is this Sunday, with delivery scheduled for Monday. To be honest, there is still one day of risk. If that's too tight, as a backup we could air-freight 200 cartons this week, so your promotion can still start on Friday.",
  "It's a fair question. On our side, we're ready to waive half of the air-freight surcharge, and I'll confirm the remaining part with my manager today. Before 5 pm you'll receive a written proposal with the full cost breakdown, and I'll copy both managers on it. Would that help you with your director?",
  "Let's set a fixed rhythm: I'll send you a progress update every day before 4 pm until the cargo is delivered. If anything changes, I'll call you right away. Thanks for your patience, David. The proposal will be in your inbox within the hour.",
  // rate-negotiation
  "If I understand correctly, that's an extra 120 dollars per container, plus the peak season surcharge. Let me confirm that. Honestly, an increase like this is above the market level, and our clients will find it hard to accept. Still, we value this partnership: our volume on this lane was up 20% last quarter, and we're willing to commit to a six-month contract.",
  "Let me propose a middle ground: we accept an increase of 60 dollars per container, if you can waive the peak season surcharge and fix the rate for three months. I see it as a win-win. You get guaranteed volume, and we can offer our clients a firm quotation.",
  "I hear you. If the surcharge can't be removed, could we cap it at 80 dollars per container and charge it only during the peak months? I think that's a reasonable compromise. Could you confirm it in writing today, so we can finalize the contract this week?",
  "Thanks, Linda. Could you put the surcharge cap and the three-month rate period into the revised quotation? Let's have a short call at 3 pm tomorrow to confirm the final version. That way we can move forward before the weekend. I'll send the invitation as soon as we hang up.",
  // escalation
  "Here's what we know so far, Mark. A LCL consignment to Hamburg has been sitting with customs for three days. The HS code we declared doesn't match the cargo description on the invoice. We're still working on the root cause, but our first view is that the supplier sent us the wrong code.",
  "The impact is significant: the customer's production line may stop for two days, and we could face around 3,000 euros in extra storage fees. This morning we submitted the corrected documents, and my colleague is now working with the broker to clear the goods. I've also sent the customer a pre-alert.",
  "I have two requests. First, I'd like your approval to waive half of the detention fee for our client. Second, I need you to authorize me to escalate this issue to the supplier and ask them for a written corrective action by the end of today.",
  "Understood. I'll submit the action plan by Friday noon. It will list every corrective action, with clear ownership and a due date for each. I'd also like to suggest a short debrief on Monday, so we can track that all the fixes are on schedule.",
  // mbr
  "Thanks, Emma. The headline is that November was a strong month. Our on-time rate reached 93%, four points higher than October, and the error rate came down to 2%. On the volume side, we closed at 1,850 TEU, with revenue up 6%.",
  "The gap is on cutoff compliance. We finished at 88%, short of our 95% target. Our analysis points to two key accounts that sent their SI late, which made two bookings roll over. To fix it, we now send an automatic reminder two hours before cutoff, and I review the trend every week.",
  "That's a fair challenge. Our data shows that 80% of late cutoffs begin on the client side, so extra effort from my team won't solve it. With the automatic reminder, my forecast is that we reach 94% by February. One rolled booking costs about 400 dollars in rework and storage. Compared with that cost, the investment is really small.",
  "So today I'm asking for approval of a small budget: we would build the reminder into the existing system and add one part-time resource for testing. Our December targets are clear: a 95% on-time rate, an error rate below 1.5%, and 92% cutoff compliance. At the next review, I'll report progress on each one.",
  // edi-sync
  "Let me just confirm what I heard, Kevin: development is complete, but testing hasn't started because the client's test files are still missing. Without those files, this is a blocker for our go-live date. Once we have them, how many working days do you need for testing?",
  "Then let's set Wednesday as the cutoff. Today I'll email the client, copy their project manager, and ask for the files by Wednesday noon. If they miss it, we need a backup plan: could your team start an internal test with last week's sample files in the meantime?",
  "Fair point. But the dashboard isn't on the critical path for the go-live, so let's park it for today and take it offline next week. I'll add it to the action plan as a separate item, with a due date of next Friday.",
  "Let's agree on one message for the client: the go-live date doesn't change, as long as the files reach us by Wednesday. I'll confirm both key dates and the deadline in a short email today. Kevin, can you share the test plan by Friday, so we know exactly where we stand before the weekend?",
  // onboarding
  "Welcome, Amy. It's great to have you with us. Let's begin with the basics: the template, and the source of the data, which is the system export. The daily report covers three parts: volume, open issues, and today's action items. This morning you'll watch me prepare it once, then you'll do it yourself.",
  "There is one deadline to remember: every day at 6 pm, before you leave. You send the report to the Shenzhen office and the regional manager, and copy the ops group. And one firm rule: check every number before you send it. If something isn't clear, ask me. Never guess.",
  "Starting Wednesday, you'll own the daily report by yourself. I'd also like a one-page analysis of last week's error rate by Friday. It doesn't have to be perfect. Ask me whenever something is unclear. Every afternoon I'll set aside 15 minutes to review your work with you.",
  "Sure. Let's walk through the template together right now, and please take notes while I explain. When we finish, put your questions into a list and send it to me before 10 am tomorrow, so I can address them all at once.",
  // kpi-alignment
  "Thanks, Grace. What we have here is a misalignment in the on-time rate: Singapore measures a shipment as on time by the booking confirmation, while Shenzhen uses the actual arrival time. That makes the monthly comparison misleading, so I've prepared a comparison sheet to show you the gap.",
  "In my view, the right measure starts from the customer's perspective, so we should use the actual arrival time. Going forward, let's also agree on one data source, the system export, and report by the third working day of each month.",
  "I understand your concern. We can keep both metrics internally, but only one should be published to the region. Your team can keep the booking metric for incentive purposes; in the report, we'll label both definitions clearly. Today I'll draft a short note, and once we're aligned, we'll send it to the regional team.",
  "I'll own the template and the field definitions here in Shenzhen, and your team in Singapore can update the local definition. As long as everything is confirmed by Friday, the new rule takes effect from next month's report. Does that timeline work for you?",
  // one-on-one
  "Thanks for making time, Sarah. I've put three topics on the agenda: my current workload, the skills I'd like to develop, and a project I'd like to take the lead on next quarter. Would you like to add anything?",
  "To be honest, I really enjoy all three projects, but I can feel my energy being pulled in too many directions. Two of them have hard deadlines this month, and I've been working late most evenings. I've already prioritized my tasks, but I'd like your help deciding which project could slow down.",
  "I'd like to develop two areas: data visualization and presenting to senior leaders, especially using a few clear charts to land the message in two minutes. To get there, I have two requests: a chance to present at a regional review, and, if you're open to it, I'd really appreciate it if you could mentor me with monthly feedback.",
  "Yes, I do. I'd like to take the lead on the client reporting redesign next quarter. I've already been collecting feedback from two key accounts. Two things I'd need from you: your support, and a clear scope for the project. If you think I'm not ready yet, I'm also happy to keep supporting the current work."
];

function loadData(src) {
  const w = {};
  const ctx = vm.createContext({ window: w, globalThis: w });
  vm.runInContext(src, ctx);
  vm.runInContext(fs.readFileSync(ENGF, 'utf8'), ctx);
  return w;
}

const src = fs.readFileSync(FILE, 'utf8');
const win = loadData(src);
const turns = [];
win.HY_SCENARIOS.forEach(sc => {
  sc.turns.forEach((t, i) => { if (t.r === 'you') turns.push({ sc: sc.id, idx: i, t }); });
});
if (turns.length !== S2.length) { console.error('count mismatch', turns.length, S2.length); process.exit(1); }

let bad = 0;
turns.forEach((u, i) => {
  const s2 = S2[i];
  const r = win.HYEngine.evalTurn(u.t, s2);
  const ok = r.score === 100 && r.mustMiss.length === 0 && r.niceMiss.length === 0 && r.words >= 8 && s2 !== u.t.sample;
  if (!ok) {
    bad++;
    console.log('BAD', u.sc, '#' + (i + 1), 'score=' + r.score, 'mustMiss=' + r.mustMiss.join(','), 'niceMiss=' + r.niceMiss.join(','), 'words=' + r.words);
  } else {
    console.log('ok ', (u.sc + '            ').slice(0, 15), 'score=' + r.score, 'words=' + r.words);
  }
});
if (bad) { console.error('VALIDATION FAILED: ' + bad + ' bad samples, file not modified'); process.exit(1); }

// 按出现顺序把 sample2 插到每个 sample 行之后
const lines = src.split('\n');
const out = [];
let k = 0, inserted = 0;
for (const line of lines) {
  out.push(line);
  if (/^        sample: "/.test(line)) {
    if (k >= S2.length) { console.error('more sample lines than sample2 texts'); process.exit(1); }
    out.push('        sample2: ' + JSON.stringify(S2[k]) + ',');
    k++; inserted++;
  }
}
if (inserted !== S2.length) { console.error('inserted ' + inserted + ' expected ' + S2.length); process.exit(1); }
fs.writeFileSync(FILE, out.join('\n'), 'utf8');

// 重新加载校验
const win2 = loadData(fs.readFileSync(FILE, 'utf8'));
let n2 = 0, allOk = true;
win2.HY_SCENARIOS.forEach(sc => sc.turns.forEach(t => {
  if (t.r !== 'you') return;
  n2++;
  if (!t.sample2) { allOk = false; console.log('missing sample2 in', sc.id); }
  const r1 = win2.HYEngine.evalTurn(t, t.sample), r2 = win2.HYEngine.evalTurn(t, t.sample2);
  if (r1.score !== 100 || r2.score !== 100) { allOk = false; console.log('not 100:', sc.id, r1.score, r2.score); }
}));
console.log('inserted:', inserted, '| turns with sample2:', n2, '| both samples 100:', allOk);
process.exit(allOk ? 0 : 1);
