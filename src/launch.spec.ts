import { EventEmitter } from 'events'
import { describe, expect, it, vi } from 'vitest'
import { buildArgs, fromAddedBrowser, launchBrowser, Launcher, URL_ARG, withUrlArg } from './launch'

const URL = 'https://example.com/a'

function added (program: string, args: string[] = [], name = 'Browser'): Launcher {
    return fromAddedBrowser({ name, program, args }, 0)
}

describe('fromAddedBrowser and buildArgs', () => {
    it('replaces %u in the middle of an argument', () => {
        expect(buildArgs(added('chromium', ['--app=%u', '--new-window']), URL)).toEqual([`--app=${URL}`, '--new-window'])
    })

    it('replaces every %u', () => {
        expect(buildArgs(added('x', ['%u', '--also', '--first=%u&second=%u']), URL))
            .toEqual([URL, '--also', `--first=${URL}&second=${URL}`])
    })

    it('adds the URL as the last argument when there is no %u', () => {
        expect(buildArgs(added('firefox', ['--private-window']), URL)).toEqual(['--private-window', URL])
    })

    it('keeps the program and name, and gives the entry an id', () => {
        const launcher = fromAddedBrowser({ name: 'Firefox Dev', program: 'firefox', args: [] }, 2)
        expect(launcher).toEqual({ id: 'added:2', name: 'Firefox Dev', program: 'firefox', args: [URL_ARG] })
    })

    it('does not treat a URL that contains %u as a placeholder', () => {
        expect(buildArgs(added('x', ['%u', '--x']), 'https://example.com/%u')).toEqual(['https://example.com/%u', '--x'])
    })

    // The three examples in README.md, "Examples"
    it('README example, Windows: firefox.exe without arguments', () => {
        const launcher = added('C:\\Program Files\\Mozilla Firefox\\firefox.exe')
        expect(launcher.program).toBe('C:\\Program Files\\Mozilla Firefox\\firefox.exe')
        expect(buildArgs(launcher, URL)).toEqual([URL])
    })

    it('README example, macOS: open -a Firefox %u', () => {
        const launcher = added('open', ['-a', 'Firefox', '%u'])
        expect(launcher.program).toBe('open')
        expect(buildArgs(launcher, URL)).toEqual(['-a', 'Firefox', URL])
    })

    it('README example, Linux: firefox without arguments', () => {
        const launcher = added('firefox')
        expect(launcher.program).toBe('firefox')
        expect(buildArgs(launcher, URL)).toEqual([URL])
    })
})

describe('withUrlArg', () => {
    it('uses the given placeholder', () => {
        expect(withUrlArg(['-osint', '-url', '%1'], '%1')).toEqual(['-osint', '-url', URL_ARG])
        expect(withUrlArg(['%u'], '%1')).toEqual(['%u', URL_ARG])
    })
})

describe('launchBrowser', () => {
    function fakeSpawn (): { spawn: any, child: EventEmitter & { unref: ReturnType<typeof vi.fn> } } {
        const child = Object.assign(new EventEmitter(), { unref: vi.fn() })
        return { spawn: vi.fn(() => child), child }
    }

    function launched (launcher: Launcher, url = URL): { program: string, args: string[], options: any } {
        const { spawn } = fakeSpawn()
        launchBrowser(launcher, url, { spawn, notifyError: vi.fn() })
        expect(spawn).toHaveBeenCalledTimes(1)
        const [program, args, options] = spawn.mock.calls[0]
        return { program, args, options }
    }

    it('starts an added browser with its program and arguments', () => {
        expect(launched(added('open', ['-a', 'Firefox', '%u']))).toMatchObject({ program: 'open', args: ['-a', 'Firefox', URL] })
    })

    it('starts a browser detected on Windows with the link as the only argument', () => {
        const firefox: Launcher = { id: 'win:Firefox', name: 'Firefox', program: 'C:\\Program Files\\Mozilla Firefox\\firefox.exe', args: [URL_ARG] }
        expect(launched(firefox)).toMatchObject({ program: 'C:\\Program Files\\Mozilla Firefox\\firefox.exe', args: [URL] })
    })

    it('starts a browser detected on macOS with open -a', () => {
        const firefox: Launcher = { id: 'mac:/Applications/Firefox.app', name: 'Firefox', program: '/usr/bin/open', args: ['-a', '/Applications/Firefox.app', URL_ARG] }
        expect(launched(firefox)).toMatchObject({ program: '/usr/bin/open', args: ['-a', '/Applications/Firefox.app', URL] })
    })

    it('starts a browser detected on Linux with the command of its desktop entry', () => {
        const firefox: Launcher = { id: 'linux:firefox.desktop', name: 'Firefox', program: '/usr/lib/firefox/firefox', args: [URL_ARG] }
        expect(launched(firefox)).toMatchObject({ program: '/usr/lib/firefox/firefox', args: [URL] })
    })

    it('never uses a shell, detaches, and ignores output', () => {
        const { spawn, child } = fakeSpawn()
        launchBrowser(added('firefox'), URL, { spawn, notifyError: vi.fn() })
        expect(spawn.mock.calls[0][2]).toEqual({ shell: false, detached: true, stdio: 'ignore' })
        expect(child.unref).toHaveBeenCalledTimes(1)
    })

    it('passes a URL with shell characters and spaces as one argument', () => {
        const url = 'https://example.com/?a=1&b=$(id) and more'
        expect(launched(added('firefox'), url).args).toEqual([url])
        expect(launched(added('open', ['-a', 'Firefox', '%u']), url).args).toEqual(['-a', 'Firefox', url])
    })

    it('shows a notification naming the browser when the process reports an error', () => {
        const { spawn, child } = fakeSpawn()
        const notifyError = vi.fn()
        launchBrowser(added('/nope/firefox', [], 'Firefox Dev'), URL, { spawn, notifyError })
        expect(() => child.emit('error', new Error('spawn /nope/firefox ENOENT'))).not.toThrow()
        expect(notifyError).toHaveBeenCalledWith('Could not start Firefox Dev: spawn /nope/firefox ENOENT')
    })

    it('reports a non-zero exit of a helper such as macOS open, which starts even when the application is gone', () => {
        const { spawn, child } = fakeSpawn()
        const notifyError = vi.fn()
        const safari: Launcher = { id: 'mac:/Applications/Safari.app', name: 'Safari', program: '/usr/bin/open', args: ['-a', '/Applications/Safari.app', URL_ARG], failsByExitCode: true }
        launchBrowser(safari, URL, { spawn, notifyError })
        child.emit('exit', 1, null)
        expect(notifyError).toHaveBeenCalledTimes(1)
        expect(notifyError).toHaveBeenCalledWith('Could not start Safari: /usr/bin/open exited with code 1')
    })

    it('says nothing when such a helper exits with 0 or is ended by a signal', () => {
        const { spawn, child } = fakeSpawn()
        const notifyError = vi.fn()
        launchBrowser({ id: 'mac:x', name: 'X', program: '/usr/bin/open', args: [URL_ARG], failsByExitCode: true }, URL, { spawn, notifyError })
        child.emit('exit', 0, null)
        child.emit('exit', null, 'SIGTERM')
        expect(notifyError).not.toHaveBeenCalled()
    })

    it("ignores the exit code of a browser's own program", () => {
        const { spawn, child } = fakeSpawn()
        const notifyError = vi.fn()
        launchBrowser(added('firefox'), URL, { spawn, notifyError })
        launchBrowser({ id: 'linux:firefox.desktop', name: 'Firefox', program: '/usr/lib/firefox/firefox', args: [URL_ARG] }, URL, { spawn, notifyError })
        expect(child.listenerCount('exit')).toBe(0)
        child.emit('exit', 1, null)
        expect(notifyError).not.toHaveBeenCalled()
    })

    it('shows the notification when spawn itself throws', () => {
        const notifyError = vi.fn()
        const spawn = (): never => { throw new Error('spawn EINVAL') }
        expect(() => launchBrowser(added('browser.cmd', [], 'Scripted'), URL, { spawn, notifyError })).not.toThrow()
        expect(notifyError).toHaveBeenCalledWith('Could not start Scripted: spawn EINVAL')
    })

    it('does not throw when the notification fails', () => {
        const { spawn, child } = fakeSpawn()
        launchBrowser(added('x'), URL, { spawn, notifyError: () => { throw new Error('no toast') } })
        expect(() => child.emit('error', new Error('ENOENT'))).not.toThrow()
    })
})
