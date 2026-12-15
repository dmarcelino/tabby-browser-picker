import type { MenuItemOptions } from 'tabby-core'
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

/** The labels, with `---` for a separator and ` >` after a submenu's label. */
function labels (items: MenuItemOptions[]): string[] {
    return items.map(item => item.type === 'separator' ? '---' : item.submenu ? `${item.label!} >` : item.label!)
}

/** The submenu of the "Open in" item. */
function submenu (items: MenuItemOptions[]): MenuItemOptions[] {
    return items.find(item => item.label === 'Open in')!.submenu!
}

const FIREFOX = detected('firefox', 'Firefox')
const CHROME = detected('chrome', 'Chrome')
const EDGE = detected('edge', 'Edge')
const BRAVE = detected('brave', 'Brave')
const VIVALDI = detected('vivaldi', 'Vivaldi')
const FIVE = [EDGE, CHROME, FIREFOX, BRAVE, VIVALDI]
/** Places the five browsers in the order Edge, Chrome, Firefox, Brave, Vivaldi. */
const FIVE_PLACED = FIVE.map(browser => ({ detected: browser.id }))
const FIREFOX_DEV = { name: 'Firefox Dev', program: 'firefox-dev', args: [] }
const BRAVE_NIGHTLY = { name: 'Brave Nightly', program: 'brave', args: ['--nightly', '%u'] }

describe('buildOpenInItems', () => {
    it('lists Open in default browser and Copy link when nothing is detected or added', () => {
        const act = actions()
        const items = buildOpenInItems(URL, settings(), [], act)
        expect(labels(items)).toEqual(['Open in default browser', 'Copy link'])
        items[0].click!()
        expect(act.openDefault).toHaveBeenCalledWith(URL)
        expect(act.launch).not.toHaveBeenCalled()
    })

    it('lists one browser directly', () => {
        expect(labels(buildOpenInItems(URL, settings(), [FIREFOX], actions()))).toEqual(['Open in Firefox', 'Copy link'])
    })

    it('lists four browsers directly, in the stored order, without a submenu', () => {
        const browsers = [{ detected: 'chrome' }, { detected: 'firefox' }, FIREFOX_DEV, BRAVE_NIGHTLY]
        const items = buildOpenInItems(URL, settings({ browsers }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Open in Chrome', 'Open in Firefox', 'Open in Firefox Dev', 'Open in Brave Nightly', 'Copy link'])
    })

    it('lists the first two of five browsers directly, and all five in the submenu', () => {
        const items = buildOpenInItems(URL, settings({ browsers: FIVE_PLACED }), FIVE, actions())
        expect(labels(items)).toEqual(['Open in Edge', 'Open in Chrome', 'Open in >', 'Copy link'])
        expect(labels(submenu(items))).toEqual(['Edge', 'Chrome', 'Firefox', 'Brave', 'Vivaldi'])
    })

    it('lists four directly when one of five detected browsers is hidden', () => {
        const items = buildOpenInItems(URL, settings({ browsers: FIVE_PLACED, hidden: ['firefox'] }), FIVE, actions())
        expect(labels(items)).toEqual(['Open in Edge', 'Open in Chrome', 'Open in Brave', 'Open in Vivaldi', 'Copy link'])
    })

    it('never returns a separator', () => {
        for (const found of [[], [FIREFOX], FIVE]) {
            const items = buildOpenInItems(URL, settings(), found, actions())
            expect([...items, ...items.flatMap(item => item.submenu ?? [])].some(item => item.type === 'separator')).toBe(false)
        }
    })

    it('lists added browsers before detected browsers that have no placement', () => {
        const items = buildOpenInItems(URL, settings({ browsers: [FIREFOX_DEV] }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Open in Firefox Dev', 'Open in Chrome', 'Open in Firefox', 'Copy link'])
    })

    it('lists only an added browser and Copy link when nothing is detected', () => {
        expect(labels(buildOpenInItems(URL, settings({ browsers: [FIREFOX_DEV] }), [], actions()))).toEqual(['Open in Firefox Dev', 'Copy link'])
    })

    it('lists the default browser when every detected browser is hidden and none is added', () => {
        const items = buildOpenInItems(URL, settings({ hidden: ['firefox', 'chrome'] }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Open in default browser', 'Copy link'])
    })

    it('lists the default browser when detection is off and none is added', () => {
        const items = buildOpenInItems(URL, settings({ enabled: false, browsers: [{ detected: 'firefox' }] }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Open in default browser', 'Copy link'])
    })

    it('sorts unplaced detected browsers without regard to case and does not change the detected list', () => {
        const list = [detected('z', 'zen'), detected('b', 'Brave'), detected('a', 'arc')]
        expect(labels(buildOpenInItems(URL, settings(), list, actions()))).toEqual(['Open in arc', 'Open in Brave', 'Open in zen', 'Copy link'])
        expect(list.map(x => x.id)).toEqual(['z', 'b', 'a'])
    })

    it('leaves out hidden browsers', () => {
        const items = buildOpenInItems(URL, settings({ hidden: ['firefox', 'not-installed-now'] }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Open in Chrome', 'Copy link'])
    })

    it('leaves out detected browsers when detection is off, and keeps added ones', () => {
        const items = buildOpenInItems(URL, settings({ enabled: false, browsers: [FIREFOX_DEV] }), [FIREFOX, CHROME], actions())
        expect(labels(items)).toEqual(['Open in Firefox Dev', 'Copy link'])
    })

    it('makes names unique across detected and added browsers, in the order of the list', () => {
        const added = [{ name: 'Firefox', program: 'firefox', args: [] }, { name: 'firefox', program: 'firefox', args: ['-P', 'work'] }]
        const items = buildOpenInItems(URL, settings({ browsers: [{ detected: 'firefox' }, ...added] }), [FIREFOX], actions())
        expect(labels(items)).toEqual(['Open in Firefox', 'Open in Firefox (2)', 'Open in firefox (3)', 'Copy link'])
    })

    it('uses the same unique names in the submenu', () => {
        const browsers = [...FIVE_PLACED, { name: 'Firefox', program: 'ff', args: [] }]
        const items = buildOpenInItems(URL, settings({ browsers }), FIVE, actions())
        expect(labels(submenu(items))).toEqual(['Edge', 'Chrome', 'Firefox', 'Brave', 'Vivaldi', 'Firefox (2)'])
    })

    it('keeps the name of a browser called "Copy link" or "Default browser"', () => {
        const added = [{ name: 'Copy link', program: 'a', args: [] }, { name: 'Default browser', program: 'b', args: [] }]
        expect(labels(buildOpenInItems(URL, settings({ browsers: added }), [], actions())))
            .toEqual(['Open in Copy link', 'Open in Default browser', 'Copy link'])
        const items = buildOpenInItems(URL, settings({ browsers: [...added, ...FIVE_PLACED] }), FIVE, actions())
        expect(labels(submenu(items)).slice(0, 2)).toEqual(['Copy link', 'Default browser'])
    })

    it('starts the chosen browser and copies the link', () => {
        const act = actions()
        const items = buildOpenInItems(URL, settings({ browsers: [{ detected: 'firefox' }, BRAVE_NIGHTLY] }), [FIREFOX], act)
        items[0].click!()
        expect(act.launch).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'firefox', name: 'Firefox', program: '/bin/firefox' }), URL)

        items[1].click!()
        const [launcher, url] = act.launch.mock.calls[1]
        expect(launcher).toMatchObject({ name: 'Brave Nightly', program: 'brave' })
        expect(buildArgs(launcher, url)).toEqual(['--nightly', URL])

        items[2].click!()
        expect(act.copy).toHaveBeenCalledWith(URL)
        expect(act.openDefault).not.toHaveBeenCalled()
    })

    it('starts the same browser from a direct entry and from the submenu', () => {
        const act = actions()
        const items = buildOpenInItems(URL, settings({ browsers: FIVE_PLACED }), FIVE, act)
        items[1].click!()
        submenu(items)[1].click!()
        submenu(items)[4].click!()
        expect(act.launch.mock.calls.map(([launcher, url]) => [launcher.id, launcher.name, url]))
            .toEqual([['chrome', 'Chrome', URL], ['chrome', 'Chrome', URL], ['vivaldi', 'Vivaldi', URL]])
        items[3].click!()
        expect(act.copy).toHaveBeenCalledWith(URL)
    })

    it('gives each added browser its own launcher ID', () => {
        const act = actions()
        const items = buildOpenInItems(URL, settings({ browsers: [FIREFOX_DEV, { detected: 'firefox' }, BRAVE_NIGHTLY] }), [FIREFOX], act)
        items.slice(0, 3).forEach(item => item.click!())
        expect(new Set(act.launch.mock.calls.map(([launcher]) => launcher.id)).size).toBe(3)
    })

    it('names a renamed duplicate by its unique name when it is started', () => {
        const act = actions()
        const items = buildOpenInItems(URL, settings({ browsers: [{ detected: 'firefox' }, { name: 'Firefox', program: 'ff', args: [] }] }), [FIREFOX], act)
        expect(labels(items)).toEqual(['Open in Firefox', 'Open in Firefox (2)', 'Copy link'])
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
        items[1].click!()
        expect(act.launch).toHaveBeenCalledWith(expect.anything(), URL)
        expect(act.copy).toHaveBeenCalledWith(URL)
    })
})

describe('uniqueLabels', () => {
    it('numbers repeated names', () => {
        expect(uniqueLabels(['Firefox', 'Firefox', 'Chrome', 'Firefox'])).toEqual(['Firefox', 'Firefox (2)', 'Chrome', 'Firefox (3)'])
    })

    it('avoids a number that is already a name', () => {
        expect(uniqueLabels(['Firefox (2)', 'Firefox', 'Firefox'])).toEqual(['Firefox (2)', 'Firefox', 'Firefox (3)'])
    })

    it('compares names without regard to case', () => {
        expect(uniqueLabels(['Firefox', 'firefox'])).toEqual(['Firefox', 'firefox (2)'])
    })
})
