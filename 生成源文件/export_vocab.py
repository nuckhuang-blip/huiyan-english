# -*- coding: utf-8 -*-
"""把 words_3000.json（3000 词总表）导出为网站用的 js/data-vocab.js。
words_3000.json 由 build_vocab3000.js 生成（原 2000 词来自 xlsx + 新增 1000 词来自 _data/new/*.txt）。"""
import os, json

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
OUT = os.path.join(ROOT, '口语陪练网站', 'js')

with open(os.path.join(BASE, 'words_3000.json'), encoding='utf-8') as f:
    items = json.load(f)

assert len(items) == 3000, len(items)
assert [x['i'] for x in items] == list(range(1, 3001)), 'index not sequential'
assert len({x['w'].lower() for x in items}) == 3000, 'duplicate words'
for x in items:
    assert x['w'] and x['ipa'] and x['pos'] and x['cn'], x

js = '/* 数据来源：英语口语3000词_货代职场版.xlsx（3000词总表） */\nwindow.HY_VOCAB=' + json.dumps(items, ensure_ascii=False, separators=(',', ':')) + ';\n'
with open(os.path.join(OUT, 'data-vocab.js'), 'w', encoding='utf-8') as f:
    f.write(js)
print('vocab', len(items), os.path.getsize(os.path.join(OUT, 'data-vocab.js')))
