import type { AvLibrary } from './av/types';
import { isHelpWord, parseArgs } from './av/pick';
import { normalizeCommandHead } from './index';
import { matchesCommand } from './parse';

describe('命令名繁转简', () => {
    it('中文命令名认繁体', () => {
        expect(normalizeCommandHead('.生圖')).toBe('.生图');
        expect(normalizeCommandHead('/生圖 一隻貓')).toBe('/生图 一隻貓');
    });

    it('转换后能命中命令表', () => {
        for (const [typed, registered] of [['.生圖', '.生图'], ['.生圖 猫', '.生图']] as const) {
            const normalized = normalizeCommandHead(typed);
            expect(`${typed} -> ${matchesCommand(normalized, registered)}`).toBe(`${typed} -> true`);
        }
    });

    it('正文不转: 参数里的繁体原样进业务层', () => {
        expect(normalizeCommandHead('/chat 這是繁體正文')).toBe('/chat 這是繁體正文');
        expect(normalizeCommandHead('繁體字開頭但不是命令')).toBe('繁體字開頭但不是命令');
    });

    it('ascii 命令与参数不受影响', () => {
        expect(normalizeCommandHead('/img a photo')).toBe('/img a photo');
        expect(normalizeCommandHead('.av SSIS-698')).toBe('.av SSIS-698');
    });
});

function library(): AvLibrary {
    const categories = new Map([
        [1, { id: 1, name: '巨乳' }],
        [2, { id: 2, name: '中出' }],
    ]);
    return { videos: [], categories, years: [2024], luckyIds: new Set(), durations: new Map() };
}

describe('av 命令词全部走繁转简', () => {
    const lib = library();

    it('reroll 词', () => {
        for (const word of ['換一個', '換一部', '換個', '再來一個', '下一個', '重來', '再抽一個']) {
            expect(`${word}:${parseArgs([word], lib).reroll}`).toBe(`${word}:true`);
        }
    });

    it('范围词', () => {
        expect(parseArgs(['無碼'], lib).scope).toBe('uncensored');
        expect(parseArgs(['有碼'], lib).scope).toBe('censored');
        expect(parseArgs(['騎兵'], lib).scope).toBe('censored');
        expect(parseArgs(['步兵'], lib).scope).toBe('uncensored');
        expect(parseArgs(['馬賽克'], lib).scope).toBe('censored');
        expect(parseArgs(['無修正'], lib).scope).toBe('uncensored');
    });

    it('忽略词与帮助词', () => {
        expect(parseArgs(['隨便'], lib).unknown).toEqual([]);
        expect(parseArgs(['隨機'], lib).unknown).toEqual([]);
        expect(isHelpWord('幫助')).toBe(true);
        expect(isHelpWord('說明')).toBe(false);
    });

    it('繁体连写仍能切开', () => {
        expect(parseArgs(['相澤南換一個'], lib)).toMatchObject({ reroll: true, unknown: ['相澤南'] });
    });
});
