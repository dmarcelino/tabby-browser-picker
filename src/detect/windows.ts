/**
 * Windows: the browsers registered under `Clients\StartMenuInternet`, the
 * list Windows itself uses for its default-browser settings (design Decision 9).
 */
import { promises as fs } from 'fs'
import type { AdapterLog, WindowsRegistry } from '../tabbyAdapter'
import { loadRegistry } from '../tabbyAdapter'
import { parseOpenCommand } from './windowsCommand'
import { DetectedBrowser, DetectionResult, Env, errorText } from './types'

export interface WindowsDeps {
    /** `null` when the registry module can't be loaded: nothing is detected. */
    registry: WindowsRegistry | null
    env: Env
    exists (path: string): Promise<boolean>
}

const KEYS: { root: 'CU' | 'LM', label: string, path: string }[] = [
    { root: 'CU', label: 'HKCU', path: 'SOFTWARE\\Clients\\StartMenuInternet' },
    { root: 'LM', label: 'HKLM', path: 'SOFTWARE\\Clients\\StartMenuInternet' },
    { root: 'LM', label: 'HKLM', path: 'SOFTWARE\\WOW6432Node\\Clients\\StartMenuInternet' },
]

function defaultValue (key: Record<string, { value: unknown }> | null | undefined): string {
    const value = key?.['']?.value
    return typeof value === 'string' ? value.trim() : ''
}

export async function detectWindowsBrowsers (deps: WindowsDeps): Promise<DetectionResult> {
    const browsers: DetectedBrowser[] = []
    const failures: string[] = []
    const { registry } = deps
    if (!registry) {
        // loadRegistry() has already logged why.
        return { browsers, failures }
    }
    // The first key that has a given subkey wins, even if its entry turns out unusable.
    const seen = new Set<string>()
    for (const key of KEYS) {
        const source = `${key.label}\\${key.path}`
        try {
            const root = registry.HK[key.root]
            const subkeys = registry.listRegistrySubkeys(root, key.path)
            for (const subkey of Array.isArray(subkeys) ? subkeys : []) {
                if (typeof subkey !== 'string' || seen.has(subkey.toLowerCase())) {
                    continue
                }
                seen.add(subkey.toLowerCase())
                const path = `${key.path}\\${subkey}`
                const name = defaultValue(registry.getRegistryKey(root, path)) || subkey
                const command = defaultValue(registry.getRegistryKey(root, `${path}\\shell\\open\\command`))
                const parsed = command ? parseOpenCommand(command, deps.env) : null
                // The registry calls are synchronous; this await also lets the UI breathe between entries.
                if (!parsed || !await deps.exists(parsed.program)) {
                    continue
                }
                browsers.push({ id: `win:${subkey}`, name, program: parsed.program, args: parsed.args, source: `${source}\\${subkey}` })
            }
        } catch (error) {
            failures.push(`${source}: ${errorText(error)}`)
        }
    }
    return { browsers, failures }
}

/** The detector as it runs in Tabby. */
export function windowsDetector (log: AdapterLog): () => Promise<DetectionResult> {
    return () => detectWindowsBrowsers({
        registry: loadRegistry(log),
        env: process.env,
        exists: path => fs.access(path).then(() => true, () => false),
    })
}
