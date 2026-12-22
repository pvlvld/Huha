/**
 * Values are shared, never copied: nobody may change what they get or give. Lifetimes are in seconds,
 * 0 keeps a value until it is deleted.
 */
export class TtlCache<V> {
    private items = new Map<number, { value: V; expires: number }>();

    constructor(private ttl = 0) {
        // Entries also expire on read. This only frees the ones nobody asks for again.
        setInterval(() => {
            for (const key of this.items.keys()) this.get(key);
        }, 600_000).unref();
    }

    get(key: number | bigint): V | undefined {
        const id = Number(key);
        const item = this.items.get(id);
        if (item && item.expires && item.expires <= Date.now()) {
            this.items.delete(id);
            return undefined;
        }
        return item?.value;
    }

    set(key: number | bigint, value: V, ttl = this.ttl) {
        this.items.set(Number(key), { value, expires: ttl && Date.now() + ttl * 1000 });
    }

    delete(key: number | bigint) {
        this.items.delete(Number(key));
    }

    clear() {
        this.items.clear();
    }
}

/** Calls made while one for the same key is running get its result. A failure is not kept. */
export function shareRunning<K, V>() {
    const running = new Map<K, Promise<V>>();
    return (key: K, job: () => Promise<V>): Promise<V> => {
        let result = running.get(key);
        if (!result) running.set(key, (result = job().finally(() => running.delete(key))));
        return result;
    };
}
