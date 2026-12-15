import { describe, expect, it } from 'vitest'
import { URL_ARG } from '../launch'
import { applicationDirs, detectLinuxBrowsers, DirEntry, LinuxDeps } from './linux'

function error (code: string): Error {
    return Object.assign(new Error(`${code}: fake`), { code })
}

function desktop (fields: Record<string, string>): string {
    const all = { Type: 'Application', Name: 'Browser', Exec: 'browser %u', MimeType: 'text/html;x-scheme-handler/http;x-scheme-handler/https;', ...fields }
    return '[Desktop Entry]\n' + Object.entries(all).map(([k, v]) => `${k}=${v}`).join('\n') + '\n'
}

/**
 * A fake XDG tree from a map of file path to contents. `denied` directories
 * can't be read. `programs` are the files that exist for TryExec.
 */
function fakeLinux (files: Record<string, string>, options: { env?: Record<string, string>, denied?: string[], programs?: string[] } = {}): LinuxDeps {
    return {
        env: { PATH: '/usr/local/bin:/usr/bin', ...options.env },
        homedir: '/home/me',
        async readdir (dir) {
            if (options.denied?.includes(dir)) {
                throw error('EACCES')
            }
            const entries = new Map<string, DirEntry>()
            for (const file of Object.keys(files)) {
                if (!file.startsWith(dir + '/')) {
                    continue
                }
                const [name, ...rest] = file.slice(dir.length + 1).split('/')
                entries.set(name, { name, kind: rest.length ? 'dir' : 'file' })
            }
            if (!entries.size) {
                throw error('ENOENT')
            }
            return [...entries.values()]
        },
        async readFile (file) {
            if (!(file in files)) {
                throw error('ENOENT')
            }
            return files[file]
        },
        exists: async file => options.programs?.includes(file) ?? false,
    }
}

const USER = '/home/me/.local/share/applications'
const SYSTEM = '/usr/share/applications'

describe('applicationDirs', () => {
    it('uses the defaults when the variables are unset or empty', () => {
        const defaults = ['/home/me/.local/share/applications', '/usr/local/share/applications', '/usr/share/applications']
        expect(applicationDirs({}, '/home/me')).toEqual(defaults)
        expect(applicationDirs({ XDG_DATA_HOME: '', XDG_DATA_DIRS: '' }, '/home/me')).toEqual(defaults)
    })

    it('uses XDG_DATA_HOME and XDG_DATA_DIRS when set', () => {
        const env = { XDG_DATA_HOME: '/data/home', XDG_DATA_DIRS: '/var/lib/flatpak/exports/share:/usr/share::/usr/share/' }
        expect(applicationDirs(env, '/home/me')).toEqual(['/data/home/applications', '/var/lib/flatpak/exports/share/applications', '/usr/share/applications'])
    })
})

describe('detectLinuxBrowsers', () => {
    it('finds entries in the default directories', async () => {
        const deps = fakeLinux({
            [`${SYSTEM}/firefox.desktop`]: desktop({ Name: 'Firefox', Exec: '/usr/lib/firefox/firefox %u' }),
            '/usr/local/share/applications/chromium.desktop': desktop({ Name: 'Chromium', Exec: 'chromium --class=Chromium %U %i' }),
            [`${SYSTEM}/gedit.desktop`]: desktop({ Name: 'Text Editor', Exec: 'gedit %U', MimeType: 'text/plain;' }),
        })
        const result = await detectLinuxBrowsers(deps)
        expect(result.failures).toEqual([])
        expect(result.browsers).toEqual([
            { id: 'linux:chromium.desktop', name: 'Chromium', program: 'chromium', args: ['--class=Chromium', URL_ARG], source: '/usr/local/share/applications/chromium.desktop' },
            { id: 'linux:firefox.desktop', name: 'Firefox', program: '/usr/lib/firefox/firefox', args: [URL_ARG], source: `${SYSTEM}/firefox.desktop` },
        ])
    })

    it('searches the directories XDG_DATA_HOME and XDG_DATA_DIRS name', async () => {
        const deps = fakeLinux({
            '/data/home/applications/mine.desktop': desktop({ Name: 'Mine' }),
            '/var/lib/flatpak/exports/share/applications/org.mozilla.firefox.desktop': desktop({
                Name: 'Firefox (Flatpak)',
                Exec: '/usr/bin/flatpak run --command=firefox --file-forwarding org.mozilla.firefox @@u %u @@',
            }),
            [`${SYSTEM}/not-searched.desktop`]: desktop({ Name: 'Not searched' }),
        }, { env: { XDG_DATA_HOME: '/data/home', XDG_DATA_DIRS: '/var/lib/flatpak/exports/share' } })
        const result = await detectLinuxBrowsers(deps)
        expect(result.browsers.map(x => x.name)).toEqual(['Mine', 'Firefox (Flatpak)'])
        expect(result.browsers[1]).toMatchObject({
            id: 'linux:org.mozilla.firefox.desktop',
            program: '/usr/bin/flatpak',
            args: ['run', '--command=firefox', '--file-forwarding', 'org.mozilla.firefox', '@@u', URL_ARG, '@@'],
        })
    })

    it('lets a user entry override a system entry', async () => {
        const deps = fakeLinux({
            [`${USER}/firefox.desktop`]: desktop({ Name: 'Firefox (mine)', Exec: '/home/me/bin/firefox %u' }),
            [`${SYSTEM}/firefox.desktop`]: desktop({ Name: 'Firefox', Exec: '/usr/lib/firefox/firefox %u' }),
        })
        const result = await detectLinuxBrowsers(deps)
        expect(result.browsers).toHaveLength(1)
        expect(result.browsers[0]).toMatchObject({ id: 'linux:firefox.desktop', name: 'Firefox (mine)', source: `${USER}/firefox.desktop` })
    })

    it('lets a hidden user entry mask a system entry', async () => {
        const deps = fakeLinux({
            [`${USER}/firefox.desktop`]: desktop({ Hidden: 'true' }),
            [`${SYSTEM}/firefox.desktop`]: desktop({ Name: 'Firefox' }),
        })
        expect((await detectLinuxBrowsers(deps)).browsers).toEqual([])
    })

    it('reads subfolders and builds the ID with dashes', async () => {
        const deps = fakeLinux({ [`${SYSTEM}/kde/org.kde.falkon.desktop`]: desktop({ Name: 'Falkon', Exec: 'falkon %u' }) })
        const result = await detectLinuxBrowsers(deps)
        expect(result.browsers.map(x => x.id)).toEqual(['linux:kde-org.kde.falkon.desktop'])
        expect(result.browsers[0].source).toBe(`${SYSTEM}/kde/org.kde.falkon.desktop`)
    })

    it('leaves out NoDisplay and Hidden entries, and entries that are not applications', async () => {
        const deps = fakeLinux({
            [`${SYSTEM}/a.desktop`]: desktop({ Name: 'A', NoDisplay: 'true' }),
            [`${SYSTEM}/b.desktop`]: desktop({ Name: 'B', Hidden: 'true' }),
            [`${SYSTEM}/c.desktop`]: desktop({ Name: 'C', Type: 'Link' }),
            [`${SYSTEM}/d.desktop`]: desktop({ Name: 'D', NoDisplay: 'false' }),
            [`${SYSTEM}/e.desktop`]: '[Something Else]\nName=E\n',
            [`${SYSTEM}/README`]: 'not a desktop file',
        })
        expect((await detectLinuxBrowsers(deps)).browsers.map(x => x.name)).toEqual(['D'])
    })

    it('leaves out a browser that runs in a terminal', async () => {
        const deps = fakeLinux({
            [`${SYSTEM}/lynx.desktop`]: desktop({ Name: 'Lynx', Exec: 'lynx %u', Terminal: 'true' }),
            [`${SYSTEM}/firefox.desktop`]: desktop({ Name: 'Firefox', Terminal: 'false' }),
        })
        expect((await detectLinuxBrowsers(deps)).browsers.map(x => x.name)).toEqual(['Firefox'])
    })

    it('leaves out an entry whose TryExec is not found', async () => {
        const deps = fakeLinux({
            [`${SYSTEM}/gone.desktop`]: desktop({ Name: 'Gone', TryExec: 'gone-browser' }),
            [`${SYSTEM}/gone-abs.desktop`]: desktop({ Name: 'Gone too', TryExec: '/opt/gone/browser' }),
            [`${SYSTEM}/on-path.desktop`]: desktop({ Name: 'On PATH', TryExec: 'firefox' }),
            [`${SYSTEM}/absolute.desktop`]: desktop({ Name: 'Absolute', TryExec: '/opt/b/browser' }),
        }, { programs: ['/usr/bin/firefox', '/opt/b/browser'] })
        expect((await detectLinuxBrowsers(deps)).browsers.map(x => x.name)).toEqual(['Absolute', 'On PATH'])
    })

    it('accepts an entry that handles only x-scheme-handler/http', async () => {
        const deps = fakeLinux({ [`${SYSTEM}/old.desktop`]: desktop({ Name: 'Old', MimeType: 'x-scheme-handler/http' }) })
        expect((await detectLinuxBrowsers(deps)).browsers.map(x => x.name)).toEqual(['Old'])
    })

    it('reports an unreadable directory and keeps the others', async () => {
        const deps = fakeLinux({
            [`${USER}/mine.desktop`]: desktop({ Name: 'Mine' }),
            [`${SYSTEM}/firefox.desktop`]: desktop({ Name: 'Firefox' }),
        }, { denied: [USER] })
        const result = await detectLinuxBrowsers(deps)
        expect(result.browsers.map(x => x.name)).toEqual(['Firefox'])
        expect(result.failures).toEqual([`${USER}: EACCES: fake`])
    })

    it('says nothing about a directory that does not exist', async () => {
        expect(await detectLinuxBrowsers(fakeLinux({}))).toEqual({ browsers: [], failures: [] })
    })

    it('names an entry without a Name after its file, and skips one without Exec', async () => {
        const deps = fakeLinux({
            [`${SYSTEM}/nameless.desktop`]: '[Desktop Entry]\nType=Application\nExec=nb %u\nMimeType=x-scheme-handler/https;\n',
            [`${SYSTEM}/no-exec.desktop`]: '[Desktop Entry]\nType=Application\nName=No Exec\nMimeType=x-scheme-handler/https;\n',
        })
        expect((await detectLinuxBrowsers(deps)).browsers.map(x => x.name)).toEqual(['nameless'])
    })
})
