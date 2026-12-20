import json, io

header = ["周次", "新词范围（序号）", "新词数量", "每天新词（约）", "本周重点（词均取自本周词表）", "口语输出任务"]
rows = [
    ["第1周", "1-250", "250", "36个", "A–C 段：高频功能词（about / after / all / because / but 等）+ 职场核心动词 accept / achieve / agree / announce / answer / apply / approach / arrange / ask / assess / assist / attend / avoid / aware", "会议开场与工作安排：用 agree / arrange / accept / attend 等说清本周要安排的 3 件事（1 分钟）"],
    ["第2周", "251-500", "250", "36个", "C–E 段：客户与流程词 clarify / client / collaborate / communicate / confirm / consider / contact / contract / deadline / deliver / department / develop / discuss / document", "描述一次延误或变动：用 confirm / delay / deliver / deadline 讲清发生了什么、影响和下一步（1–2 分钟）"],
    ["第3周", "501-750", "250", "36个", "E–I 段：执行与汇报词 figure / finance / fix / follow / forecast / handle / implement / improve / inform / issue / item", "进度汇报：用 follow / handle / improve / issue 汇报一项任务的进展、卡点和下一步（1–2 分钟）"],
    ["第4周", "751-1000", "250", "36个", "L–R 段：管理与讨论词 manage / meeting / offer / plan / policy / priority / problem / process / project / propose / proposal / quality", "项目复盘：用 problem / process / propose / priority / quality 陈述目标、问题、改进建议（2 分钟）"],
    ["第5周", "1001-1250", "250", "36个", "R–T 段：跟进与结果词 recommend / record / reduce / reply / report / request / respond / review / risk / schedule / shipment / solution / solve / strategy / submit / target / timeline", "异常跟进与方案汇报：用 solve / respond / schedule / timeline 说明异常处理方案和时间表（2 分钟）"],
    ["第6周", "1251-1500", "250", "36个", "T–E 段：业务执行进阶词 urgent / verify / update / approve / approval / cargo / carrier / certificate / clearance / consolidate / container / coordinate / dispatch / eliminate / enhance", "业务结果汇报：用 verify / approve / cargo / carrier / container 说明一票货的处理与改进点（2 分钟）"],
    ["第7周", "1501-1750", "250", "36个", "E–P 段：会议与单证专题 feedback / finalize / follow-up / agenda / minutes / kickoff / action item / escalate / invoice / booking / cutoff / vessel / HBL / MBL / SI / EDI / ETA / ETD / ATD", "主持一场完整会议：用 agenda / action item / escalate / circle back 串起议程、进展、问题升级和行动项（3 分钟）"],
    ["第8周", "1751-2000", "250", "36个", "P–W 段：会议口语功能句 to be honest / just to confirm / let me check / on the same page / take the lead / keep in the loop / touch base / on track / in progress / to sum up / any questions / follow up on；另含 quality control / SLA / logistics / warehouse 等", "会议即兴应答：用本周功能句演练确认、追问、反对、总结与会后跟进，全程录音复盘（3 分钟）"],
]

cells = [[{"value": v} for v in header]] + [[{"value": v} for v in r] for r in rows]
writes = [
    {"sheet_name": "8周学习计划", "range": "A1:F9", "cells": cells},
    {"sheet_name": "8周学习计划", "range": "A11", "cells": [[{"value": "说明：周次按总表序号（字母顺序）每 250 词一段；「本周重点」中的词全部取自本周词表，可在总表按「建议周次」筛选后逐一核对。"}]]},
    {"sheet_name": "2000词总表", "range": "D1986", "cells": [[{"value": "v."}]]},
    {"sheet_name": "使用说明", "range": "B4", "cells": [[{"value": "按字母顺序排列，便于查找；「建议周次」按序号每 250 词一周、共 8 周依次划分（W1=1–250 … W8=1751–2000），每天约 36 词。"}]]},
]
io.open("plan_writes.json", "w", encoding="utf-8").write(json.dumps(writes, ensure_ascii=False))
print("written", len(cells))