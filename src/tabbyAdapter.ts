/**
 * The single place where the plugin reaches into things that are not part of
 * Tabby's plugin API. When a Tabby or xterm update breaks the plugin, this is
 * the file to look at first.
 *
 * 1. The link under the pointer: `tab.frontend.xterm._core.linkifier.currentLink.link.text`.
 *    `_core` is xterm's private terminal core. `linkifier.currentLink` has the
 *    same name in xterm 5.5 (Tabby v1.0.238) and xterm 6.0 (Tabby master).
 * 2. `windows-native-registry`, a native module Tabby ships and puts on the
 *    module path plugins use. It only exists on Windows.
 *
 * Every step is feature-detected. Nothing here throws: a missing step returns
 * `null` and is logged once per session.
 */

/** The part of Tabby's `Logger` the adapter needs. */
export interface AdapterLog {
    warn (message: string): void
}

function isObject (value: unknown): value is Record<string, unknown> {
    return (typeof value === 'object' || typeof value === 'function') && value !== null
}

function errorText (error: unknown): string {
    return error instanceof Error ? error.message : String(error)
}

let linkWarned = false
let registryWarned = false

function warnLinkOnce (log: AdapterLog | undefined, reason: string): null {
    if (!linkWarned) {
        linkWarned = true
        try {
            log?.warn(`Can't read the link under the pointer (${reason}). Falling back to the selection.`)
        } catch { /* logging must never break the menu */ }
    }
    return null
}

/**
 * The text of the link xterm currently underlines in `tab`, or `null` when
 * the pointer is not over a link or the link can't be read. For OSC 8
 * hyperlinks the text is the address; for plain links it is the matched text.
 */
export function hoveredLinkText (tab: unknown, log?: AdapterLog): string | null {
    try {
        if (!isObject(tab) || !isObject(tab.frontend)) {
            return warnLinkOnce(log, 'the tab has no terminal frontend')
        }
        const xterm = tab.frontend.xterm
        if (!isObject(xterm)) {
            return warnLinkOnce(log, 'the frontend has no xterm')
        }
        const core = xterm._core
        if (!isObject(core)) {
            return warnLinkOnce(log, 'xterm has no _core')
        }
        const linkifier = core.linkifier
        if (!isObject(linkifier)) {
            return warnLinkOnce(log, 'xterm has no linkifier')
        }
        if (!('currentLink' in linkifier)) {
            return warnLinkOnce(log, 'the linkifier has no currentLink')
        }
        const current = linkifier.currentLink
        if (current === undefined || current === null) {
            // The pointer is not over a link. This is the normal case.
            return null
        }
        if (!isObject(current) || !isObject(current.link)) {
            return warnLinkOnce(log, 'currentLink has no link')
        }
        const text = current.link.text
        if (typeof text !== 'string') {
            return warnLinkOnce(log, 'the link text is not a string')
        }
        return text
    } catch (error) {
        return warnLinkOnce(log, errorText(error))
    }
}

/** A registry value as `windows-native-registry` returns it. */
export interface RegistryValue {
    name: string
    type: number
    value: unknown
}

/**
 * The part of `windows-native-registry` (v3) the plugin uses. Declared here
 * because the package can only be installed on Windows, so its own typings
 * are not available to the build on other systems.
 */
export interface WindowsRegistry {
    HK: { CU: number, LM: number }
    /** Values of a key by name (the default value is named `''`), or `null` if the key doesn't exist. */
    getRegistryKey (root: number, path: string): Record<string, RegistryValue> | null
    /** Names of a key's subkeys, or `null` if the key doesn't exist. */
    listRegistrySubkeys (root: number, path: string): string[] | null
}

// webpack replaces `require`; this is Node's real one. It is needed because
// the module must be looked up at runtime, only on Windows, and never bundled.
declare const __non_webpack_require__: (id: string) => unknown

function runtimeRequire (id: string): unknown {
    return __non_webpack_require__(id)
}

/**
 * Loads Tabby's `windows-native-registry`. Returns `null`, and logs once, if
 * it is missing, fails to load, or doesn't look like the module we know.
 */
export function loadRegistry (log?: AdapterLog, requireFn: (id: string) => unknown = runtimeRequire): WindowsRegistry | null {
    let reason: string
    try {
        const mod = requireFn('windows-native-registry')
        if (
            isObject(mod) &&
            typeof mod.getRegistryKey === 'function' &&
            typeof mod.listRegistrySubkeys === 'function' &&
            isObject(mod.HK) &&
            typeof mod.HK.CU === 'number' &&
            typeof mod.HK.LM === 'number'
        ) {
            return mod as unknown as WindowsRegistry
        }
        reason = 'it does not have the expected functions'
    } catch (error) {
        reason = errorText(error)
    }
    if (!registryWarned) {
        registryWarned = true
        try {
            log?.warn(`Can't load windows-native-registry (${reason}). Installed browsers are not detected.`)
        } catch { /* logging must never break detection */ }
    }
    return null
}

/** For tests: forget which warnings were already logged. */
export function resetAdapterWarnings (): void {
    linkWarned = false
    registryWarned = false
}
