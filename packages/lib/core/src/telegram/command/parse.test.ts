import { matchesCommand, parseCommand } from './parse';

// 命令解析是分发的第一步: 切错了命令名/参数, 后面全错。
// 特别关注 @后缀、空白边界、点号别名。

describe('matchesCommand', () => {
    it('完全相等', () => {
        expect(matchesCommand('/clear', '/clear')).toBe(true);
    });

    it('命令后跟空格 + 参数', () => {
        expect(matchesCommand('/clear 3', '/clear')).toBe(true);
    });

    it('命令后跟换行', () => {
        expect(matchesCommand('/clear\n3', '/clear')).toBe(true);
    });

    it('命令后跟制表符', () => {
        expect(matchesCommand('/clear\t3', '/clear')).toBe(true);
    });

    it('只是前缀但不是命令边界', () => {
        // /clearxyz 不是 /clear 命令
        expect(matchesCommand('/clearxyz', '/clear')).toBe(false);
    });

    it('点号别名', () => {
        expect(matchesCommand('.生图 一只猫', '.生图')).toBe(true);
        expect(matchesCommand('.生图一只猫', '.生图')).toBe(false);
    });
});

describe('parseCommand', () => {
    it('斜杠命令无参数', () => {
        expect(parseCommand('/clear')).toEqual({ command: '/clear', suffix: undefined, args: '' });
    });

    it('斜杠命令带参数', () => {
        expect(parseCommand('/clear 3')).toEqual({ command: '/clear', suffix: undefined, args: '3' });
    });

    it('多词参数完整保留', () => {
        expect(parseCommand('/img 一只 在月光下的 猫')).toEqual({
            command: '/img',
            suffix: undefined,
            args: '一只 在月光下的 猫',
        });
    });

    it('@后缀被拆出', () => {
        expect(parseCommand('/clear@my_bot')).toEqual({ command: '/clear', suffix: 'my_bot', args: '' });
    });

    it('@后缀 + 参数', () => {
        expect(parseCommand('/clear@my_bot 3')).toEqual({ command: '/clear', suffix: 'my_bot', args: '3' });
    });

    it('点号别名', () => {
        expect(parseCommand('.生图 一只猫')).toEqual({ command: '.生图', suffix: undefined, args: '一只猫' });
    });

    it('点号别名带 @', () => {
        expect(parseCommand('.av@my_bot')).toEqual({ command: '.av', suffix: 'my_bot', args: '' });
    });

    it('不是命令的普通文本返回 null', () => {
        expect(parseCommand('你好')).toBeNull();
        expect(parseCommand('生图 一只猫')).toBeNull();
        expect(parseCommand('clear')).toBeNull();
    });

    it('前导空白被忽略', () => {
        expect(parseCommand('   /clear  ')).toEqual({ command: '/clear', suffix: undefined, args: '' });
    });

    it('命令中间有空白时只取第一段', () => {
        expect(parseCommand('/clear  @bot  extra')).toEqual({
            command: '/clear',
            suffix: undefined,
            args: '@bot  extra',
        });
    });

    it('空字符串返回 null', () => {
        expect(parseCommand('')).toBeNull();
    });

    it('只有斜杠返回 null', () => {
        expect(parseCommand('/')).toBeNull();
    });

    it('只有点号返回 null', () => {
        expect(parseCommand('.')).toBeNull();
    });
});
