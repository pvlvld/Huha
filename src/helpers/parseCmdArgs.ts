export function parseCmdArgs(command: string): string[] {
    return command.split(/\s+/).slice(1);
}
