#!/usr/bin/env python3
# 用站点真实返回验证 AV 片库 schema。
#
# 用法: python scripts/av-real-data-check.py <filter-index.json> <pick.html>
# 本地网络可能把 13MB 的 filter-index 截断, 所以这里不依赖整个文件能 json.loads:
# 从 "videos":[ 开始按括号层级扫描, 只收集完整的行元素, 再统计。
import json
import re
import sys
from collections import Counter

if len(sys.argv) < 3:
    sys.exit('用法: python scripts/av-real-data-check.py <filter-index.json> <pick.html>')
filter_path = sys.argv[1]
pick_path = sys.argv[2]

raw = open(filter_path, encoding='utf-8', errors='replace').read()

cols_match = re.search(r'"cols":(\[[^\]]*\])', raw)
cols = json.loads(cols_match.group(1)) if cols_match else None
print('filter-index bytes:', len(raw))
print('cols:', cols)

start = raw.find('"videos":[')
if start < 0:
    sys.exit('没有 videos 字段')
pos = raw.index('[', start)
rows = []
i = pos + 1
depth = 0
in_string = False
escape = False
row_start = None
while i < len(raw):
    ch = raw[i]
    if in_string:
        if escape:
            escape = False
        elif ch == '\\':
            escape = True
        elif ch == '"':
            in_string = False
    elif ch == '"':
        in_string = True
    elif ch == '[':
        if depth == 0:
            row_start = i
        depth += 1
    elif ch == ']':
        depth -= 1
        if depth == 0 and row_start is not None:
            rows.append(raw[row_start:i + 1])
            row_start = None
        if depth < 0:
            break
    elif ch == ',' and depth == 0:
        pass
    i += 1
    if row_start is None and depth == 0 and ch == ']':
        # 继续看下一个元素, 直到 videos 数组结束
        pass

parsed = []
for row in rows:
    try:
        parsed.append(json.loads(row))
    except json.JSONDecodeError:
        break

print('完整行元素:', len(parsed))
if not parsed:
    sys.exit('没有完整行')

idx = {name: i for i, name in enumerate(cols)} if cols else {}
video_ids = [r[idx['id']] for r in parsed]
covers = Counter(r[idx['cover']] for r in parsed)
scopes = Counter(r[idx['scope']] for r in parsed)
dates = [r[idx['date']] for r in parsed if isinstance(r[idx['date']], str)]
print('前 3 行:', [str(r)[:160] for r in parsed[:3]])
print('videoId 范围:', min(video_ids), '-', max(video_ids))
print('cover 标记分布:', dict(covers))
print('scope 分布 (0 有码 / 1 无码 / 2 FC2):', dict(scopes))
print('日期范围:', min(dates), '-', max(dates))

pick = open(pick_path, encoding='utf-8', errors='replace').read()
lucky = json.loads(re.search(r'id="lucky-data">([\s\S]*?)</script>', pick).group(1))
lucky_ids = {int(k) for k in lucky['videos']}
hit = lucky_ids & set(video_ids)
print('精选池 id:', len(lucky_ids), '| 命中完整行:', len(hit))
print('结论:', 'schema 可解析, 精选池与片库有交集' if hit else '精选池与这批完整行无交集(可能只是截断范围不在精选池)')
