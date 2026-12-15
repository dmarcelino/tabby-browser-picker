/**
 * Linux: desktop entries in the XDG application directories that handle
 * `x-scheme-handler/http` or `x-scheme-handler/https` (design Decision 9).
 */
import { promises as fs } from 'fs'
import * as os from 'os'
import { posix as path } from 'path'
import { execToCommand, isTrue, listValue, parseDesktopEntry, unescapeValue } from './desktopEntry'
import { DetectedBrowser, DetectionResult, Env, errorText, isNotThere } from './types'

export interface DirEntry {
    name: string
    /** What the entry is, after following symbolic links. */
    kind: 'file' | 'dir' | 'other'
}

export interface LinuxDeps {
    env: Env
    homedir: string
    /** The entries of `dir`. Rejects with ENOENT if it doesn't exist. */
    readdir (dir: string): Promise<DirEntry[]>
    readFile (file: string): Promise<string>
    exists (file: string): Promise<boolean>
}

const WEB_TYPES = ['x-scheme-handler/http', 'x-scheme-handler/https']
/** Guards against a loop of symbolic links. */
const MAX_DEPTH = 8

/** The `applications` directories to search, most important first. */
export function applicationDirs (env: Env, homedir: string): string[] {
    const dataHome = env.XDG_DATA_HOME || path.join(homedir, '.local', 'share')
    const dataDirs = (env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':').filter(Boolean)
    const dirs = [dataHome, ...dataDirs].map(dir => path.join(dir, 'applications'))
    return [...new Set(dirs)]
}

async function tryExecFound (tryExec: string, deps: LinuxDeps): Promise<boolean> {
    if (tryExec.startsWith('/')) {
        return deps.exists(tryExec)
    }
    for (const dir of (deps.env.PATH ?? '').split(':').filter(Boolean)) {
        if (await deps.exists(path.join(dir, tryExec))) {
            return true
        }
    }
    return false
}

export async function detectLinuxBrowsers (deps: LinuxDeps): Promise<DetectionResult> {
    const browsers: DetectedBrowser[] = []
    const failures: string[] = []
    // XDG precedence: the first directory that has a desktop file ID wins,
    // also when its entry is hidden. That is how a user masks a system entry.
    const seen = new Set<string>()

    const readEntry = async (file: string, id: string): Promise<void> => {
        let text: string
        try {
            text = await deps.readFile(file)
        } catch (error) {
            failures.push(`${file}: ${errorText(error)}`)
            return
        }
        const entry = parseDesktopEntry(text)
        if (
            !entry ||
            entry.Type !== 'Application' ||
            isTrue(entry.Hidden) ||
            isTrue(entry.NoDisplay) ||
            // A text-mode browser needs a terminal, and the plugin starts programs without one.
            isTrue(entry.Terminal) ||
            !listValue(entry.MimeType).some(type => WEB_TYPES.includes(type))
        ) {
            return
        }
        const tryExec = unescapeValue(entry.TryExec ?? '')
        if (tryExec && !await tryExecFound(tryExec, deps)) {
            return
        }
        const command = execToCommand(entry.Exec ?? '')
        if (!command) {
            return
        }
        browsers.push({
            id: `linux:${id}`,
            name: unescapeValue(entry.Name ?? '') || id.replace(/\.desktop$/, ''),
            program: command.program,
            args: command.args,
            source: file,
        })
    }

    const walk = async (dir: string, prefix: string, depth: number): Promise<void> => {
        let entries: DirEntry[]
        try {
            entries = (await deps.readdir(dir)).slice().sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
        } catch (error) {
            if (!isNotThere(error)) {
                failures.push(`${dir}: ${errorText(error)}`)
            }
            return
        }
        for (const entry of entries) {
            const full = path.join(dir, entry.name)
            if (entry.kind === 'file' && entry.name.endsWith('.desktop')) {
                const id = prefix + entry.name
                if (!seen.has(id)) {
                    seen.add(id)
                    await readEntry(full, id)
                }
            } else if (entry.kind === 'dir' && depth < MAX_DEPTH) {
                await walk(full, `${prefix}${entry.name}-`, depth + 1)
            }
        }
    }

    for (const dir of applicationDirs(deps.env, deps.homedir)) {
        await walk(dir, '', 0)
    }
    return { browsers, failures }
}

/** The detector as it runs in Tabby. */
export function linuxDetector (): () => Promise<DetectionResult> {
    return () => detectLinuxBrowsers({
        env: process.env,
        homedir: os.homedir(),
        async readdir (dir) {
            const entries = await fs.readdir(dir, { withFileTypes: true })
            return Promise.all(entries.map(async (entry): Promise<DirEntry> => {
                let stats: { isFile (): boolean, isDirectory (): boolean } = entry
                if (entry.isSymbolicLink()) {
                    // Flatpak and Snap export their entries as symbolic links.
                    try {
                        stats = await fs.stat(path.join(dir, entry.name))
                    } catch {
                        return { name: entry.name, kind: 'other' }
                    }
                }
                return { name: entry.name, kind: stats.isFile() ? 'file' : stats.isDirectory() ? 'dir' : 'other' }
            }))
        },
        readFile: file => fs.readFile(file, 'utf8'),
        exists: file => fs.access(file).then(() => true, () => false),
    })
}
