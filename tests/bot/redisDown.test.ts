import { expect, spyOn, test } from "bun:test";
import redis from "../../src/infra/redis";
import { createUser, sendMessage, telegram } from "../support/bot";
import { stubHttp } from "../support/network";
import { chatWith, isDeleted, UKRAINIAN } from "./text/helpers";

const DOWN = () => Promise.reject(new Error("Connection is closed."));

test("without Redis slow mode lets messages pass, and CAS still runs", async () => {
    const logged = spyOn(console, "error").mockImplementation(() => {});
    const set = spyOn(redis, "set").mockImplementation(DOWN);
    stubHttp("https://api.cas.chat/", () => Response.json({ ok: true, result: { reasons: [1] } }));
    const group = await chatWith({ slow_mode: true, slow_mode_minutes: 5, cas_check: true });
    const user = createUser();

    const message = await sendMessage({ chat: group, from: user, text: UKRAINIAN });

    expect(set).toHaveBeenCalled();
    expect(telegram.payloads("banChatMember")).toMatchObject([{ user_id: user.id }]);
    expect(isDeleted(message)).toBe(true);
    set.mockRestore();
    logged.mockRestore();
});

test("an album is left alone when its delay cannot be read", async () => {
    const logged = spyOn(console, "error").mockImplementation(() => {});
    const group = await chatWith({ slow_mode: true, slow_mode_minutes: 5 });
    const user = createUser();
    const item = () =>
        sendMessage({ chat: group, from: user, text: UKRAINIAN, media_group_id: "album" });
    await item();
    const get = spyOn(redis, "get").mockImplementation(DOWN);

    expect(isDeleted(await item())).toBe(false);

    expect(get).toHaveBeenCalled();
    get.mockRestore();
    logged.mockRestore();
});

test("an outage is logged once, not on every reconnection attempt", () => {
    const logged = spyOn(console, "error").mockImplementation(() => {});

    for (let attempt = 0; attempt < 100; attempt++) redis.emit("error", new Error("ECONNREFUSED"));
    expect(logged).toHaveBeenCalledTimes(1);

    redis.emit("ready");
    redis.emit("error", new Error("ECONNREFUSED"));
    expect(logged).toHaveBeenCalledTimes(2);
    logged.mockRestore();
});
