import type { DetectedBrowser } from './detect/types'
// Types only: importing the settings module itself would load tabby-core.
import type { AddedBrowser, StoredEntry } from './settings'

/** One browser of the ordered list. `index` is the entry's position in the stored list. */
export type BrowserRow =
    | { kind: 'added', browser: AddedBrowser, index: number }
    /** `index` is `null` for a detected browser that has no placement yet. */
    | { kind: 'detected', browser: DetectedBrowser, index: number | null }

function byName (a: DetectedBrowser, b: DetectedBrowser): number {
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

/**
 * The browsers in order, for the menu and for the settings page:
 *
 * 1. The stored list, in order. An added browser is a row. A placement is a
 *    row when a browser with its ID is detected, and is skipped otherwise.
 *    Only the first placement of an ID counts.
 * 2. Then the detected browsers that have no placement, by name.
 *
 * With detection off there are no detected rows. Nothing is filtered here:
 * hidden browsers and added browsers without a program are rows too.
 */
export function browserRows (list: readonly StoredEntry[], detected: readonly DetectedBrowser[], detectionEnabled: boolean): BrowserRow[] {
    const unplaced = new Map<string, DetectedBrowser>()
    if (detectionEnabled) {
        for (const browser of detected) {
            if (!unplaced.has(browser.id)) {
                unplaced.set(browser.id, browser)
            }
        }
    }
    const rows: BrowserRow[] = []
    list.forEach((entry, index) => {
        if (!('detected' in entry)) {
            rows.push({ kind: 'added', browser: entry, index })
            return
        }
        const browser = unplaced.get(entry.detected)
        if (browser) {
            unplaced.delete(entry.detected)
            rows.push({ kind: 'detected', browser, index })
        }
    })
    for (const browser of [...unplaced.values()].sort(byName)) {
        rows.push({ kind: 'detected', browser, index: null })
    }
    return rows
}
