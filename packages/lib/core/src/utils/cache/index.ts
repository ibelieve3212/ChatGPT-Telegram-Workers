/**
 * A simple cache implementation.
 * 主要作用
 *  1. 防止本地部署使用base64图片时，重复请求相同的图片
 *  2. 上传图片telegraph后又使用base64图片时，重复请求相同的图片
 */
export class Cache<T> {
    private readonly maxItems: number;
    private readonly maxAge: number;
    private readonly cache: Record<string, { value: T; time: number }>;

    constructor() {
        this.maxItems = 10;
        this.maxAge = 1000 * 60 * 60;
        // 用无原型的对象: 普通 {} 上存 __proto__ / constructor / toString 这类 key
        // 会污染原型链(写入被吞掉、读取返回原型对象), 表现为"命中了缓存"却是垃圾数据。
        this.cache = Object.create(null);
        this.set = this.set.bind(this);
        this.get = this.get.bind(this);
    }

    set(key: string, value: T) {
        // 先写入再 trim: 若先 trim, 检查的是"写入前的长度",
        // 只有超过 maxItems 才淘汰, 结果是实际能存 maxItems + 1 条。
        this.cache[key] = {
            value,
            time: Date.now(),
        };
        this.trim();
    }

    get(key: string): T | undefined | null {
        this.trim();
        return this.cache[key]?.value;
    }

    private trim() {
        let keys = Object.keys(this.cache);
        for (const key of keys) {
            if (Date.now() - this.cache[key].time > this.maxAge) {
                delete this.cache[key];
            }
        }
        keys = Object.keys(this.cache);
        if (keys.length > this.maxItems) {
            keys.sort((a, b) => this.cache[a].time - this.cache[b].time);
            for (let i = 0; i < keys.length - this.maxItems; i++) {
                delete this.cache[keys[i]];
            }
        }
    }
}
