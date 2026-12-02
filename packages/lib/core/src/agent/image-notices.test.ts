import { buildImageNotices, createImageDiagCounter } from './utils';

// 用户可见提示: 图片没到模型时必须说出来, 不能静默让用户以为模型看过全部。
describe('buildImageNotices', () => {
    it('没有异常时不产生提示', () => {
        expect(buildImageNotices(createImageDiagCounter())).toEqual([]);
    });

    it('取图失败给出重新发送的提示', () => {
        const notices = buildImageNotices(createImageDiagCounter(), 2);
        expect(notices[0]).toContain('2 张图片未能从 Telegram 取到');
    });

    it('相册只收到一部分时告诉用户怎么补齐', () => {
        const notices = buildImageNotices(createImageDiagCounter(), 0, true);
        expect(notices.join('\n')).toContain('相册');
        expect(notices.join('\n')).toContain('转发');
    });
});
