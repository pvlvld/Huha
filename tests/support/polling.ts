/**
 * Telegram for `src/main.ts`, which polls: every `getUpdates` hands out the next batch, or waits until it is
 * aborted. Replaces the fake of telegram.ts, so a test file uses one of the two.
 */
import { serveTelegram } from "./network";
import { BOT_USER } from "./telegram";
import type { IPayload } from "./telegram";

export interface IPolling {
    /** Answers to `getUpdates`, in turn: a list of updates, or an API error code. */
    batches: (object[] | number)[];
    calls: { method: string; payload: IPayload }[];
    /** `sendMessage` is answered only after this. */
    sending: Promise<unknown>;
}

export function servePolling(): IPolling {
    const polling: IPolling = { batches: [], calls: [], sending: Promise.resolve() };
    const ok = (result: unknown) => Response.json({ ok: true, result });

    serveTelegram(async (url, init) => {
        const method = url.slice(url.lastIndexOf("/") + 1);
        const body = init?.body ? await new Response(init.body).text() : "";
        polling.calls.push({ method, payload: body ? JSON.parse(body) : {} });

        if (method === "getMe") return ok(BOT_USER);
        if (method === "sendMessage") {
            await polling.sending;
            return ok({ message_id: 1 });
        }
        if (method !== "getUpdates") return ok(true);

        const batch = polling.batches.shift();
        if (typeof batch === "number")
            return Response.json({ ok: false, error_code: batch, description: "Conflict" });
        if (batch) return ok(batch);
        return new Promise<Response>((_, reject) =>
            init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
        );
    });
    return polling;
}
