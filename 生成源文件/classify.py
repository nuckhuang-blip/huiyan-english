# -*- coding: utf-8 -*-
# Reclassify the 2000 words into 8 learning-week themes.
import io, os, json, re, collections

BASE = os.path.dirname(os.path.abspath(__file__))
DUMP = os.path.join(BASE, 'words_dump.txt')

rows = []
for line in io.open(DUMP, encoding='utf-8'):
    line = line.strip()
    if not line:
        continue
    i, w, pos, cn, cat = line.split('|')
    rows.append(dict(idx=int(i), word=w, pos=pos, cn=cn, cat=cat))

W = {
    1: [],
    2: ['时间', '日期', '天', '周', '月', '季度', '年', '小时', '分钟', '早', '晚', '之前', '之后', '期间',
        '截止', '到期', '开始', '结束', '继续', '等待', '现在', '今天', '明天', '昨天', '经常', '总是', '有时',
        '已经', '立即', '尽快', '然后', '最后', '阶段', '进度', '提前', '滞后', '日程', '时间表', '周期',
        '频率', '数量', '总计', '增加', '减少', '上升', '下降', '增长', '变化', '波动', '达到', '超过',
        '大约', '每日', '每月', '每周', '每年', '未来', '过去', '以前', '上一个', '下一个', '首先', '第一',
        '第二', '第三', '一次', '再次', '仍然', '尚未', '很快', '永远', '每天', '下周', '本周', '上周',
        '临时', '延后', '推迟', '常态', '一直', '当时', '随后', '过渡', '同时'],
    3: ['说', '问', '询问', '回答', '回复', '答复', '通知', '告知', '解释', '描述', '讨论', '沟通', '确认',
        '澄清', '建议', '提议', '推荐', '安排', '组织', '参加', '出席', '邀请', '发送', '发出', '提交',
        '分享', '提供', '联系', '协调', '跟进', '汇报', '传达', '表达', '转述', '重申', '打断', '发言',
        '邮件', '抄送', '密送', '转交', '委派', '指派', '分配', '谈判', '说服', '请求', '要求', '承诺',
        '宣布', '介绍', '提醒', '面试', '培训', '学习', '合作', '协作', '配合', '参与', '协助', '帮助',
        '写', '阅读', '打印', '扫描', '上传', '下载', '编辑', '修改', '更新', '审阅', '审核', '批准',
        '授权', '登记', '汇报', '讲解', '演示', '提问', '解答', '反馈', '回馈', '通报', '协商', '答',
        '交流', '联络', '咨询', '请教', '重发', '转达', '起草', '拟定', '编写', '汇总'],
    4: ['观点', '意见', '看法', '态度', '立场', '认为', '相信', '觉得', '感觉', '判断', '决定', '同意',
        '不同意', '赞成', '反对', '支持', '信任', '怀疑', '担心', '希望', '想要', '喜欢', '偏好', '优先',
        '重要', '必要', '合适', '适当', '合理', '可行', '可能', '也许', '确定', '优势', '好处', '优点',
        '目的', '原因', '理由', '意义', '评价', '赞扬', '称赞', '抱怨', '兴趣', '印象', '诚实', '礼貌',
        '谨慎', '犹豫', '好的', '不好', '更好', '最好', '优秀', '完美', '理想', '显著', '明显', '清楚',
        '正确', '方便', '灵活', '严重', '差', '弱', '强', '巨大', '主要', '基本', '简单', '复杂', '困难',
        '容易', '有趣', '有用', '有帮助', '值得', '公平', '积极', '负面', '正面', '满意', '期望', '忠诚',
        '可信', '不错', '棒', '糟', '核心', '关键', '重要', '重点', '主意', '想法', '主张', '愿望',
        '自信', '信心', '勇气', '诚实', '真诚', '努力', '认真', '主动', '谨慎', '保守', '激进', '普遍'],
    5: ['问题', '错误', '故障', '缺陷', '风险', '危险', '紧急', '延误', '取消', '投诉', '失败', '损失',
        '损坏', '短缺', '瓶颈', '障碍', '冲突', '争议', '拒绝', '矛盾', '违规', '偏差', '返工', '纠正',
        '解决', '修复', '排查', '恶化', '中断', '扰乱', '阻断', '积压', '灾难', '应急', '警告', '警报',
        '事故', '意外', '赔偿', '索赔', '惩罚', '罚款', '麻烦', '压力', '缺乏', '缺口', '差距', '攻击',
        '异常', '未决', '待处理', '安全', '危险品', '补救', '澄清', '追究', '质疑', '延误', '遗漏',
        '不一致', '不符', '矛盾', '风险', '隐患', '紧急', '应急', '困难', '挑战', '投诉', '抱怨'],
    6: ['数据', '报告', '报表', '统计', '图表', '指标', '绩效', '目标', '达成', '改善', '改进', '提升',
        '效率', '质量', '结果', '收入', '利润', '成本', '费用', '预算', '财务', '发票', '付款', '支付',
        '账单', '价格', '报价', '百分比', '比率', '平均', '趋势', '预测', '分析', '评估', '衡量', '业绩',
        '营业额', '现金流', '应收', '应付', '定价', '费率', '审计', '金额', '收据', '退款', '折扣',
        '佣金', '返点', '补偿', '奖金', '薪水', '押金', '税', '支出', '经费', '价值', '投资', '融资',
        '余额', '结算', '交易', '货币', '经济', '销售', '市场', '产出', '产量', '效益', '表现', '需求',
        '供应', '汇总', '核算', '账', '营收', '毛利', '净利', '单价', '总价', '收费', '开票', '红字',
        '凭证', '赤字', '周转', '定价', '行情', '指标', 'KPI'],
    7: ['会议', '议程', '纪要', '参会', '主持', '启动会', '站会', '短会', '头脑风暴', '圆桌', '通报会',
        '复盘', '回顾', '收尾', '时段', '白板', '共享屏幕', '拨入', '静音', '耳机', '发言人', '洞察',
        '要点', '待办', '责任归属', '问责', '导师', '辅导', '入职', '编制', '排班', '招聘', '空缺',
        '员工', '同事', '老板', '经理', '领导', '高管', '部门', '公司', '企业', '集团', '团队', '客户',
        '供应商', '伙伴', '合同', '条款', '协议', '政策', '制度', '规定', '法规', '合规', '流程',
        '程序', '规程', '项目', '任务', '策略', '战略', '举措', '产品', '业务', '行业', '品牌', '采购',
        '库存', '仓储', '仓库', '物流', '运输', '货运', '运费', '港口', '码头', '航线', '船', '货物',
        '集装箱', '纸箱', '包装', '提货', '派送', '配送', '报关', '海关', '清关', '单证', '提单', '舱单',
        '装运', '订舱', '舱位', '代理', '货代', '承运人', '发货人', '收货人', '目的地', '起运港',
        '目的港', '滞期费', '滞箱费', '整箱', '拼箱', '批次', '跟踪', '交接', '预先通知', '系统', '软件',
        '硬件', '平台', '数据库', '网络', '设备', '技术', '版本', '模板', '表格', '电子表格', '字段',
        '筛选', '透视表', '仪表盘', '数据集', '日志', '工单', '账号', '权限', '访问', '办公室', '办事处',
        '分支', '组织', '管理', '运营', '操作', '执行', '监督', '岗位', '职位', '职责', '职业', '工作',
        '原件', '副本', '文件', '附件', '附录', '签名', '标题', '主题', '备忘录', '宣传册', '矩阵',
        '文件资料', '清单', '检查清单', '标准作业流程', 'SOP', '质量标准', '保修', '执照', '租约',
        '证书', '护照', '签证', '执照', '法规', '关税', '税则', '编码', '海关编码', '原产地', '产地'],
    8: [],
}

# words that are phrases / functional spoken expressions -> W8
PHRASE_OVERRIDES = set(['according to', 'consist of', 'maybe', 'perhaps', 'probably', 'actually', 'anyway',
                        'indeed', 'quite', 'rather', 'really', 'simply', 'exactly', 'certainly', 'surely',
                        'honestly', 'basically', 'totally', 'absolutely', 'frankly', 'generally', 'mainly',
                        'largely', 'eventually', 'finally', 'otherwise', 'therefore', 'furthermore', 'however'])

# specific word overrides (word -> week) take highest precedence
OVERRIDES = {
    'young': 1, 'minor': 1, 'beautiful': 1, 'bitter': 1, 'brave': 1, 'bright': 1, 'broken': 5,
    'calm': 1, 'careful': 4, 'certain': 4, 'clear': 4, 'clearly': 4, 'close': 1, 'comfortable': 4,
    'common': 4, 'constant': 2, 'cool': 1, 'correct': 4, 'costly': 6, 'danger': 5, 'dark': 1,
    'deep': 1, 'definite': 4, 'different': 4, 'difficult': 4, 'direct': 3, 'dry': 1, 'easy': 4,
    'effective': 6, 'empty': 1, 'equal': 4, 'expensive': 6, 'external': 7, 'fair': 4, 'false': 5,
    'familiar': 4, 'famous': 4, 'far': 1, 'fast': 2, 'fine': 4, 'flat': 4, 'free': 1, 'fresh': 1,
    'full': 1, 'funny': 4, 'general': 4, 'global': 7, 'great': 4, 'green': 1, 'happy': 4, 'hard': 1,
    'heavy': 1, 'high': 2, 'highly': 4, 'honest': 4, 'hot': 1, 'huge': 4, 'ideal': 4, 'immediate': 2,
    'impossible': 4, 'independent': 7, 'interesting': 4, 'internal': 7, 'international': 7, 'junior': 7,
    'kind': 4, 'large': 1, 'late': 2, 'likely': 4, 'limited': 4, 'little': 1, 'local': 7, 'long': 2,
    'low': 2, 'lower': 2, 'major': 4, 'modern': 1, 'narrow': 1, 'national': 7, 'natural': 1, 'near': 1,
    'negative': 4, 'new': 1, 'nice': 4, 'normal': 4, 'old': 1, 'opposite': 4, 'perfect': 4, 'personal': 1,
    'poor': 4, 'popular': 4, 'positive': 4, 'practical': 4, 'pretty': 8, 'previous': 2, 'primary': 4,
    'private': 1, 'proper': 4, 'public': 1, 'quick': 2, 'quickly': 2, 'quiet': 1, 'real': 4,
    'recent': 2, 'recently': 2, 'regular': 2, 'right': 4, 'safe': 5, 'same': 1, 'senior': 7,
    'serious': 5, 'short': 2, 'similar': 4, 'simple': 4, 'slow': 2, 'small': 1, 'smart': 4,
    'special': 1, 'specific': 1, 'strong': 4, 'sudden': 2, 'sure': 4, 'sweet': 1, 'tall': 1,
    'temporary': 2, 'terrible': 4, 'thick': 1, 'thin': 1, 'tight': 2, 'tiny': 1, 'traditional': 1,
    'true': 4, 'typical': 4, 'unique': 4, 'usual': 2, 'usually': 2, 'valuable': 4, 'various': 1,
    'warm': 1, 'weak': 4, 'wet': 1, 'wide': 1, 'worse': 4, 'worst': 4, 'wrong': 5,
    'report': 6, 'reports': 6, 'reporter': 7, 'meeting': 7, 'meetings': 7, 'call': 3, 'calls': 3,
    'experience': 7, 'experiences': 7, 'expert': 7, 'expertise': 7, 'research': 6,
    'post': 3, 'mail': 3, 'letter': 3, 'phone': 3, 'conversation': 3, 'speech': 3,
    'speak': 3, 'talk': 3, 'tell': 3, 'say': 3, 'ask': 3, 'answer': 3, 'write': 3, 'read': 3,
    'listen': 3, 'hear': 3, 'see': 4, 'look': 4, 'watch': 4, 'meet': 3, 'visit': 3, 'join': 3,
    'leave': 2, 'stay': 2, 'start': 2, 'begin': 2, 'stop': 2, 'finish': 2, 'continue': 2, 'end': 2,
    'wait': 2, 'hurry': 2, 'return': 3, 'repeat': 3, 'check': 3, 'review': 3, 'discuss': 3,
    'talk about': 3, 'show': 3, 'present': 3, 'explain': 3, 'mention': 3, 'suggest': 3,
    'recommend': 3, 'propose': 3, 'agree': 4, 'disagree': 4, 'accept': 4, 'reject': 5, 'refuse': 5,
    'decide': 4, 'decision': 4, 'choose': 4, 'select': 4, 'prefer': 4, 'like': 4, 'love': 4,
    'hate': 4, 'want': 4, 'wish': 4, 'hope': 4, 'want': 4, 'need': 4, 'feel': 4, 'think': 4,
    'believe': 4, 'know': 1, 'understand': 3, 'remember': 1, 'forget': 1, 'learn': 3, 'study': 3,
    'teach': 3, 'train': 3, 'training': 3, 'coach': 3, 'coaching': 7, 'mentor': 7,
    'customer': 7, 'customers': 7, 'client': 7, 'clients': 7, 'boss': 7, 'manager': 7, 'colleague': 7,
    'company': 7, 'office': 7, 'business': 7, 'work': 7, 'job': 7, 'staff': 7, 'employee': 7,
    'team': 7, 'department': 7, 'market': 6, 'sale': 6, 'sales': 6, 'price': 6, 'cost': 6,
    'money': 6, 'pay': 6, 'payment': 6, 'bill': 6, 'budget': 6, 'finance': 6, 'financial': 6,
    'income': 6, 'profit': 6, 'tax': 6, 'salary': 6, 'invoice': 6, 'quote': 6, 'quotation': 6,
    'rate': 6, 'fee': 6, 'charge': 6, 'expense': 6, 'revenue': 6, 'refund': 6, 'discount': 6,
    'contract': 7, 'agreement': 7, 'terms': 7, 'clause': 7, 'policy': 7, 'rule': 7, 'procedure': 7,
    'process': 7, 'system': 7, 'software': 7, 'hardware': 7, 'platform': 7, 'database': 7,
    'template': 7, 'spreadsheet': 7, 'sheet': 7, 'table': 7, 'column': 7, 'row': 7, 'format': 7,
    'document': 7, 'documents': 7, 'documentation': 7, 'file': 7, 'files': 7, 'folder': 7,
    'data': 6, 'chart': 6, 'graph': 6, 'figure': 6, 'figures': 6, 'statistics': 6, 'analysis': 6,
    'analyze': 6, 'analyse': 6, 'result': 6, 'results': 6, 'performance': 6, 'target': 6,
    'targets': 6, 'metric': 6, 'metrics': 6, 'kpi': 6, 'trend': 6, 'forecast': 6, 'projection': 6,
    'efficiency': 6, 'quality': 6, 'productivity': 6, 'volume': 6, 'revenue': 6, 'turnover': 6,
    'pricing': 6, 'billing': 6, 'quotation': 6, 'invoice': 6, 'receipt': 6, 'receivable': 6,
    'payable': 6, 'cash': 6, 'currency': 6, 'transaction': 6, 'audit': 6, 'settlement': 6,
    'credit': 6, 'debit': 6, 'purchase': 6, 'bid': 6, 'tender': 6, 'commission': 6, 'bonus': 6,
    'compensation': 6, 'rebate': 6, 'surcharge': 6, 'tariff': 6, 'waiver': 6, 'waive': 6,
    'order': 7, 'booking': 7, 'shipment': 7, 'shipper': 7, 'consignee': 7, 'cargo': 7, 'vessel': 7,
    'carrier': 7, 'forwarder': 7, 'freight': 7, 'container': 7, 'port': 7, 'terminal': 7,
    'customs': 7, 'clearance': 7, 'route': 7, 'transit': 7, 'transport': 7, 'logistics': 7,
    'warehouse': 7, 'warehousing': 7, 'storage': 7, 'stock': 7, 'inventory': 7, 'delivery': 7,
    'supplier': 7, 'vendor': 7, 'procurement': 7, 'ship': 7, 'sail': 7, 'departure': 7,
    'destination': 7, 'origin': 7, 'consignment': 7, 'handling': 7, 'pickup': 7, 'dispatch': 7,
    'packaging': 7, 'package': 7, 'parcel': 7, 'carton': 7, 'manifest': 7, 'marine': 7,
    'hs code': 7, 'cy': 7, 'fcl': 7, 'lcl': 7, 'dg': 7, 'b/l': 7, 'hbl': 7, 'mbl': 7, 'si': 7,
    'edi': 7, 'eta': 7, 'etd': 7, 'atd': 7, 'obd': 7, 'pod': 7, 'pol': 7, 'sop': 7, 'sla': 7,
    'agenda': 7, 'agenda item': 7, 'minutes': 7, 'attendee': 7, 'participant': 7, 'facilitator': 7,
    'moderator': 7, 'panel': 7, 'kickoff': 7, 'standup': 7, 'huddle': 7, 'brainstorm': 3,
    'roundtable': 7, 'briefing': 7, 'debrief': 7, 'recap': 7, 'wrap-up': 7, 'slot': 7,
    'availability': 7, 'invitation': 3, 'reminder': 3, 'webinar': 7, 'whiteboard': 7,
    'screen share': 7, 'dial-in': 7, 'mute': 7, 'unmute': 7, 'headset': 7, 'speaker': 7,
    'takeaway': 7, 'insight': 4, 'objection': 4, 'clarification': 3, 'elaborate': 3,
    'summarize': 3, 'sum up': 8, 'rephrase': 3, 'restate': 3, 'interrupt': 3, 'jump in': 8,
    'circle back': 8, 'come back to': 8, 'park': 3, 'offline': 8, 'off topic': 8, 'standpoint': 4,
    'viewpoint': 4, 'neutral': 4, 'push back': 8, 'raise a question': 8, 'action item': 7,
    'due date': 7, 'dependency': 7, 'blocker': 5, 'escalate': 5, 'escalation': 5, 'root cause': 5,
    'workaround': 5, 'sign-off': 7, 'green light': 8, 'go-ahead': 7, 'asap': 8, 'eod': 2,
    'cob': 2, 'tbd': 8, 'tbc': 8, 'ownership': 7, 'accountability': 7, 'proactive': 4,
    'backup': 7, 'bandwidth': 7, 'onboarding': 7, 'appraisal': 7, 'baseline': 6, 'benchmark': 6,
    'variance': 6, 'projection': 6, 'continuous improvement': 6, 'corrective action': 5,
    'defect': 5, 'deviation': 5, 'rework': 5, 'rectify': 5, 'verification': 3, 'quality control': 6,
    'assign': 3, 'assignment': 7, 'rollout': 7, 'pilot': 7, 'workstream': 7, 'sprint': 7,
    'recruit': 7, 'vacancy': 7, 'roster': 7, 'hiring': 7, 'inquiry': 3, 'query': 3,
    'resolve': 5, 'handoff': 7, 'pre-alert': 7, 'track and trace': 7, 'daily report': 6,
    'action plan': 7, 'next steps': 7, 'follow-up meeting': 7, 'open issue': 5,
    'work closely': 3, 'daily': 2, 'weekly': 2, 'monthly': 2, 'annual': 2, 'yearly': 2,
    'hourly': 2, 'quarter': 2, 'week': 2, 'month': 2, 'year': 2, 'day': 2, 'hour': 2,
    'minute': 2, 'second': 2, 'today': 2, 'tomorrow': 2, 'yesterday': 2, 'tonight': 2,
    'morning': 2, 'afternoon': 2, 'evening': 2, 'night': 2, 'noon': 2,
    'document': 7, 'doc': 7, 'docs': 7, 'paper': 7, 'papers': 7,
}


def classify(r):
    w = r['word'].lower()
    if w in OVERRIDES:
        return OVERRIDES[w]
    if w in PHRASE_OVERRIDES:
        return 8
    if r['cat'] == '商务会议' and (r['pos'] == 'phr.' or ' ' in w or "'" in w):
        return 8
    text = (r['word'] + ' ' + r['cn']).lower()
    scores = {}
    for t in (2, 3, 4, 5, 6, 7):
        s = 0
        for k in W[t]:
            if k in text:
                s += 1
        if s:
            scores[t] = s
    if not scores:
        return 1
    # priority: highest score, ties broken by order 5,6,3,4,2,7
    order = {5: 0, 6: 1, 3: 2, 4: 3, 2: 4, 7: 5}
    return sorted(scores.items(), key=lambda kv: (-kv[1], order[kv[0]]))[0][0]


for r in rows:
    r['week'] = classify(r)

cnt = collections.Counter(r['week'] for r in rows)
print('counts:', dict(sorted(cnt.items())))

out = os.path.join(BASE, 'assign_raw.tsv')
with io.open(out, 'w', encoding='utf-8') as f:
    for r in rows:
        f.write('%d\t%s\t%s\t%s\t%s\tW%d\n' % (r['idx'], r['word'], r['pos'], r['cn'], r['cat'], r['week']))
print('written', out)