/**
 * The source swallows many errors (`.catch(() => {})`), so an exception thrown by a fake can vanish.
 * Fakes record a fault as well, and the global `afterEach` in preload.ts turns it into a test failure.
 */
const faults: string[] = [];

export function fault(message: string): Error {
    faults.push(message);
    return new Error(message);
}

export function takeFaults(): string[] {
    return faults.splice(0);
}
