import { describe, expect, it } from 'vitest'
import { URL_ARG } from '../launch'
import type { WindowsRegistry } from '../tabbyAdapter'
import { detectWindowsBrowsers } from './windows'

const HK = { CU: 0x80000001, LM: 0x80000002 }
const SMI = 'SOFTWARE\\Clients\\StartMenuInternet'
const WOW = 'SOFTWARE\\WOW6432Node\\Clients\\StartMenuInternet'
const FIREFOX = 'C:\\Program Files\\Mozilla Firefox\\firefox.exe'
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const ENV = { ProgramFiles: 'C:\\Program Files' }

type Tree = Record<string, Record<string, string>>

/** A registry from a flat map of `HKxx\path` to values (`''` is the default value). */
function fakeRegistry (tree: Tree, throwOn?: string): WindowsRegistry {
    const label = (root: number): string => root === HK.CU ? 'HKCU' : 'HKLM'
    return {
        HK,
        getRegistryKey (root, path) {
            const values = tree[`${label(root)}\\${path}`]
            if (!values) {
                return null
            }
            return Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { name, type: 1, value }]))
        },
        listRegistrySubkeys (root, path) {
            const prefix = `${label(root)}\\${path}`
            if (prefix === throwOn) {
                throw new Error('access denied')
            }
            if (!Object.keys(tree).some(k => k === prefix || k.startsWith(prefix + '\\'))) {
                return null
            }
            const names = Object.keys(tree).filter(k => k.startsWith(prefix + '\\')).map(k => k.slice(prefix.length + 1).split('\\')[0])
            return [...new Set(names)]
        },
    }
}

function browser (base: string, subkey: string, name: string | undefined, command: string): Tree {
    return {
        [`${base}\\${subkey}`]: name === undefined ? {} : { '': name },
        [`${base}\\${subkey}\\shell\\open\\command`]: { '': command },
    }
}

const existing = (...paths: string[]) => async (path: string): Promise<boolean> => paths.includes(path)

describe('detectWindowsBrowsers', () => {
    it('finds Firefox and Edge registered for the machine', async () => {
        const registry = fakeRegistry({
            ...browser(`HKLM\\${SMI}`, 'Firefox-308046B0AF4A39CB', 'Firefox', `"${FIREFOX}"`),
            ...browser(`HKLM\\${WOW}`, 'Microsoft Edge', 'Microsoft Edge', `"${EDGE}"`),
        })
        const result = await detectWindowsBrowsers({ registry, env: ENV, exists: existing(FIREFOX, EDGE) })
        expect(result.failures).toEqual([])
        expect(result.browsers).toEqual([
            { id: 'win:Firefox-308046B0AF4A39CB', name: 'Firefox', program: FIREFOX, args: [URL_ARG], source: `HKLM\\${SMI}\\Firefox-308046B0AF4A39CB` },
            { id: 'win:Microsoft Edge', name: 'Microsoft Edge', program: EDGE, args: [URL_ARG], source: `HKLM\\${WOW}\\Microsoft Edge` },
        ])
    })

    it("uses the current user's registration when a browser is registered for both", async () => {
        const userFirefox = 'C:\\Users\\me\\AppData\\Local\\Mozilla Firefox\\firefox.exe'
        const registry = fakeRegistry({
            ...browser(`HKCU\\${SMI}`, 'Firefox', 'Firefox (mine)', `"${userFirefox}"`),
            ...browser(`HKLM\\${SMI}`, 'FIREFOX', 'Firefox', `"${FIREFOX}"`),
            ...browser(`HKLM\\${WOW}`, 'Firefox', 'Firefox 32', `"${FIREFOX}"`),
        })
        const result = await detectWindowsBrowsers({ registry, env: ENV, exists: existing(FIREFOX, userFirefox) })
        expect(result.browsers).toHaveLength(1)
        expect(result.browsers[0]).toMatchObject({ id: 'win:Firefox', name: 'Firefox (mine)', program: userFirefox, source: `HKCU\\${SMI}\\Firefox` })
    })

    it('falls back to the subkey name when the default value is missing', async () => {
        const registry = fakeRegistry(browser(`HKLM\\${SMI}`, 'Brave', undefined, '"C:\\b\\brave.exe"'))
        const result = await detectWindowsBrowsers({ registry, env: ENV, exists: async () => true })
        expect(result.browsers.map(x => x.name)).toEqual(['Brave'])
    })

    it('leaves out a browser whose program file does not exist', async () => {
        const registry = fakeRegistry({
            ...browser(`HKLM\\${SMI}`, 'Gone', 'Gone Browser', '"C:\\gone\\gone.exe"'),
            ...browser(`HKLM\\${SMI}`, 'Firefox', 'Firefox', `"${FIREFOX}"`),
        })
        const result = await detectWindowsBrowsers({ registry, env: ENV, exists: existing(FIREFOX) })
        expect(result.browsers.map(x => x.name)).toEqual(['Firefox'])
        expect(result.failures).toEqual([])
    })

    it('leaves out an entry without an open command', async () => {
        const registry = fakeRegistry({ [`HKLM\\${SMI}\\Odd`]: { '': 'Odd' } })
        expect((await detectWindowsBrowsers({ registry, env: ENV, exists: async () => true })).browsers).toEqual([])
    })

    it('expands variables and reads %1 and extra arguments from the command', async () => {
        const registry = fakeRegistry(browser(`HKLM\\${SMI}`, 'Firefox', 'Firefox', '"%ProgramFiles%\\Mozilla Firefox\\firefox.exe" -osint -url "%1"'))
        const result = await detectWindowsBrowsers({ registry, env: ENV, exists: existing(FIREFOX) })
        expect(result.browsers[0]).toMatchObject({ program: FIREFOX, args: ['-osint', '-url', URL_ARG] })
    })

    it('reports a registry read that throws and keeps the other keys', async () => {
        const registry = fakeRegistry({
            ...browser(`HKCU\\${SMI}`, 'Mine', 'Mine', '"C:\\m\\m.exe"'),
            ...browser(`HKLM\\${SMI}`, 'Firefox', 'Firefox', `"${FIREFOX}"`),
        }, `HKCU\\${SMI}`)
        const result = await detectWindowsBrowsers({ registry, env: ENV, exists: async () => true })
        expect(result.browsers.map(x => x.name)).toEqual(['Firefox'])
        expect(result.failures).toEqual([`HKCU\\${SMI}: access denied`])
    })

    it('finds nothing, without a failure line of its own, when the registry module is unavailable', async () => {
        expect(await detectWindowsBrowsers({ registry: null, env: ENV, exists: async () => true })).toEqual({ browsers: [], failures: [] })
    })

    it('finds nothing when no key exists', async () => {
        expect(await detectWindowsBrowsers({ registry: fakeRegistry({}), env: ENV, exists: async () => true })).toEqual({ browsers: [], failures: [] })
    })
})
