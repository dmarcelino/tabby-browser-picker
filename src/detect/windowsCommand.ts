/**
 * Parses the command Windows stores for a registered browser
 * (`shell\open\command`), e.g. `"C:\Program Files\Mozilla Firefox\firefox.exe" -osint -url "%1"`.
 */
import { LauncherArg, withUrlArg } from '../launch'
import type { Env } from './types'

/**
 * Expands `%VAR%` environment variables. Names are matched without regard to
 * case, as Windows does. An unknown variable is left as it is.
 */
export function expandEnv (text: string, env: Env): string {
    const byName = new Map<string, string>()
    for (const [name, value] of Object.entries(env)) {
        if (value !== undefined && !byName.has(name.toLowerCase())) {
            byName.set(name.toLowerCase(), value)
        }
    }
    return text.replace(/%([A-Za-z_(][A-Za-z0-9_()]*)%/g, (match, name: string) => byName.get(name.toLowerCase()) ?? match)
}

function isSpace (char: string): boolean {
    return char === ' ' || char === '\t'
}

/**
 * Splits a command line into the program and its arguments, with the rules
 * Windows applies (`CommandLineToArgvW`):
 * - the program ends at the closing quote if it starts with one, otherwise at the first space
 * - in the arguments, quotes group text and are removed
 * - 2n backslashes before a quote give n backslashes, and the quote still counts
 * - 2n+1 backslashes before a quote give n backslashes and a literal quote
 * - backslashes anywhere else are literal
 * - two quotes in a row inside a quoted part give one literal quote
 */
export function splitCommandLine (line: string): string[] {
    const parts: string[] = []
    let i = 0
    while (i < line.length && isSpace(line[i])) { i++ }
    if (i >= line.length) {
        return parts
    }

    let program = ''
    if (line[i] === '"') {
        i++
        while (i < line.length && line[i] !== '"') { program += line[i++] }
        i++
    } else {
        while (i < line.length && !isSpace(line[i])) { program += line[i++] }
    }
    parts.push(program)

    for (;;) {
        while (i < line.length && isSpace(line[i])) { i++ }
        if (i >= line.length) {
            break
        }
        let arg = ''
        let quoted = false
        while (i < line.length) {
            const char = line[i]
            if (char === '\\') {
                let count = 0
                while (line[i] === '\\') { count++; i++ }
                if (line[i] === '"') {
                    arg += '\\'.repeat(Math.floor(count / 2))
                    if (count % 2 === 1) {
                        arg += '"'
                        i++
                    }
                } else {
                    arg += '\\'.repeat(count)
                }
            } else if (char === '"') {
                if (quoted && line[i + 1] === '"') {
                    arg += '"'
                    i += 2
                } else {
                    quoted = !quoted
                    i++
                }
            } else if (!quoted && isSpace(char)) {
                break
            } else {
                arg += char
                i++
            }
        }
        parts.push(arg)
    }
    return parts
}

export interface ParsedCommand {
    program: string
    args: LauncherArg[]
}

/**
 * Turns a registered open command into a program and arguments. `%1` marks
 * where the link goes; without one, the link is the last argument.
 * Returns `null` if the command names no program.
 */
export function parseOpenCommand (command: string, env: Env): ParsedCommand | null {
    const [program, ...args] = splitCommandLine(expandEnv(command, env))
    if (!program) {
        return null
    }
    return { program, args: withUrlArg(args, '%1') }
}
