export type CompanionOutput = { kind: 'skip' } | { kind: 'text'; text: string; invalid?: boolean }
    | { kind: 'draw'; text: string; prompt: string; refs: number[] };

// Keep original offsets even for surrogate pairs and unclosed code fences.
function maskCode(raw: string): string {
    return raw.replace(/(`+|~{3,})[\s\S]*?(?:\1(?!`)|$)/g, code => code.replace(/[^\n]/g, '#'));
}

export function parseCompanionOutput(raw: string): CompanionOutput {
    const text = raw.trim();
    if (text === '[SKIP]') return { kind: 'skip' };
    const masked = maskCode(raw);
    const tags = [...masked.matchAll(/<\/?draw/gi)];
    if (!tags.length) return { kind: 'text', text };
    const reject = (): CompanionOutput => {
        const clean = raw.replace(/<\/?draw[^<>\n]*(?:>|(?=[<\n]|$))|\[SKIP\]/gi,
            (tag, offset) => masked[offset] === '#' ? tag : '');
        return { kind: 'text', text: clean.trim(), invalid: true };
    };
    if (tags.length !== 2 || masked.includes('[SKIP]')) return reject();
    const start = tags[0].index!;
    if (start && raw[start - 1] !== '\n') return reject();
    const match = raw.slice(start).match(/^<draw(?: refs="([1-9]\d*(?:,[1-9]\d*){0,3})")?>([^\r\n]*)<\/draw>\s*$/);
    if (!match) return reject();
    const refs = match[1]?.split(',').map(Number) ?? [];
    const prompt = match[2].trim();
    if (!refs.every(Number.isSafeInteger) || new Set(refs).size !== refs.length || prompt.length < 2 || prompt.length > 1500) return reject();
    return { kind: 'draw', prompt, refs, text: raw.slice(0, start).trim() };
}
