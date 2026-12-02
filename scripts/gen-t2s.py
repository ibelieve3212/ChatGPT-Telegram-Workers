#!/usr/bin/env python3
# 重新生成 packages/lib/core/src/telegram/command/av/t2s.ts。
#
# 数据源(OpenCC, Apache-2.0):
#   TSCharacters.txt          繁体 -> 简体(多候选取主候选)
#   JPShinjitaiCharacters.txt 日本新字体 -> 繁体(两跳合并成 新字体 -> 简体)
#
# 用法:
#   python scripts/gen-t2s.py                    # 自动从 GitHub raw 拉两个字典(需网络)
#   python scripts/gen-t2s.py <字典目录>          # 用本地已下载的两个 txt(便于离线重跑)
import io
import os
import sys
import urllib.request

BASE = 'https://raw.githubusercontent.com/BYVoid/OpenCC/master/data/dictionary'
OUT = 'packages/lib/core/src/telegram/command/av/t2s.ts'


def load(path):
    out = {}
    for line in io.open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        if not line or line.startswith('#'):
            continue
        key, _, values = line.partition('\t')
        value = values.split(' ')[0].strip()
        if len(key) == 1 and value:
            out[key] = value
    return out


def esc(ch):
    cp = ord(ch)
    if cp > 0xFFFF:
        return chr(92) + ('u{%X}' % cp)
    if ch in (chr(39), chr(92)):
        return chr(92) + ch
    return ch


def main():
    if len(sys.argv) > 1:
        directory = sys.argv[1]
        ts = load(os.path.join(directory, 'TSCharacters.txt'))
        jp = load(os.path.join(directory, 'JPShinjitaiCharacters.txt'))
    else:
        ts = load(urllib.request.urlopen(BASE + '/TSCharacters.txt'))
        jp = load(urllib.request.urlopen(BASE + '/JPShinjitaiCharacters.txt'))

    pairs = {}
    for trad, simp in ts.items():
        if len(simp) == 1 and trad != simp:
            pairs[trad] = simp
    jp_added = 0
    for shinjitai, trad in jp.items():
        if len(trad) != 1 or shinjitai == trad:
            continue
        simp = pairs.get(trad, trad)
        if len(simp) == 1 and simp != shinjitai and shinjitai not in pairs:
            pairs[shinjitai] = simp
            jp_added += 1

    Q = chr(39)  # 单引号: 仓库 lint 要求 style/quotes 用单引号
    entries = ['    %s%s%s: %s%s%s,' % (Q, esc(t), Q, Q, esc(s), Q)
               for t, s in sorted(pairs.items(), key=lambda x: ord(x[0]))]
    body = chr(10).join(entries)  # 每行自带尾逗号
    nl = chr(10)
    deli = chr(39) + chr(39)
    template = nl.join([
        '// 繁/新字体→简字映射, 由 scripts/gen-t2s.py 生成, 勿手改。',
        '// 数据源(均 BYVoid/OpenCC, Apache-2.0):',
        '//   TSCharacters.txt      —— 繁体 -> 简体(多候选取主候选)',
        '//   JPShinjitaiCharacters —— 日本新字体 -> 繁体, 两跳合并成 新字体 -> 简体',
        '// 背景: 数据源是 javranking 的 zh-hans 简体索引, 演员名/题材以简体为主, 假名原样保留;',
        '// 用户输入的繁体(相澤南)或新字体(沢井美空)逐字不同, includes 匹配不上, 查询前必须归一化。',
        '',
        'const T2S_TABLE: Record<string, string> = {',
        '%s',
        '};',
        '',
        '/** 把文本里繁体/日本新字体替换成简体; 简体/日文假名/ASCII 原样保留。 */',
        'export function toSimplified(text: string): string {',
        '    let changed = false;',
        '    let out = %s;' % deli,
        '    for (const char of text) {',
        '        const mapped = T2S_TABLE[char];',
        '        if (mapped) {',
        '            out += mapped;',
        '            changed = true;',
        '        } else {',
        '            out += char;',
        '        }',
        '    }',
        '    return changed ? out : text;',
        '}',
        '',
    ])
    io.open(OUT, 'w', encoding='utf-8').write(template % body)
    print('ts:', len(ts), '| jap added:', jp_added, '| total:', len(pairs), '->', OUT)


if __name__ == '__main__':
    main()