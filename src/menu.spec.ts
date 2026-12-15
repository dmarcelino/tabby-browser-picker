import { describe, expect, it, vi } from 'vitest'
import type { DetectedBrowser } from './detect/types'
import { buildArgs, URL_ARG } from './launch'
import { findLink } from './linkSource'
import { buildOpenInItems, MenuActions, uniqueLabels } from './menu'
import type { BrowserSelectSettings } from './settings'

const URL = 'https://example.com/a'

function detected (id: string, name: string): DetectedBrowser {
    return { id, name, program: `/bin/${id}`, args: [URL_ARG], source: id }
}

function settings (overrides: { enabled?: boolean, hidden?: string[], browsers?: BrowserSelectSettings['browsers'] } = {}): BrowserSelectSettings {
    return {
        detection: { enabled: overrides.enabled ?? true, hidden: overrides.hidden ?? [] },
        browsers: overrides.browsers ?? [],
    }
}

function actions () {
    return {
        openDefault: vi.fn<MenuActions['openDefault']>(),
        launch: vi.fn<MenuActions['launch']>(),
        copy: vi.fn<MenuActions['copy']>(),
    }
}

/** The labels, with `---` for a separator. */
function labels (items: ReturnType<typeof buildOpenInItems>): string[] {
    return items.map(item => item.type === 'separator' ? '---' : item.label!)
}

const FIREFOX = detected('firefox', 'Firefox')
const CHROME = detected('chrome', 'Chrome')
const FIREFOX_DEV = { name: 'Firefox Dev', program: 'firefox-dev', args: [] }
const BRAVE_NIGHTLY = { name: 'Brave Nightly', program: 'brave', args: ['--nightly', '%u'] }

describe('buildOpenInItems', () => {
    it('lists detected browsers by name, added browsers in order, then Copy link, without the default browser', () => {
        const items = buildOpenInItems(URL, settings({ browsers: [FIREFOX_DEV, BRAVE_NIGHTLY] }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Chrome', 'Firefox', 'Firefox Dev', 'Brave Nightly', '---', 'Copy link'])
    })

    it('lists only the default browser and Copy link when nothing is detected or added', () => {
        const act = actions()
        const items = buildOpenInItems(URL, settings(), [], act)
        expect(labels(items)).toEqual(['Default browser', '---', 'Copy link'])
        items[0].click!()
        expect(act.openDefault).toHaveBeenCalledWith(URL)
    })

    it('lists only an added browser and Copy link when nothing is detected', () => {
        expect(labels(buildOpenInItems(URL, settings({ browsers: [FIREFOX_DEV] }), [], actions()))).toEqual(['Firefox Dev', '---', 'Copy link'])
    })

    it('lists the default browser when every detected browser is hidden and none is added', () => {
        const items = buildOpenInItems(URL, settings({ hidden: ['firefox', 'chrome'] }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Default browser', '---', 'Copy link'])
    })

    it('lists the default browser when detection is off and none is added', () => {
        const items = buildOpenInItems(URL, settings({ enabled: false }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Default browser', '---', 'Copy link'])
    })

    it('keeps "Default browser" reserved when the real entry is not shown', () => {
        const added = [{ name: 'Default browser', program: 'my-default', args: [] }]
        expect(labels(buildOpenInItems(URL, settings({ browsers: added }), [], actions()))).toEqual(['Default browser (2)', '---', 'Copy link'])
    })

    it('sorts detected browsers without regard to case and does not change the detected list', () => {
        const list = [detected('z', 'zen'), detected('b', 'Brave'), detected('a', 'arc')]
        expect(labels(buildOpenInItems(URL, settings(), list, actions())).slice(0, 3)).toEqual(['arc', 'Brave', 'zen'])
        expect(list.map(x => x.id)).toEqual(['z', 'b', 'a'])
    })

    it('leaves out hidden browsers', () => {
        const items = buildOpenInItems(URL, settings({ hidden: ['firefox', 'not-installed-now'] }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Chrome', '---', 'Copy link'])
    })

    it('leaves out detected browsers when detection is off, and keeps added ones', () => {
        const items = buildOpenInItems(URL, settings({ enabled: false, browsers: [FIREFOX_DEV] }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Firefox Dev', '---', 'Copy link'])
    })

    it('makes labels unique across detected and added browsers', () => {
        const added = [{ name: 'Firefox', program: 'firefox', args: [] }, { name: 'firefox', program: 'firefox', args: ['-P', 'work'] }]
        const items = buildOpenInItems(URL, settings({ browsers: added }), [FIREFOX], actions())
        expect(labels(items)).toEqual(['Firefox', 'Firefox (2)', 'firefox (3)', '---', 'Copy link'])
    })

    it('starts the chosen browser and copies the link', () => {
        const act = actions()
        const items = buildOpenInItems(URL, settings({ browsers: [BRAVE_NIGHTLY] }), [FIREFOX], act)
        items[0].click!()
        expect(act.launch).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'firefox', name: 'Firefox', program: '/bin/firefox' }), URL)

        items[1].click!()
        const [launcher, url] = act.launch.mock.calls[1]
        expect(launcher).toMatchObject({ name: 'Brave Nightly', program: 'brave' })
        expect(buildArgs(launcher, url)).toEqual(['--nightly', URL])

        items[3].click!()
        expect(act.copy).toHaveBeenCalledWith(URL)
        expect(act.openDefault).not.toHaveBeenCalled()
    })

    it('names a renamed duplicate by its menu label when it is started', () => {
        const act = actions()
        const items = buildOpenInItems(URL, settings({ browsers: [{ name: 'Firefox', program: 'ff', args: [] }] }), [FIREFOX], act)
        items[1].click!()
        expect(act.launch.mock.calls[0][0]).toMatchObject({ name: 'Firefox (2)', program: 'ff' })
    })

    it('keeps the exit-code flag of a browser detected on macOS', () => {
        const act = actions()
        const safari: DetectedBrowser = { id: 'mac:/Applications/Safari.app', name: 'Safari', program: '/usr/bin/open', args: ['-a', '/Applications/Safari.app', URL_ARG], failsByExitCode: true, source: '/Applications/Safari.app' }
        buildOpenInItems(URL, settings(), [safari], act)[0].click!()
        expect(act.launch.mock.calls[0][0]).toMatchObject({ program: '/usr/bin/open', failsByExitCode: true })
    })

    it('still uses the captured link after the hovered link has gone', () => {
        const linkifier: { currentLink: unknown } = { currentLink: { link: { text: URL } } }
        const tab = { frontend: { xterm: { _core: { linkifier } }, getSelection: () => '' } }
        const act = actions()
        const items = buildOpenInItems(findLink(tab)!, settings(), [FIREFOX], act)

        // The native menu opens, the pointer leaves the terminal, xterm clears the link.
        linkifier.currentLink = undefined
        expect(findLink(tab)).toBeNull()

        items[0].click!()
        items[2].click!()
        expect(act.launch).toHaveBeenCalledWith(expect.anything(), URL)
        expect(act.copy).toHaveBeenCalledWith(URL)
    })
})

describe('uniqueLabels', () => {
    it('numbers repeated names', () => {
        expect(uniqueLabels(['Firefox', 'Firefox', 'Chrome', 'Firefox'])).toEqual(['Firefox', 'Firefox (2)', 'Chrome', 'Firefox (3)'])
    })

    it('avoids a number that is already a name, and the reserved labels', () => {
        expect(uniqueLabels(['Firefox (2)', 'Firefox', 'Firefox'])).toEqual(['Firefox (2)', 'Firefox', 'Firefox (3)'])
        expect(uniqueLabels(['Copy link', 'default browser'], ['Default browser', 'Copy link'])).toEqual(['Copy link (2)', 'default browser (2)'])
    })
})
