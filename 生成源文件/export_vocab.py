# -*- coding: utf-8 -*-
"""把 2000词总表.xlsx + 8周学习计划 导出为网站用的 JS 数据文件。"""
import os, json, openpyxl

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
OUT = os.path.join(ROOT, '口语陪练网站', 'js')

wb = openpyxl.load_workbook(os.path.join(ROOT, '英语口语2000词_办公会议版.xlsx'), read_only=True)
ws = wb['2000词总表']
items = []
for r in ws.iter_rows(min_row=2, values_only=True):
    if not r or r[0] is None:
        continue
    idx, word, ipa, pos, cn, ex, cat, wk = r[:8]
    items.append({
        'i': int(idx), 'w': str(word).strip(), 'ipa': str(ipa or '').strip(),
        'pos': str(pos or '').strip(), 'cn': str(cn or '').strip(),
        'ex': str(ex or '').strip() if ex and str(ex).strip() != '-' else '',
        'cat': 'b' if cat == '商务会议' else 'g',
        'wk': int(str(wk).replace('W', '')),
    })
assert len(items) == 2000, len(items)

js = '/* 数据来源：英语口语2000词_办公会议版.xlsx（2000词总表） */\nwindow.HY_VOCAB=' + json.dumps(items, ensure_ascii=False, separators=(',', ':')) + ';\n'
with open(os.path.join(OUT, 'data-vocab.js'), 'w', encoding='utf-8') as f:
    f.write(js)
print('vocab', len(items), os.path.getsize(os.path.join(OUT, 'data-vocab.js')))
