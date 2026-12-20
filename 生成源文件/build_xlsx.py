# -*- coding: utf-8 -*-
import io, os, glob, csv
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, '_data')

def read(files):
    rows = []
    for f in files:
        p = os.path.join(DATA, f)
        if not os.path.exists(p):
            continue
        for line in io.open(p, encoding='utf-8'):
            line = line.strip()
            if not line:
                continue
            parts = [x.strip() for x in line.split('|')]
            while len(parts) < 5:
                parts.append('')
            w, ipa, pos, cn, ex = parts[:5]
            if not w:
                continue
            rows.append((w, ipa, pos, cn, ex))
    return rows

gen_files = ['01_ab.txt', '02_cd.txt', '03_efgh.txt', '04_ijk.txt',
             '05_lmn.txt', '06_opqr.txt', '07_st.txt', '08_uvwz.txt', '09_extra.txt']
biz_files = ['10_biz1.txt', '11_biz2.txt']

gen_all = read(gen_files)
biz_all = read(biz_files)

seen = set()
def dedupe(rows, seen):
    out = []
    for r in rows:
        k = r[0].lower()
        if k in seen:
            continue
        seen.add(k)
        out.append(r)
    return out

gen = dedupe(gen_all, seen)
biz = dedupe(biz_all, seen)

print('general unique:', len(gen))
print('business unique:', len(biz))
print('total unique:', len(gen) + len(biz))

GEN_N, BIZ_N = 1600, 400
gen_main = gen[:GEN_N]
gen_left = gen[GEN_N:]
biz_main = biz[:BIZ_N]
pad = (BIZ_N - len(biz_main))
if pad > 0:
    biz_main = biz_main + gen_left[:pad]
print('final general:', len(gen_main), 'final business:', len(biz_main))
print('grand total:', len(gen_main) + len(biz_main))

records = []
for r in gen_main:
    records.append(r + ('通用高频',))
for r in biz_main:
    records.append(r + ('商务会议',))

wb = Workbook()
ws = wb.active
ws.title = '2000词总表'

HEAD_FILL = PatternFill('solid', fgColor='1F4E78')
HEAD_FONT = Font(name='微软雅黑', size=11, bold=True, color='FFFFFF')
BODY_FONT = Font(name='微软雅黑', size=10)
thin = Side(style='thin', color='BFBFBF')
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)

headers = ['序号', '单词/短语', '音标', '词性', '中文释义', '会议办公例句', '分类', '建议周次']
ws.append(headers)
for c in range(1, len(headers) + 1):
    cell = ws.cell(row=1, column=c)
    cell.fill = HEAD_FILL
    cell.font = HEAD_FONT
    cell.alignment = Alignment(horizontal='center', vertical='center')
    cell.border = BORDER
ws.row_dimensions[1].height = 26

for i, (w, ipa, pos, cn, ex, cat) in enumerate(records, start=1):
    week = min(8, (i - 1) // 250 + 1)
    ws.append([i, w, ipa, pos, cn, ex, cat, 'W%d' % week])

widths = [6, 22, 24, 10, 22, 56, 10, 9]
for idx, w in enumerate(widths, start=1):
    ws.column_dimensions[get_column_letter(idx)].width = w

maxrow = ws.max_row
for r in range(2, maxrow + 1):
    for c in range(1, 9):
        cell = ws.cell(row=r, column=c)
        cell.font = BODY_FONT
        cell.border = BORDER
        if c in (1, 4, 7, 8):
            cell.alignment = Alignment(horizontal='center', vertical='center')
        elif c == 2:
            cell.alignment = Alignment(horizontal='left', vertical='center')
            cell.font = Font(name='微软雅黑', size=10, bold=True)
        elif c == 6:
            cell.alignment = Alignment(horizontal='left', vertical='center', wrap_text=True)
        else:
            cell.alignment = Alignment(horizontal='left', vertical='center')
    if r % 2 == 0:
        for c in range(1, 9):
            ws.cell(row=r, column=c).fill = PatternFill('solid', fgColor='F2F7FB')

ws.freeze_panes = 'A2'
ws.auto_filter.ref = 'A1:H%d' % maxrow

# Sheet2 学习计划
ws2 = wb.create_sheet('8周学习计划')
plan = [
    ('周次', '新词数量', '词汇范围（序号）', '每天新词', '本周重点', '口语输出任务'),
    ('第1周', 250, '1-250', '约36个', '最高频基础词：能开口的骨架', '每天用10个新词各说1句工作场景'),
    ('第2周', 250, '251-500', '约36个', '时间、进度、数量类表达', '复述当天工作安排，录音1分钟'),
    ('第3周', 250, '501-750', '约36个', '沟通动作类词：确认、澄清、安排', '模拟一段3分钟会议开场'),
    ('第4周', 250, '751-1000', '约36个', '观点与讨论类词', '就一个议题表态并给出理由'),
    ('第5周', 250, '1001-1250', '约36个', '问题与风险类词', '描述一个异常并说明处理方案'),
    ('第6周', 250, '1251-1500', '约36个', '数据、进度、结果类词', '用英语汇报本周数据（2分钟）'),
    ('第7周', 250, '1501-1750', '约36个', '商务会议高频词与短语', '模拟完整会议：汇报+答疑'),
    ('第8周', 250, '1751-2000', '约36个', '会议功能短语+复盘巩固', '不背新词，全量循环+模拟会议'),
]
for row in plan:
    ws2.append(list(row))
for c in range(1, 7):
    cell = ws2.cell(row=1, column=c)
    cell.fill = HEAD_FILL
    cell.font = HEAD_FONT
    cell.alignment = Alignment(horizontal='center', vertical='center')
    cell.border = BORDER
for idx, w in enumerate([8, 10, 18, 10, 34, 40], start=1):
    ws2.column_dimensions[get_column_letter(idx)].width = w
for r in range(2, ws2.max_row + 1):
    for c in range(1, 7):
        cell = ws2.cell(row=r, column=c)
        cell.font = BODY_FONT
        cell.border = BORDER
        cell.alignment = Alignment(horizontal='center' if c in (1, 2, 3, 4) else 'left',
                                   vertical='center', wrap_text=True)
ws2.freeze_panes = 'A2'

# Sheet3 使用说明
ws3 = wb.create_sheet('使用说明')
notes = [
    ('英语口语 2000 词 · 办公会议版', ''),
    ('', ''),
    ('规模', '共 2000 条：通用高频 1600 条 + 商务会议 400 条，专为“能开口说”而选，不包含大量书面生僻词。'),
    ('排序', '按字母顺序排列，便于查找；「建议周次」按每天约 36 个新词、8 周完成分配。'),
    ('音标', '采用英式 IPA，多音节词标注主重音，个别词有英美差异，以参考为主。'),
    ('词性', 'v. 动词 / n. 名词 / adj. 形容词 / adv. 副词 / phr. 短语或口语固定表达。'),
    ('例句', '例句都是可以直接开口用的会议、邮件、汇报场景句，建议整句背下来而不是只背单词。'),
    ('重点列', '「中文释义」只保留会议办公最常用的义项；「会议办公例句」为“—”的是纯基础词（如 the、bird、cake），共约 200 条，时间紧可以先跳过，只求听懂。'),
    ('练习建议', '1) 先听音再读；2) 每个词口头造 1 句自己的业务句；3) 每天复习前 2-3 天的词；4) 第 5 周起用真实会议主题做即兴表达。'),
    ('筛选用法', '在「2000词总表」用「分类」列可只看通用词或商务会议词，用「建议周次」列可抽出当周清单单独打印。'),
    ('避免的坑', '不要只做“认词”练习。口语的核心是调用速度：同一个词至少出声用过 3 次，才算真的记住。'),
]
for i, (a, b) in enumerate(notes, start=1):
    ws3.cell(row=i, column=1, value=a)
    ws3.cell(row=i, column=2, value=b)
ws3.column_dimensions['A'].width = 16
ws3.column_dimensions['B'].width = 108
ws3['A1'].font = Font(name='微软雅黑', size=15, bold=True, color='1F4E78')
for r in range(1, len(notes) + 1):
    if r > 2:
        ws3.cell(row=r, column=1).font = Font(name='微软雅黑', size=10, bold=True, color='1F4E78')
    ws3.cell(row=r, column=2).font = BODY_FONT
    ws3.cell(row=r, column=2).alignment = Alignment(wrap_text=True, vertical='top')
    ws3.cell(row=r, column=1).alignment = Alignment(wrap_text=True, vertical='top')
for r in range(3, len(notes) + 1):
    ws3.row_dimensions[r].height = 34

out = os.path.join(BASE, '英语口语2000词_办公会议版.xlsx')
wb.save(out)
print('saved:', out)
