import { expect, spyOn, test } from "bun:test";
import { OWNER_ID } from "../../support/env";
import { servePolling } from "../../support/polling";

const telegram = servePolling();
const exit = spyOn(process, "exit").mockImplementation((() => {}) as never);
const tick = () => Bun.sleep(20);

test("starts polling, and on SIGTERM finishes the update in hand before it exits", async () => {
    let finishSending = () => {};
    telegram.sending = new Promise<void>((resolve) => (finishSending = resolve));
    const owner = { id: OWNER_ID, is_bot: false, first_name: "Bot Owner" };
    telegram.batches.push([
        {
            update_id: 1,
            message: {
                message_id: 1,
                date: Math.floor(Date.now() / 1000),
                chat: { id: OWNER_ID, type: "private", first_name: "Bot Owner" },
                from: owner,
                text: "!id",
            },
        },
    ]);

    await import("../../../src/main");
    await tick();
    const methods = () => telegram.calls.map((call) => call.method);
    expect(methods()).toContain("sendMessage");
    expect(telegram.calls.find((call) => call.method === "getUpdates")!.payload).toMatchObject({
        allowed_updates: expect.arrayContaining(["message", "chat_member", "callback_query"]),
    });

    process.emit("SIGTERM");
    await Bun.sleep(150);
    expect(exit).not.toHaveBeenCalled();

    finishSending();
    await Bun.sleep(150);
    expect(exit.mock.calls).toEqual([[0]]);
    expect(methods()).not.toContain("deleteWebhook");
});
