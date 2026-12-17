export type EditIntent = 'edit' | 'chat' | 'skip' | 'clarify';

export function reaction(text: string): boolean {
    return !text.trim() || /^[哈嘿呵草6牛赞绝好顶啊哦哇笑死了\p{Extended_Pictographic}\p{Emoji_Modifier}\s!！~～.。\uFE0F\u200D]+$/u.test(text);
}

const discussion = /<\/?draw|`|协议|示例|代码|提示词|怎么|如何|什么模型|能否解释|不要|别给|不用|不想画|为什么|教程|原理|指令|这句话|绘画(?:原理|教程|代码)|(?:能|会)画(?:图)?[吗么]/i;
const prefix = /^(?:(?:谁能|有没有人能|请问|能不能|可以|能|麻烦|请|再|帮我|给我|帮忙|帮|来|把这张图|把它|给它|给他|给她)[，,\s]*)*/u;

// 付费编辑只接受完整的「动作 + 可识别目标」请求。无法确认的目标先追问。
const editAction = /加上|加入|加|去掉|删掉|移除|换成|换个|换为|修改|改成|改为|变成|调成|调整为|画成|重画|重绘|重新画|改图|放大|缩小|裁剪|涂成|戴上/u;
const subject = /^(?:背景|风格|颜色|头发|衣服)$/u;
const acceptsFrontObject = /^(?:去掉|删掉|移除|加上|戴上)$/u;
const objectTarget = /^(?:(?:左上|右上|左下|右下)(?:角)?|左边|右边|中间|画面中|图中|背景中|脸上|头上)?(?:的)?(?:一|两|几|点|些)?(?:个|副|只|件|顶|层|条|对|颗|朵|张|行|道|块)?(?:黑色|白色|红色|蓝色|金色|透明|半透明|圆形|大|小)?(?:的)?(?:墨镜|眼镜|帽子|水印|滤镜|背景|文字|字幕|边框|阴影|光晕|笑容|胡子|围巾|项链|蝴蝶结|耳环|翅膀|猫|狗|花|星星|太阳|月亮|路人|标志|logo)$/iu;
const appearanceTarget = /^(?:(?:深|浅|亮|暗|淡|纯|天|海|酒|粉)?(?:黑|白|红|蓝|绿|紫|黄|灰|橙|粉|金|银|棕|青)色?|黑白|透明|彩色|(?:水彩|油画|素描|动漫|漫画|卡通|写实|复古|像素|赛博朋克|国画|水墨|手绘|极简|二次元|3D)(?:风格|风)?)(?:的?背景)?$/iu;
const measurement = /^(?:[一二两三四五六七八九十]|\d+(?:\.\d+)?)(?:倍|%|像素)$|^\d+[x×:]\d+$/iu;

export function classifyEditIntent(text: string): EditIntent {
    if (reaction(text)) return 'skip';
    if (discussion.test(text)) return 'chat';
    const request = text.trim().replace(prefix, '');
    // 先排除没有问号的耗时、费用、后果询问和成图评价。动作词本身不授权付费。
    const question = /[?？]|什么|哪[种个里]|为何|是不是|有没有|多久|多长时间|多少|几[分秒小时天]|会不会|能不能|可不可以|是否|有何|会怎样|[吗么呢][。！!]*$/;
    const comment = /反而|显得|看起来|感觉|效果|好看|不错|挺好|很[真假棒]|真棒|更[像有好]|失真|之后|以后|之前|后的|前的|用了|是用|(?:加上?|修改|换成?|改成?|去掉|调整|重画|重绘)[了过]/;
    const discussionOfChange = /不如|比原图|没必要|不必|没用|不需要|不想|不该|不合适|没那么|不太|有啥|为啥|干嘛|有什么用|有用吗|收费|免费|要钱|付费|费用|价格|成本|扣费|扣钱|扣额度|划算|值不值|[不没]$/u;
    if (question.test(text) || comment.test(request) || discussionOfChange.test(request) || /^加(?:油|入群|好友|班|群|钱|个?微信)/.test(request)) return 'chat';
    if (/^(?:改|改图|修改|重画|重绘|调整|换|弄|优化|美化)(?:一下|下|一张|一版|一点)?[吧啊吗？?。！!～~]*$/.test(request)) return 'clarify';
    // 不跨分句寻找动作。多个实质分句不能拼成一次付费指令。
    const clauses = request.split(/[，,。；;！!、：\r\n]+/u).map(part => part.trim()).filter(Boolean);
    if (clauses.length !== 1) return 'chat';
    const clause = clauses[0];
    const action = editAction.exec(clause);
    if (!action) return 'chat';
    const verb = action[0];
    const before = clause.slice(0, action.index).trim();
    // 动作前只能是已知主语或「把 + 明确宾语」，不能吞掉否定词或其他谓语。
    const front = before.startsWith('把') ? before.slice(1).trim() : '';
    if (before && !subject.test(before) && !(front && (objectTarget.test(front) || subject.test(front)))) return 'chat';
    const target = clause.slice(action.index + verb.length).replace(/[～~吧\s]+$/u, '').trim();
    // 「把水印去掉」和「去掉水印」共用目标校验；「把背景换成」仍缺少新目标。
    if (!target && front && acceptsFrontObject.test(verb) && objectTarget.test(front)) return 'edit';
    if (/^(?:的|后|前|得|完|起来|上去|会|要多久)|[了过]$/.test(target)) return 'chat';
    if (!target || /^(?:一下|下|一点|这个|那个|这张图|图片|一?[个副只件顶层])$/.test(target)) return 'clarify';
    // 只接受有明确目标的祈使结构；无法区分描述和指令时先追问。
    if (/[，,。；;]|(?:需要|耗时|花费|可能|应该|容易|好像|好似|太|比较|觉得|显然|很|挺|更|会|真是)/.test(target)) return 'chat';
    if (/^(?:放大|缩小|裁剪)$/.test(verb)) return measurement.test(target) ? 'edit' : 'clarify';
    return objectTarget.test(target) || appearanceTarget.test(target) ? 'edit' : 'clarify';
}

export function wantsDrawing(text: string): boolean {
    if (discussion.test(text)) return false;
    const request = text.trim().replace(prefix, '');
    return /^(?:(?:谁能|有没有人能|有谁能|有人能)?\s*)?(?:画(?!质|面|风|家|的|得|法)|绘制|生成(?:一张|一幅|图)|生图|做(?:一张|个图)|一张.{1,60}图|draw\s|generate (?:an? )?image).+/i.test(request);
}
