// 跑真实 MessageSender，把发往 Telegram 的请求抓在本地假 API 上。
// 目的：确认「URL 直发」和「先下载再上传」两种封面的实际请求体里都带了 has_spoiler。
//
// 用法（在 packages/lib/core 下）:
//   ../../../node_modules/.bin/tsx scripts/av-spoiler-check.ts
import type { AddressInfo } from 'node:net';
import http from 'node:http';
import { ENV } from '../src/config';
import { ConfigMerger } from '../src/config/merger';
import { MessageSender } from '../src/telegram/sender';

const COVER = 'https://static.javranking.cc/video/cover/22.webp';

interface Captured {
    contentType: string;
    body: Buffer;
}

function startFakeTelegram(): Promise<{ port: number; requests: Captured[]; close: () => void }> {
    const requests: Captured[] = [];
    const server = http.createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', chunk => chunks.push(Buffer.from(chunk)));
        req.on('end', () => {
            requests.push({
                contentType: req.headers['content-type'] || '',
                body: Buffer.concat(chunks),
            });
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ ok: true, result: { message_id: requests.length } }));
        });
    });
    return new Promise((resolve) => {
        server.listen(0, '127.0.0.1', () => {
            resolve({
                port: (server.address() as AddressInfo).port,
                requests,
                close: () => server.close(),
            });
        });
    });
}

function describe(captured: Captured): string {
    const lines: string[] = [];
    const isMultipart = captured.contentType.startsWith('multipart/form-data');
    lines.push(`content-type: ${captured.contentType}`);
    if (!isMultipart) {
        const params = JSON.parse(captured.body.toString('utf8'));
        lines.push(`photo: ${typeof params.photo === 'string' ? `${params.photo} (string/URL)` : '<non-string>'}`);
        lines.push(`has_spoiler: ${JSON.stringify(params.has_spoiler)}`);
        lines.push(`caption: ${JSON.stringify(params.caption)}`);
        return lines.join('\n    ');
    }
    const boundary = captured.contentType.split('boundary=')[1];
    // latin1 保证一个字符对应一个原始字节, 二进制图片不会被 UTF-8 解码改写。
    const parts = captured.body.toString('latin1').split(`--${boundary}`);
    for (const part of parts) {
        const name = /name="([^"]+)"/.exec(part)?.[1];
        if (!name) {
            continue;
        }
        const filename = /filename="([^"]*)"/.exec(part)?.[1];
        const type = /Content-Type: ([^\r\n]+)/i.exec(part)?.[1];
        const value = part.split('\r\n\r\n')[1]?.replace(/\r\n$/, '') ?? '';
        if (name === 'photo') {
            lines.push(`photo: filename=${filename ?? '-'} type=${type ?? '-'} bytes=${Buffer.byteLength(value, 'latin1')}`);
        } else {
            // 文本字段按 UTF-8 还原; photo 的字节数仍按 latin1 原样计算。
            lines.push(`${name}: ${JSON.stringify(Buffer.from(value, 'latin1').toString('utf8'))}`);
        }
    }
    return lines.join('\n    ');
}

const fake = await startFakeTelegram();
ENV.TELEGRAM_API_DOMAIN = `http://127.0.0.1:${fake.port}`;

// 只构造发送所需的字段；其余上下文与本检查无关。
const sender = new MessageSender('42:TEST', {
    chat_id: 1,
    chat_type: 'private',
} as any);

console.log(`fake telegram: http://127.0.0.1:${fake.port}`);
console.log(`ENV.AV_SPOILER 默认值: ${JSON.stringify(ENV.AV_SPOILER)}`);

// 环境变量只认小写 "true"; 这里把常见写法过一遍, 方便对照线上 env。
const probe: any = { AV_SPOILER: true };
const parsed = ['true', 'false', 'True', '1', 'yes', ''].map((raw) => {
    ConfigMerger.merge(probe, { AV_SPOILER: raw });
    return `${JSON.stringify(raw)} -> ${probe.AV_SPOILER}`;
});
console.log(`AV_SPOILER 解析: ${parsed.join(' | ')}`);

await sender.sendPhoto(COVER, { caption: 'URL 直发', parseMode: 'HTML', hasSpoiler: true });

const coverResp = await fetch(COVER);
const cover = await coverResp.blob();
console.log(`cover: HTTP ${coverResp.status} ${cover.type} ${cover.size} bytes`);
await sender.sendPhoto(cover, { caption: '下载后上传', parseMode: 'HTML', hasSpoiler: true });

fake.requests.forEach((captured, i) => {
    console.log(`\n[${i + 1}] ${captured.contentType.startsWith('multipart/form-data') ? 'multipart 上传' : 'JSON 直发'}`);
    console.log(`    ${describe(captured)}`);
});

fake.close();
