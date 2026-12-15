import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('tabby-core', () => ({
    TabContextMenuItemProvider: class TabContextMenuItemProvider { weight = 0 },
    ConfigProvider: class ConfigProvider {},
    ConfigService: class ConfigService {},
    LogService: class LogService {},
    NotificationsService: class NotificationsService {},
    PlatformService: class PlatformService {},
}))
vi.mock('tabby-terminal', () => ({ BaseTerminalTabComponent: class BaseTerminalTabComponent {} }))
vi.mock('./detect/service', () => ({ BrowserDetectionService: class BrowserDetectionService {} }))
const launch = vi.hoisted(() => ({ launchBrowser: vi.fn() }))
vi.mock('./launch', async importOriginal => ({ ...await importOriginal<typeof import('./launch')>(), launchBrowser: launch.launchBrowser }))

import { BaseTerminalTabComponent } from 'tabby-terminal'
import { OpenInContextMenu } from './contextMenu'
import { URL_ARG } from './launch'
import { resetAdapterWarnings } from './tabbyAdapter'

const URL = 'https://example.com/a'

function terminalTab (hovered: string | undefined, selection = ''): any {
    return Object.assign(new (BaseTerminalTabComponent as any)(), {
        frontend: {
            xterm: { _core: { linkifier: { currentLink: hovered === undefined ? undefined : { link: { text: hovered } } } } },
            getSelection: () => selection,
        },
    })
}

const FIREFOX = { id: 'mac:/Applications/Firefox.app', name: 'Firefox', program: '/usr/bin/open', args: ['-a', '/Applications/Firefox.app', URL_ARG], source: '/Applications/Firefox.app' }

function setup (store: any = {}, detected: unknown[] = [FIREFOX]): { provider: OpenInContextMenu, platform: any, notifications: any, log: any, zone: any } {
    const platform = { openExternal: vi.fn(), setClipboard: vi.fn() }
    const notifications = { error: vi.fn() }
    const log = { warn: vi.fn() }
    const zone = { run: vi.fn((fn: () => unknown) => fn()) }
    const detection = { browsers: detected }
    const provider = new OpenInContextMenu({ store } as any, platform as any, notifications as any, detection as any, zone as any, { create: () => log } as any)
    return { provider, platform, notifications, log, zone }
}

describe('OpenInContextMenu', () => {
    beforeEach(() => {
        resetAdapterWarnings()
        launch.launchBrowser.mockReset()
    })

    it('returns the Open in submenu for a terminal tab with a link', async () => {
        const { provider, platform } = setup()
        const items = await provider.getItems(terminalTab(URL))
        expect(items).toHaveLength(1)
        expect(items[0].label).toBe('Open in')
        expect(items[0].submenu!.map(x => x.label ?? '---')).toEqual(['Firefox', '---', 'Copy link'])

        items[0].submenu![2].click!()
        expect(platform.setClipboard).toHaveBeenCalledWith({ text: URL })
        expect(platform.openExternal).not.toHaveBeenCalled()
    })

    it('offers the default browser when nothing is detected or added', async () => {
        const { provider, platform } = setup({}, [])
        const items = await provider.getItems(terminalTab(URL))
        expect(items[0].submenu!.map(x => x.label ?? '---')).toEqual(['Default browser', '---', 'Copy link'])

        items[0].submenu![0].click!()
        expect(platform.openExternal).toHaveBeenCalledWith(URL)
    })

    it('starts the chosen browser and reports a failure through a notification', async () => {
        const { provider, notifications, zone } = setup()
        const items = await provider.getItems(terminalTab(URL))
        items[0].submenu![0].click!()
        expect(launch.launchBrowser).toHaveBeenCalledTimes(1)
        const [launcher, url, deps] = launch.launchBrowser.mock.calls[0]
        expect(launcher).toMatchObject({ name: 'Firefox', program: '/usr/bin/open' })
        expect(url).toBe(URL)

        deps.notifyError('Could not start Firefox: spawn open ENOENT')
        expect(zone.run).toHaveBeenCalledTimes(1)
        expect(notifications.error).toHaveBeenCalledWith('Could not start Firefox: spawn open ENOENT')
    })

    it('uses the selection when no link is hovered', async () => {
        const items = await setup().provider.getItems(terminalTab(undefined, 'https://example.com/selected'))
        expect(items).toHaveLength(1)
    })

    it('returns nothing for a terminal tab without a link', async () => {
        const { provider } = setup()
        expect(await provider.getItems(terminalTab(undefined))).toEqual([])
        expect(await provider.getItems(terminalTab('/var/log/syslog'))).toEqual([])
        expect(await provider.getItems(terminalTab('ssh://host', 'see https://example.com/a'))).toEqual([])
    })

    it('returns nothing for the tab header', async () => {
        expect(await setup().provider.getItems(terminalTab(URL), true)).toEqual([])
    })

    it('returns nothing for a tab that is not a terminal', async () => {
        const settingsTab: any = { frontend: terminalTab(URL).frontend }
        expect(await setup().provider.getItems(settingsTab)).toEqual([])
    })

    it('sits right after Copy and Paste', () => {
        expect(setup().provider.weight).toBe(-9)
    })

    it('returns nothing, and does not throw, when something unexpected fails', async () => {
        const { provider, log } = setup()
        const tab = terminalTab(URL)
        Object.defineProperty(provider, 'detection', { get () { throw new Error('boom') } })
        expect(await provider.getItems(tab)).toEqual([])
        expect(log.warn).toHaveBeenCalledTimes(1)
    })

    it('reads the settings on every right-click', async () => {
        const store: any = { browserSelect: { detection: { enabled: true, hidden: [] }, browsers: [] } }
        const { provider } = setup(store)
        store.browserSelect.browsers = [{ name: 'Edge Beta', program: 'msedge-beta', args: [] }]
        const items = await provider.getItems(terminalTab(URL))
        expect(items[0].submenu!.map(x => x.label ?? '---')).toEqual(['Firefox', 'Edge Beta', '---', 'Copy link'])
    })
})
