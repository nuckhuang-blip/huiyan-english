# -*- coding: utf-8 -*-
"""生成《英语口语3000词_货代职场版.xlsx》：3000词总表 + 8周学习计划 + 使用说明"""
import os, json
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
with open(os.path.join(BASE, 'words_3000.json'), encoding='utf-8') as f:
    items = json.load(f)

wb = Workbook()
ws = wb.active
ws.title = '3000词总表'
HEAD_FILL = PatternFill('solid', fgColor='1F4E78')
HEAD_FONT = Font(name='微软雅黑', size=11, bold=True, color='FFFFFF')
BODY_FONT = Font(name='微软雅黑', size=10)
thin = Side(style='thin', color='BFBFBF')
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)
headers = ['序号', '单词/短语', '音标', '词性', '中文释义', '工作例句', '分类', '建议周次']
ws.append(headers)
for c in range(1, 9):
    cell = ws.cell(row=1, column=c)
    cell.fill = HEAD_FILL; cell.font = HEAD_FONT; cell.alignment = Alignment(horizontal='center', vertical='center'); cell.border = BORDER
ws.row_dimensions[1].height = 26
for x in items:
    ws.append([x['i'], x['w'], x['ipa'], x['pos'], x['cn'], x['ex'] or '-', '货代职场' if x['cat'] == 'b' else '通用高频', 'W%d' % x['wk']])
widths = [6, 24, 26, 10, 24, 60, 10, 9]
for idx, w in enumerate(widths, start=1):
    ws.column_dimensions[get_column_letter(idx)].width = w
for r in range(2, ws.max_row + 1):
    for c in range(1, 9):
        cell = ws.cell(row=r, column=c); cell.font = BODY_FONT; cell.border = BORDER
        cell.alignment = Alignment(horizontal='center' if c in (1, 4, 7, 8) else 'left', vertical='center', wrap_text=(c == 6))
        if c == 2: cell.font = Font(name='微软雅黑', size=10, bold=True)
    if r % 2 == 0:
        for c in range(1, 9): ws.cell(row=r, column=c).fill = PatternFill('solid', fgColor='F2F7FB')
ws.freeze_panes = 'A2'; ws.auto_filter.ref = 'A1:H%d' % ws.max_row

ws2 = wb.create_sheet('8周学习计划')
plan = [
    ('周次', '新词数量', '词汇范围（序号）', '每天新词', '本周主题', '新增词主题', '口语输出任务'),
    ('第1周', 375, '1-250 + 2001-2125', '约54个', '会议开场、访客接待与工作安排', '办公室接待 / 早间跟进 / 礼貌求助', '用本周新词完成一次办公室参观接待和一次早间跟进（2分钟）'),
    ('第2周', 375, '251-500 + 2126-2250', '约54个', '接机、寒暄与跨时区约时间', '接机晚宴 / 日常寒暄 / 时区与约会议', '演一遍机场接机 + 和北美同事寒暄 + 约一次跨时区电话会'),
    ('第3周', 375, '501-750 + 2251-2375', '约54个', '周报、展会接待与接单', '周报数据 / 展会摊位 / 订单号与 PO 号', '汇报本周周报，并模拟展位接待与电话接单开头'),
    ('第4周', 375, '751-1000 + 2376-2500', '约54个', '接受订单、仓库装柜与电话确认', '接单细节 / 仓库装柜 / 电话听不清时怎么说', '电话接受一张新订单并确认货物属性，再讲一遍装柜安排'),
    ('第5周', 375, '1001-1250 + 2501-2625', '约54个', '订单确认、工厂验厂与交接班', '电话澄清 / 订舱单证 / 工厂验厂', '核对 S/O 与提单草稿，讲解生产线与质检，做一次交接班开头'),
    ('第6周', 375, '1251-1500 + 2626-2750', '约54个', '询价报价、请假与客户交接', '交接班 / 询价报价 / 请假', '回复客户询价并报价，再向经理请两天假并交代顶班'),
    ('第7周', 375, '1501-1750 + 2751-2875', '约54个', '客户交接、账单争议与旺季舱位', '重点客户交接 / 账单争议 / 旺季订舱', '交接一个重点客户，处理一次账单争议，向船公司抢一次舱位'),
    ('第8周', 375, '1751-2000 + 2876-3000', '约54个', '货损索赔、季度业绩与即兴应答', '舱位收尾 / 季度汇报 / 货损索赔', '向总部汇报季度业绩，并处理一次货损索赔（3分钟）'),
]
for row in plan: ws2.append(list(row))
for c in range(1, 8):
    cell = ws2.cell(row=1, column=c); cell.fill = HEAD_FILL; cell.font = HEAD_FONT; cell.alignment = Alignment(horizontal='center', vertical='center'); cell.border = BORDER
for idx, w in enumerate([8, 10, 22, 10, 30, 34, 46], start=1): ws2.column_dimensions[get_column_letter(idx)].width = w
for r in range(2, ws2.max_row + 1):
    for c in range(1, 8):
        cell = ws2.cell(row=r, column=c); cell.font = BODY_FONT; cell.border = BORDER
        cell.alignment = Alignment(horizontal='center' if c in (1, 2, 3, 4) else 'left', vertical='center', wrap_text=True)
    ws2.row_dimensions[r].height = 34
ws2.freeze_panes = 'A2'

ws3 = wb.create_sheet('使用说明')
notes = [
    ('英语口语 3000 词 · 货代职场版', ''),
    ('', ''),
    ('规模', '共 3000 条：原有 2000 条（1600 通用高频 + 400 商务会议）+ 新增 1000 条货代职场词（673 条业务词 + 327 条通用词），合计 1927 条通用高频 + 1073 条货代职场。'),
    ('新增 1000 词从哪来', '围绕 21 个新增场景挑选：访客接待（接机 / 办公室 / 仓库装柜 / 工厂验厂 / 展会）、日常沟通（早间跟进 / 寒暄 / 请人帮忙 / 电话确认邮件 / 跨时区约会议 / 请假）、任务交接（班次交接 / 客户交接）、工作汇报（周报 / 季度业绩）、接受客户订单（电话接单 / 订舱确认单证 / 询价报价）、异常与谈判（旺季订舱 / 账单争议 / 货损索赔）。'),
    ('排序与周次', '前 2000 条保持原顺序与原周次；新增 1000 条按主题分组接在后面，每 125 词一周。每周 = 原 250 词 + 新 125 词 = 375 词，仍为 8 周完成。'),
    ('音标', '采用英式 IPA（新增词以英式为主，个别词条参考美式转写），以参考为主。'),
    ('词性', 'v. 动词 / n. 名词 / adj. 形容词 / adv. 副词 / phr. 短语或口语固定表达。'),
    ('例句', '例句都是货代日常能直接开口用的句子：接机、装柜、订舱、对账、索赔、周报……建议整句背下来。'),
    ('学习建议', '1) 先听音再跟读；2) 把当周场景剧本里命中的关键词抄下来造句；3) 同一场景练两遍：第一遍看提示，第二遍不看提示；4) 每周复盘时回看「还没说出来的关键词」。'),
    ('和网站的关系', '网站「口语陪练网站」的词库 js/data-vocab.js 由本表导出；30 个场景剧本的关键词全部取自本表。'),
]
for i, (a, b) in enumerate(notes, start=1):
    ws3.cell(row=i, column=1, value=a); ws3.cell(row=i, column=2, value=b)
ws3.column_dimensions['A'].width = 20; ws3.column_dimensions['B'].width = 110
ws3['A1'].font = Font(name='微软雅黑', size=15, bold=True, color='1F4E78')
for r in range(1, len(notes) + 1):
    if r > 2: ws3.cell(row=r, column=1).font = Font(name='微软雅黑', size=10, bold=True, color='1F4E78')
    ws3.cell(row=r, column=2).font = BODY_FONT
    ws3.cell(row=r, column=2).alignment = Alignment(wrap_text=True, vertical='top')
    ws3.cell(row=r, column=1).alignment = Alignment(wrap_text=True, vertical='top')
for r in range(3, len(notes) + 1): ws3.row_dimensions[r].height = 42

out = os.path.join(ROOT, '英语口语3000词_货代职场版.xlsx')
wb.save(out)
print('saved:', out, 'rows:', len(items))
