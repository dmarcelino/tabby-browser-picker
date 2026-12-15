import type { Launcher } from '../launch'

/** A browser found on this machine. */
export interface DetectedBrowser extends Launcher {
    /** Where it was found; shown on the settings page. */
    source: string
}

export interface DetectionResult {
    browsers: DetectedBrowser[]
    /** One line per source that could not be read. The service writes them to Tabby's log. */
    failures: string[]
}

/** Environment variables, as in `process.env`. */
export type Env = Record<string, string | undefined>

export function errorText (error: unknown): string {
    return error instanceof Error ? error.message : String(error)
}

/** True for the errors that just mean "there is nothing at this path". */
export function isNotThere (error: unknown): boolean {
    const code = (error as { code?: unknown } | null | undefined)?.code
    return code === 'ENOENT' || code === 'ENOTDIR'
}
