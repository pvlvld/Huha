import { expect, jest, spyOn, test } from "bun:test";
import prisma from "../../../src/infra/prisma";
import { servePolling } from "../../support/polling";

const telegram = servePolling();
const exit = spyOn(process, "exit").mockImplementation((() => {}) as never);
const realSetImmediate = setImmediate;
const settle = async () => {
    for (let i = 0; i < 100; i++) await new Promise<void>((resolve) => realSetImmediate(resolve));
};

test("exits with an error when polling cannot go on, even if the database does not let go", async () => {
    jest.useFakeTimers();
    spyOn(prisma, "$disconnect").mockImplementation((() => new Promise(() => {})) as never);
    telegram.batches.push(409);

    await import("../../../src/main");
    await settle();
    expect(exit).not.toHaveBeenCalled();

    jest.advanceTimersByTime(25_000);
    expect(exit.mock.calls).toEqual([[1]]);
});
