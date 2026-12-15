/**
 * macOS: application bundles in /Applications, its direct subfolders and
 * ~/Applications whose Info.plist declares the `http` or `https` URL scheme
 * (design Decision 9).
 */
import { execFile } from 'child_process'
import { promises as fs } from 'fs'
import * as os from 'os'
import { posix as path } from 'path'
import { URL_ARG } from '../launch'
import { DetectedBrowser, DetectionResult, errorText, isNotThere } from './types'

/** How many bundles are read, and so how many `plutil` processes run, at the same time. */
export const PLUTIL_CONCURRENCY = 4
export const PLUTIL_TIMEOUT_MS = 5000
const PLUTIL = '/usr/bin/plutil'
/** By absolute path, so that nothing earlier on PATH can take its place and receive the links. */
export const OPEN = '/usr/bin/open'
const MARKER = 'CFBundleURLTypes'

export interface MacDeps {
    homedir: string
    /** Names of the entries in `dir`. Rejects with ENOENT or ENOTDIR if it isn't a directory. */
    readdir (dir: string): Promise<string[]>
    /** The raw bytes of a file. */
    readFile (file: string): Promise<Buffer>
    /** Standard output of `plutil -extract CFBundleURLTypes json -o - <plist>`. */
    plutil (plist: string): Promise<string>
}

function isBundle (name: string): boolean {
    return name.toLowerCase().endsWith('.app')
}

/** Runs `work` on every item, at most `limit` at a time. */
async function forEachLimited<T> (items: readonly T[], limit: number, work: (item: T) => Promise<void>): Promise<void> {
    let next = 0
    const worker = async (): Promise<void> => {
        while (next < items.length) {
            await work(items[next++])
        }
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}

/** True if `plutil`'s JSON for `CFBundleURLTypes` lists the http or https scheme. */
export function declaresWebScheme (json: string): boolean {
    const types: unknown = JSON.parse(json)
    if (!Array.isArray(types)) {
        return false
    }
    return types.some(type => {
        const schemes: unknown = type?.CFBundleURLSchemes
        return Array.isArray(schemes) && schemes.some(s => typeof s === 'string' && ['http', 'https'].includes(s.toLowerCase()))
    })
}

export async function detectMacBrowsers (deps: MacDeps): Promise<DetectionResult> {
    const failures: string[] = []

    const list = async (dir: string): Promise<string[]> => {
        try {
            return (await deps.readdir(dir)).slice().sort()
        } catch (error) {
            if (!isNotThere(error)) {
                failures.push(`${dir}: ${errorText(error)}`)
            }
            return []
        }
    }

    const bundles: string[] = []
    const addBundles = (dir: string, names: string[]): void => {
        for (const name of names.filter(isBundle)) {
            const bundle = path.join(dir, name)
            if (!bundles.includes(bundle)) {
                bundles.push(bundle)
            }
        }
    }
    const applications = await list('/Applications')
    addBundles('/Applications', applications)
    for (const name of applications.filter(x => !isBundle(x) && !x.startsWith('.'))) {
        // Not a bundle: a folder such as /Applications/Utilities, or a file (which lists as empty).
        const dir = path.join('/Applications', name)
        addBundles(dir, await list(dir))
    }
    const userApplications = path.join(deps.homedir, 'Applications')
    addBundles(userApplications, await list(userApplications))

    const found = new Set<string>()
    await forEachLimited(bundles, PLUTIL_CONCURRENCY, async bundle => {
        const plist = path.join(bundle, 'Contents', 'Info.plist')
        let bytes: Buffer
        try {
            bytes = await deps.readFile(plist)
        } catch (error) {
            if (!isNotThere(error)) {
                failures.push(`${plist}: ${errorText(error)}`)
            }
            return
        }
        // Most applications declare no URL types at all: skip them without starting a process.
        if (!bytes.includes(MARKER)) {
            return
        }
        try {
            if (declaresWebScheme(await deps.plutil(plist))) {
                found.add(bundle)
            }
        } catch (error) {
            failures.push(`${plist}: ${errorText(error)}`)
        }
    })

    const browsers: DetectedBrowser[] = bundles.filter(b => found.has(b)).map(bundle => ({
        id: `mac:${bundle}`,
        // As Finder shows it: the folder name without ".app"
        name: path.basename(bundle).slice(0, -'.app'.length),
        program: OPEN,
        args: ['-a', bundle, URL_ARG],
        // `open` starts even when the application is gone, and then exits with 1.
        failsByExitCode: true,
        source: bundle,
    }))
    return { browsers, failures }
}

/** The detector as it runs in Tabby. */
export function macDetector (): () => Promise<DetectionResult> {
    return () => detectMacBrowsers({
        homedir: os.homedir(),
        readdir: dir => fs.readdir(dir),
        readFile: file => fs.readFile(file),
        plutil: plist => new Promise((resolve, reject) => {
            execFile(
                PLUTIL,
                ['-extract', MARKER, 'json', '-o', '-', plist],
                { timeout: PLUTIL_TIMEOUT_MS, windowsHide: true },
                (error, stdout) => error ? reject(error) : resolve(String(stdout)),
            )
        }),
    })
}
