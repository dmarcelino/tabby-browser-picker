import { spawn as nodeSpawn } from 'child_process'
import type { AddedBrowser } from './settings'

/**
 * An argument that contains the URL. `url` holds the fixed text around each
 * place the URL goes: `['', '']` is the URL alone, `['--app=', '']` is
 * `--app=<url>`.
 */
export interface UrlArg {
    readonly url: readonly string[]
}

/** One program argument: fixed text, or text with the URL in it. */
export type LauncherArg = string | UrlArg

/** The URL as an argument of its own. */
export const URL_ARG: UrlArg = Object.freeze({ url: Object.freeze(['', '']) })

/**
 * Everything needed to start a browser, detected or added (design Decision 6).
 * The link never influences `program`, and it only reaches `args` through
 * `buildArgs`, as part of exactly the arguments marked for it.
 */
export interface Launcher {
    id: string
    name: string
    program: string
    args: LauncherArg[]
    /**
     * Set when `program` is a helper that starts the browser and reports a
     * failure through its exit code, as macOS's `open` does. A non-zero exit
     * is then reported like a program that can't be started. Never set for a
     * browser's own program: its exit code says nothing about the launch.
     */
    failsByExitCode?: boolean
}

export function isUrlArg (arg: LauncherArg): arg is UrlArg {
    return typeof arg !== 'string'
}

/** Turns each `placeholder` in `text` into a place for the URL. */
export function templateArg (text: string, placeholder: string): LauncherArg {
    const pieces = text.split(placeholder)
    return pieces.length > 1 ? { url: pieces } : text
}

/**
 * Turns each `placeholder` in `args` into a place for the URL. If no argument
 * has one, the URL is added as the last argument.
 */
export function withUrlArg (args: readonly string[], placeholder: string): LauncherArg[] {
    const result = args.map(arg => templateArg(arg, placeholder))
    if (!result.some(isUrlArg)) {
        result.push(URL_ARG)
    }
    return result
}

/** The launcher for a browser the user added. `%u` marks where the link goes. */
export function fromAddedBrowser (entry: AddedBrowser, index: number): Launcher {
    return {
        id: `added:${index}`,
        name: entry.name,
        program: entry.program,
        args: withUrlArg(entry.args, '%u'),
    }
}

/** The argument list to start `launcher` with for `url`. Each argument stays one argument. */
export function buildArgs (launcher: Launcher, url: string): string[] {
    return launcher.args.map(arg => isUrlArg(arg) ? arg.url.join(url) : arg)
}

/** The parts of a child process `launchBrowser` uses. */
interface StartedProcess {
    on (event: 'error', listener: (error: Error) => void): unknown
    on (event: 'exit', listener: (code: number | null) => void): unknown
    unref (): void
}

export interface LaunchDeps {
    /** Shows the failure notification. */
    notifyError (message: string): void
    /** Node's `spawn`; tests pass a fake. */
    spawn?: (program: string, args: string[], options: { shell: false, detached: true, stdio: 'ignore' }) => StartedProcess
}

/** The notification shown when a browser can't be started. */
export function launchFailureMessage (name: string, error: unknown): string {
    const reason = error instanceof Error ? error.message : String(error)
    return `Could not start ${name}: ${reason}`
}

/**
 * Starts `launcher` with `url`, without a shell and without waiting for it.
 * `url` must come from `toWebUrl()`. Never throws: a browser that can't be
 * started produces a notification that names it. So does a launcher marked
 * `failsByExitCode` whose program exits with a non-zero code.
 */
export function launchBrowser (launcher: Launcher, url: string, deps: LaunchDeps): void {
    const fail = (error: unknown): void => {
        try {
            deps.notifyError(launchFailureMessage(launcher.name, error))
        } catch { /* a failed notification must not break the terminal */ }
    }
    try {
        const start = deps.spawn ?? nodeSpawn
        const child = start(launcher.program, buildArgs(launcher, url), { shell: false, detached: true, stdio: 'ignore' })
        child.on('error', fail)
        if (launcher.failsByExitCode) {
            child.on('exit', code => {
                if (typeof code === 'number' && code !== 0) {
                    fail(new Error(`${launcher.program} exited with code ${code}`))
                }
            })
        }
        child.unref()
    } catch (error) {
        fail(error)
    }
}
