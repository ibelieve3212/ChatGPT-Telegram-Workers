// Preload for the already bundled production app. No Telegram/model traffic is permitted.
const assert = require('node:assert/strict');
const { setTimeout: sleep } = require('node:timers/promises');
const opts = JSON.parse(process.env.CTG_TEST_CASE);
const realNow = Date.now;
let shift = opts.shift * 1000;
Date.now = () => realNow() + shift;
let maintenance;
const interval = global.setInterval;
global.setInterval = (fn, ms, ...args) => {
    if (ms === 300000) maintenance = fn;
    return interval(fn, ms, ...args);
};
const chat = { id: -10090, type: 'supergroup', title: 'fixture' };
const from = { id: 10, first_name: 'offline', is_bot: false };
const make = (i, text) => ({ update_id: i, message: { message_id: i, chat, from, text, date: Math.floor(Date.now()/1000) } });
let polls = 0;
const messages = [];
const ok = result => Response.json({ ok: true, result });
const fail = msg => { console.error('FAIL', msg); process.exit(2); };
global.fetch = async (url, init) => {
    const endpoint = String(url).split('/').at(-1);
    if (opts.init || !String(url).startsWith('https://tg.invalid/bot42:offline/')) fail('unexpected network attempt: ' + endpoint);
    const body = JSON.parse(init?.body ?? '{}');
    switch (endpoint) {
        case 'getMe': return ok({ id: 42, is_bot: true, username: 'fixturebot', first_name: 'bot' });
        case 'deleteWebhook': return ok(true);
        case 'getChatAdministrators': return ok([{ status: 'creator', user: from }]);
        case 'sendMessage': {
            messages.push(body.text);
            return ok({ chat, message_id: 9000 + opts.id, text: body.text, date: Math.floor(Date.now()/1000) });
        }
        case 'getUpdates': {
            if (++polls === 1) {
                if (typeof maintenance !== 'function') fail('missing 5-minute timer');
                if (opts.tick) {
                    shift += 360000;
                    maintenance(); // advance a simulated clock; execute the real callback
                    await sleep(120);
                }
                const batch = [make(opts.id, opts.command)];
                if (opts.duplicate) batch.unshift(make(99, '.闭嘴'));
                return ok(batch);
            }
            if (body.offset !== opts.id + 1) fail('incorrect next offset');
            for (let i = 0; !messages.length && i < 150; i++) await sleep(20);
            await sleep(180);
            try {
                assert.equal(messages.length, 1);
                for (const term of opts.expect) assert.ok(messages[0].includes(term), `missing ${term}: ${messages[0]}`);
            } catch (e) { fail(e.message + ' replies=' + JSON.stringify(messages)); }
            console.log('PASS polling', opts.id, opts.command, 'one reply:', opts.expect.join(' | '));
            process.exit(0);
        }
        default: fail('unexpected API ' + endpoint);
    }
};
