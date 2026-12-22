import { mock } from "bun:test";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { fault } from "./faults";

type IResponder = (url: string, init?: RequestInit) => Response | Promise<Response>;

const routes = new Map<string, IResponder>();

/**
 * Answers HTTP requests whose URL starts with `urlPrefix`. Applies until the end of the current test.
 * Any request without a matching stub fails the test.
 */
export function stubHttp(urlPrefix: string, responder: IResponder): void {
    routes.set(urlPrefix, responder);
}

export function clearHttpStubs(): void {
    routes.clear();
}

const TELEGRAM_API = "https://api.telegram.org/";
let telegramServer: IResponder | undefined;

/** Installed once by telegram.ts. Unlike stubs, it stays for the whole file. */
export function serveTelegram(responder: IResponder): void {
    telegramServer = responder;
}

async function guardedFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
    const url = input instanceof Request ? input.url : String(input);
    if (telegramServer && url.startsWith(TELEGRAM_API)) return telegramServer(url, init);
    for (const [prefix, responder] of routes) {
        if (url.startsWith(prefix)) return responder(url, init);
    }
    throw blocked(url);
}

function blocked(target: string): Error {
    // The path of a Telegram URL contains the bot token, so only the origin is reported.
    const shown = URL.canParse(target) ? new URL(target).origin : target;
    return fault(`Unexpected network call to ${shown}. Stub it with stubHttp() or fix the test.`);
}

/** @param allowedPorts local ports of the test services, for integration files */
export function installNetworkGuard(allowedPorts: number[]): void {
    const guard = Object.assign(guardedFetch, { preconnect: () => {} });
    globalThis.fetch = guard;
    // Bun replaces node-fetch (used by grammY and google-translate-api) with a native version
    // that ignores globalThis.fetch and node:http, so it needs its own mock.
    mock.module("node-fetch", () =>
        Object.assign(guard, { default: guard, fetch: guard, __esModule: true }),
    );

    // Second line of defence for native clients that cannot be patched, like Bun.fetch: a dead local proxy.
    for (const name of ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"]) {
        process.env[name] = "http://127.0.0.1:9";
    }
    for (const name of ["NO_PROXY", "no_proxy"]) delete process.env[name];

    for (const module of [http, https]) {
        const refuse = (target: unknown): never => {
            const options = target as { host?: string; hostname?: string };
            throw blocked(
                typeof target === "string" || target instanceof URL
                    ? String(target)
                    : (options.hostname ?? options.host ?? "unknown host"),
            );
        };
        Object.assign(module, { request: refuse, get: refuse });
    }

    const connect = net.Socket.prototype.connect;
    // `connect` is overloaded: the arguments are told apart below.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    net.Socket.prototype.connect = function (this: net.Socket, ...args: any[]) {
        // net.connect() passes its normalized arguments as one nested array.
        const [first, second] = Array.isArray(args[0]) ? args[0] : args;
        const options = typeof first === "object" ? first : { port: first, host: second };
        const isTestService =
            ["127.0.0.1", "localhost", "::1"].includes(options.host) &&
            allowedPorts.includes(Number(options.port));
        if (!isTestService) throw blocked(options.path ?? `${options.host}:${options.port}`);
        return connect.apply(this, args as never);
    } as typeof connect;
}
