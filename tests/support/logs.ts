import { spyOn } from "bun:test";

/** Starts collecting what the source logs at one level. Returns the lines logged so far. */
export function collectLog(method: "log" | "error" = "error"): () => string[] {
    const spy = spyOn(console, method).mockImplementation(() => {});
    spy.mockClear();
    return () => spy.mock.calls.map((args) => args.map(String).join(" "));
}

/** Starts collecting the failures the source reports with their chat, function or Telegram's reason. */
export function collectReports(): () => string[] {
    const errors = collectLog();
    return () =>
        errors().filter((line) => /^(Function: |\s+Chat:|Error code: |Error: )/.test(line));
}
