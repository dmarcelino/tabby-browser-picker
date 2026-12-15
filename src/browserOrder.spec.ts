import { describe, expect, it } from 'vitest'
import { browserRows } from './browserOrder'
import type { DetectedBrowser } from './detect/types'
import { URL_ARG } from './launch'
import type { StoredEntry } from './settings'

function detected (id: string, name: string): DetectedBrowser {
    return { id, name, program: `/bin/${id}`, args: [URL_ARG], source: id }
}

function added (name: string, program = name.toLowerCase()): StoredEntry {
    return { name, program, args: [] }
}

const CHROME = detected('chrome', 'Chrome')
const EDGE = detected('edge', 'Edge')
const FIREFOX = detected('firefox', 'Firefox')

/** Each row as `name@index`, with `-` for a detected browser without a placement. */
function shown (list: StoredEntry[], found: DetectedBrowser[], enabled = true): string[] {
    return browserRows(list, found, enabled).map(row => `${row.browser.name}@${row.index ?? '-'}`)
}

describe('browserRows', () => {
    it('lists detected browsers by name, then by ID, when nothing is stored', () => {
        const twins = [detected('b', 'Zen'), detected('a', 'zen')]
        expect(shown([], [FIREFOX, ...twins, CHROME, EDGE])).toEqual(['Chrome@-', 'Edge@-', 'Firefox@-', 'zen@-', 'Zen@-'])
    })

    it('does not change the lists it is given', () => {
        const found = [FIREFOX, CHROME]
        const list: StoredEntry[] = [{ detected: 'firefox' }]
        browserRows(list, found, true)
        expect(found).toEqual([FIREFOX, CHROME])
        expect(list).toEqual([{ detected: 'firefox' }])
    })

    it('follows the stored order of placements and added browsers', () => {
        const list = [{ detected: 'firefox' }, added('Firefox Dev'), { detected: 'chrome' }, added('Brave Nightly')]
        expect(shown(list, [CHROME, FIREFOX])).toEqual(['Firefox@0', 'Firefox Dev@1', 'Chrome@2', 'Brave Nightly@3'])
    })

    it('puts detected browsers without a placement last, by name', () => {
        const list = [{ detected: 'firefox' }, added('Firefox Dev')]
        expect(shown(list, [FIREFOX, EDGE, CHROME])).toEqual(['Firefox@0', 'Firefox Dev@1', 'Chrome@-', 'Edge@-'])
    })

    it('skips a placement whose browser is not detected', () => {
        const list = [{ detected: 'edge' }, { detected: 'chrome' }, { detected: 'firefox' }]
        expect(shown(list, [FIREFOX, EDGE])).toEqual(['Edge@0', 'Firefox@2'])
        expect(shown(list, [FIREFOX, EDGE, CHROME])).toEqual(['Edge@0', 'Chrome@1', 'Firefox@2'])
    })

    it('counts an ID that is placed twice once, at its first place', () => {
        const list = [{ detected: 'firefox' }, added('Firefox Dev'), { detected: 'firefox' }]
        expect(shown(list, [FIREFOX])).toEqual(['Firefox@0', 'Firefox Dev@1'])
    })

    it('lists a browser that detection reports twice once', () => {
        expect(shown([], [FIREFOX, { ...FIREFOX, source: 'again' }])).toEqual(['Firefox@-'])
    })

    it('lists only the added browsers, in stored order, when detection is off', () => {
        const list = [{ detected: 'firefox' }, added('Firefox Dev'), { detected: 'chrome' }, added('Brave Nightly')]
        expect(shown(list, [CHROME, FIREFOX], false)).toEqual(['Firefox Dev@1', 'Brave Nightly@3'])
    })

    it('puts added browsers before the detected ones when the stored list holds added browsers only', () => {
        expect(shown([added('Firefox Dev')], [FIREFOX, CHROME])).toEqual(['Firefox Dev@0', 'Chrome@-', 'Firefox@-'])
    })

    it('keeps added browsers that have no program yet', () => {
        expect(shown([{ name: '', program: '', args: [] }], [])).toEqual(['@0'])
    })
})
