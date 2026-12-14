function evaluateExpression(expr: string, localData: any): undefined | any {
    if (expr === '.') {
        return localData['.'] ?? localData;
    }
    try {
        return expr.split('.').reduce((value, key) => {
            if (key.includes('[') && key.includes(']')) {
                const [arrayKey, indexStr] = key.split('[');
                const indexExpr = indexStr.slice(0, -1); // 移除最后的 ']'
                let index = Number.parseInt(indexExpr, 10);
                if (Number.isNaN(index)) {
                    index = evaluateExpression(indexExpr, localData);
                }
                return value?.[arrayKey]?.[index];
            }
            return value?.[key];
        }, localData);
    } catch (error) {
        console.error(`Error evaluating expression: ${expr}`, error);
        return undefined;
    }
}

// 标签扫描: 支持同类型嵌套(以前用非贪婪正则会匹配到第一个同名闭合标签,
// 导致 each 套 each / if 套 if 时内层被原样输出)。
const TAG_RE = /\{\{(#[^{}]*|\/[^{}]*|[\w.[\]]+)\}\}/g;

interface Tag {
    kind: 'each' | 'if' | 'else' | 'end' | 'var';
    alias?: string;
    // each: 变量名与数组表达式; if: 条件表达式; var: 表达式
    name?: string;
    expr?: string;
    start: number;
    end: number;
}

function scanTags(template: string): Tag[] {
    const tags: Tag[] = [];
    TAG_RE.lastIndex = 0;
    for (;;) {
        const match = TAG_RE.exec(template);
        if (match === null) {
            break;
        }
        const raw = match[0];
        const inner = match[1].trim();
        const start = match.index;
        const end = start + raw.length;

        if (inner.startsWith('#each')) {
            // #each[:alias] name in expr
            const rest = inner.slice('#each'.length);
            const aliasMatch = rest.match(/^:(\w+)/);
            const alias = aliasMatch ? aliasMatch[1] : undefined;
            const body = (aliasMatch ? rest.slice(aliasMatch[0].length) : rest).trim();
            const inMatch = body.match(/^(\w+)\s+in\s+([\w.[\]]+)$/);
            if (inMatch) {
                tags.push({ kind: 'each', alias, name: inMatch[1], expr: inMatch[2], start, end });
            }
        } else if (inner.startsWith('#if')) {
            const rest = inner.slice('#if'.length);
            const aliasMatch = rest.match(/^:(\w+)/);
            const alias = aliasMatch ? aliasMatch[1] : undefined;
            const expr = (aliasMatch ? rest.slice(aliasMatch[0].length) : rest).trim();
            if (expr) {
                tags.push({ kind: 'if', alias, expr, start, end });
            }
        } else if (inner.startsWith('#else')) {
            const rest = inner.slice('#else'.length);
            const aliasMatch = rest.match(/^:(\w+)/);
            tags.push({ kind: 'else', alias: aliasMatch ? aliasMatch[1] : undefined, start, end });
        } else if (inner.startsWith('/')) {
            const rest = inner.slice(1);
            const aliasMatch = rest.match(/^:(\w+)/);
            const name = (aliasMatch ? rest.slice(aliasMatch[0].length) : rest).trim();
            if (name === 'each' || name === 'if') {
                tags.push({ kind: 'end', name, alias: aliasMatch ? aliasMatch[1] : undefined, start, end });
            }
        } else {
            tags.push({ kind: 'var', expr: inner, start, end });
        }
    }
    return tags;
}

// 找到与 tags[index] 配对的闭合标签下标(考虑同类型嵌套), 返回 [闭合下标, else 下标|null]
function findClosing(tags: Tag[], index: number): [number, number | null] {
    const open = tags[index];
    const openKind = open.kind as 'each' | 'if';
    let depth = 0;
    let elseIndex: number | null = null;
    for (let i = index + 1; i < tags.length; i++) {
        const tag = tags[i];
        if (tag.kind === openKind && tag.alias === open.alias) {
            depth++;
        } else if (tag.kind === 'end' && tag.name === openKind && tag.alias === open.alias) {
            if (depth === 0) {
                return [i, elseIndex];
            }
            depth--;
        } else if (tag.kind === 'else' && depth === 0 && elseIndex === null) {
            elseIndex = i;
        }
    }
    return [-1, elseIndex];
}

export function interpolate(template: string, data: any, formatter?: (value: any) => string): string {
    const format = (value: any): string => {
        if (value === undefined) {
            return undefined as any;
        }
        if (formatter) {
            return formatter(value);
        }
        // 对象直接 String() 会变成 "[object Object]", 对模板作者毫无用处。
        if (value !== null && typeof value === 'object') {
            try {
                return JSON.stringify(value);
            } catch {
                return String(value);
            }
        }
        return String(value);
    };

    const renderRange = (text: string, from: number, to: number, localData: any): string => {
        const tags = scanTags(text).filter(tag => tag.start >= from && tag.end <= to);
        let out = '';
        let cursor = from;
        for (let i = 0; i < tags.length; i++) {
            const tag = tags[i];
            if (tag.start < cursor) {
                continue; // 已被外层处理
            }
            if (tag.kind === 'var') {
                out += text.slice(cursor, tag.start);
                const value = evaluateExpression(tag.expr!, localData);
                out += value === undefined ? `{{${tag.expr}}}` : format(value);
                cursor = tag.end;
                continue;
            }
            if (tag.kind === 'each' || tag.kind === 'if') {
                const [closeIndex, elseIndex] = findClosing(tags, i);
                if (closeIndex < 0) {
                    // 未闭合: 原样保留, 不吞内容
                    continue;
                }
                out += text.slice(cursor, tag.start);
                const closeTag = tags[closeIndex];
                const elseTag = elseIndex === null ? null : tags[elseIndex];
                const trueStart = tag.end;
                const trueEnd = elseTag ? elseTag.start : closeTag.start;
                const falseStart = elseTag ? elseTag.end : closeTag.start;
                const falseEnd = closeTag.start;

                if (tag.kind === 'each') {
                    const array = evaluateExpression(tag.expr!, localData);
                    if (!Array.isArray(array)) {
                        if (array !== undefined && array !== null) {
                            console.warn(`Expression "${tag.expr}" did not evaluate to an array`);
                        }
                    } else {
                        for (const item of array) {
                            const itemData = { ...localData, [tag.name!]: item, '.': item };
                            out += renderRange(text, trueStart, trueEnd, itemData);
                        }
                    }
                } else {
                    const result = evaluateExpression(tag.expr!, localData);
                    out += result
                        ? renderRange(text, trueStart, trueEnd, localData)
                        : (elseTag ? renderRange(text, falseStart, falseEnd, localData) : '');
                }
                cursor = closeTag.end;
                i = closeIndex;
                continue;
            }
            // else / end 由外层处理
        }
        out += text.slice(cursor, to);
        return out;
    };

    return renderRange(template, 0, template.length, data);
}
