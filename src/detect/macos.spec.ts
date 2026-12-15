import { describe, expect, it, vi } from 'vitest'
import { URL_ARG } from '../launch'
import { declaresWebScheme, detectMacBrowsers, MacDeps, PLUTIL_CONCURRENCY } from './macos'

function error (code: string): Error {
    return Object.assign(new Error(`${code}: fake`), { code })
}

const WEB = JSON.stringify([{ CFBundleURLName: 'Web site URL', CFBundleURLSchemes: ['http', 'https'] }, { CFBundleURLSchemes: ['file'] }])
const HTTPS_ONLY = JSON.stringify([{ CFBundleURLSchemes: ['HTTPS'] }])
const CUSTOM = JSON.stringify([{ CFBundleURLSchemes: ['zoommtg'] }])

interface FakeApp {
    /** What plutil prints for the bundle; `undefined` means its Info.plist has no CFBundleURLTypes. */
    urlTypes?: string
    plutilError?: Error
}

/**
 * A fake file system. `dirs` maps a directory to its entries. `apps` maps a
 * bundle path to what its Info.plist declares.
 */
function fakeMac (dirs: Record<string, string[]>, apps: Record<string, FakeApp>): MacDeps & { plutil: ReturnType<typeof vi.fn> } {
    return {
        homedir: '/Users/me',
        async readdir (dir) {
            if (!(dir in dirs)) {
                throw error(dir in apps || dir.endsWith('.txt') ? 'ENOTDIR' : 'ENOENT')
            }
            return dirs[dir]
        },
        async readFile (file) {
            const bundle = file.replace(/\/Contents\/Info\.plist$/, '')
            const app = apps[bundle]
            if (!app) {
                throw error('ENOENT')
            }
            // A binary plist keeps ASCII key names as plain bytes
            return Buffer.from(app.urlTypes === undefined && !app.plutilError ? 'bplist00\x00CFBundleName' : 'bplist00\x00CFBundleURLTypes\x00')
        },
        plutil: vi.fn(async (plist: string) => {
            const app = apps[plist.replace(/\/Contents\/Info\.plist$/, '')]
            if (app.plutilError) {
                throw app.plutilError
            }
            return app.urlTypes!
        }),
    }
}

describe('declaresWebScheme', () => {
    it('accepts http or https in any URL type, whatever the case', () => {
        expect(declaresWebScheme(WEB)).toBe(true)
        expect(declaresWebScheme(HTTPS_ONLY)).toBe(true)
        expect(declaresWebScheme(CUSTOM)).toBe(false)
        expect(declaresWebScheme('[]')).toBe(false)
        expect(declaresWebScheme('{"CFBundleURLSchemes":["http"]}')).toBe(false)
        expect(declaresWebScheme('[{"CFBundleURLSchemes":"http"}, null, 3]')).toBe(false)
    })
})

describe('detectMacBrowsers', () => {
    it('finds a browser that declares https', async () => {
        const deps = fakeMac(
            { '/Applications': ['Safari.app', 'Firefox.app'], '/Users/me/Applications': [] },
            { '/Applications/Safari.app': { urlTypes: WEB }, '/Applications/Firefox.app': { urlTypes: HTTPS_ONLY } },
        )
        const result = await detectMacBrowsers(deps)
        expect(result.failures).toEqual([])
        expect(result.browsers).toEqual([
            { id: 'mac:/Applications/Firefox.app', name: 'Firefox', program: '/usr/bin/open', args: ['-a', '/Applications/Firefox.app', URL_ARG], failsByExitCode: true, source: '/Applications/Firefox.app' },
            { id: 'mac:/Applications/Safari.app', name: 'Safari', program: '/usr/bin/open', args: ['-a', '/Applications/Safari.app', URL_ARG], failsByExitCode: true, source: '/Applications/Safari.app' },
        ])
    })

    it('leaves out an app that declares only a custom scheme', async () => {
        const deps = fakeMac({ '/Applications': ['zoom.us.app'] }, { '/Applications/zoom.us.app': { urlTypes: CUSTOM } })
        expect((await detectMacBrowsers(deps)).browsers).toEqual([])
        expect(deps.plutil).toHaveBeenCalledTimes(1)
    })

    it('does not run plutil for an app without CFBundleURLTypes', async () => {
        const deps = fakeMac({ '/Applications': ['Calculator.app'] }, { '/Applications/Calculator.app': {} })
        expect(await detectMacBrowsers(deps)).toEqual({ browsers: [], failures: [] })
        expect(deps.plutil).not.toHaveBeenCalled()
    })

    it('finds an app in a direct subfolder of /Applications, but not deeper', async () => {
        const deps = fakeMac(
            {
                '/Applications': ['Browsers', 'notes.txt', '.DS_Store'],
                '/Applications/Browsers': ['Google Chrome.app', 'Old'],
                '/Applications/Browsers/Old': ['Netscape.app'],
            },
            { '/Applications/Browsers/Google Chrome.app': { urlTypes: WEB }, '/Applications/Browsers/Old/Netscape.app': { urlTypes: WEB } },
        )
        const result = await detectMacBrowsers(deps)
        expect(result.browsers.map(x => x.id)).toEqual(['mac:/Applications/Browsers/Google Chrome.app'])
        expect(result.browsers[0].name).toBe('Google Chrome')
        expect(result.failures).toEqual([])
    })

    it('finds an app in ~/Applications', async () => {
        const deps = fakeMac(
            { '/Applications': [], '/Users/me/Applications': ['Chromium.app'] },
            { '/Users/me/Applications/Chromium.app': { urlTypes: WEB } },
        )
        expect((await detectMacBrowsers(deps)).browsers.map(x => x.source)).toEqual(['/Users/me/Applications/Chromium.app'])
    })

    it('leaves out an app when plutil fails or times out, with one line each, and keeps the others', async () => {
        const deps = fakeMac(
            { '/Applications': ['Broken.app', 'Slow.app', 'Firefox.app'] },
            {
                '/Applications/Broken.app': { plutilError: new Error('Could not extract value') },
                '/Applications/Slow.app': { plutilError: Object.assign(new Error('Command failed: plutil'), { killed: true, signal: 'SIGTERM' }) },
                '/Applications/Firefox.app': { urlTypes: WEB },
            },
        )
        const result = await detectMacBrowsers(deps)
        expect(result.browsers.map(x => x.name)).toEqual(['Firefox'])
        expect(result.failures).toEqual([
            '/Applications/Broken.app/Contents/Info.plist: Could not extract value',
            '/Applications/Slow.app/Contents/Info.plist: Command failed: plutil',
        ])
    })

    it('leaves out an app whose plutil output is not JSON', async () => {
        const deps = fakeMac({ '/Applications': ['Odd.app'] }, { '/Applications/Odd.app': { urlTypes: '<plist>' } })
        const result = await detectMacBrowsers(deps)
        expect(result.browsers).toEqual([])
        expect(result.failures).toHaveLength(1)
    })

    it('works without ~/Applications', async () => {
        const deps = fakeMac({ '/Applications': ['Safari.app'] }, { '/Applications/Safari.app': { urlTypes: WEB } })
        const result = await detectMacBrowsers(deps)
        expect(result.browsers.map(x => x.name)).toEqual(['Safari'])
        expect(result.failures).toEqual([])
    })

    it('skips a bundle without an Info.plist', async () => {
        const deps = fakeMac({ '/Applications': ['Empty.app'] }, {})
        expect(await detectMacBrowsers(deps)).toEqual({ browsers: [], failures: [] })
    })

    it('reports a folder it is not allowed to read', async () => {
        const deps = fakeMac({ '/Applications': ['Safari.app'] }, { '/Applications/Safari.app': { urlTypes: WEB } })
        const readdir = deps.readdir
        deps.readdir = async dir => {
            if (dir === '/Users/me/Applications') {
                throw error('EACCES')
            }
            return readdir(dir)
        }
        const result = await detectMacBrowsers(deps)
        expect(result.browsers.map(x => x.name)).toEqual(['Safari'])
        expect(result.failures).toEqual(['/Users/me/Applications: EACCES: fake'])
    })

    it(`runs plutil at most ${PLUTIL_CONCURRENCY} at a time`, async () => {
        const names = Array.from({ length: 12 }, (_, i) => `Browser ${String(i).padStart(2, '0')}.app`)
        const deps = fakeMac({ '/Applications': names }, Object.fromEntries(names.map(n => [`/Applications/${n}`, { urlTypes: WEB }])))
        let running = 0
        let peak = 0
        deps.plutil = vi.fn(async () => {
            running++
            peak = Math.max(peak, running)
            await new Promise(resolve => setTimeout(resolve, 2))
            running--
            return WEB
        })
        const result = await detectMacBrowsers(deps)
        expect(result.browsers).toHaveLength(12)
        expect(peak).toBe(PLUTIL_CONCURRENCY)
    })
})
