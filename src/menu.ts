import type { MenuItemOptions } from 'tabby-core'
import type { DetectedBrowser } from './detect/types'
import { fromAddedBrowser, Launcher } from './launch'
import type { BrowserSelectSettings } from './settings'

export const OPEN_IN_LABEL = 'Open in'
export const DEFAULT_BROWSER_LABEL = 'Default browser'
export const COPY_LINK_LABEL = 'Copy link'

/** What the menu entries do. The provider wires these to Tabby's services. */
export interface MenuActions {
    /** Opens the link the way a normal click does. */
    openDefault (url: string): void
    launch (launcher: Launcher, url: string): void
    copy (url: string): void
}

function labelKey (label: string): string {
    return label.trim().replace(/\s+/g, ' ').toLowerCase()
}

/**
 * Makes each name a label that occurs once: a second "Firefox" becomes
 * "Firefox (2)", a third "Firefox (3)". Labels are compared without regard
 * to case, because Tabby master derives command IDs from the lowercased
 * label and only the first item with a given ID is kept.
 */
export function uniqueLabels (names: readonly string[], reserved: readonly string[] = []): string[] {
    const used = new Set(reserved.map(labelKey))
    return names.map(name => {
        let label = name
        for (let n = 2; used.has(labelKey(label)); n++) {
            label = `${name} (${n})`
        }
        used.add(labelKey(label))
        return label
    })
}

/**
 * The entries of the "Open in" submenu for `url`, in this order: the detected
 * browsers that aren't hidden (by name), the added browsers (in the user's
 * order), a separator, Copy link.
 *
 * Default browser is listed only when there is no other browser, so that the
 * submenu never holds Copy link alone. With browsers listed it would repeat
 * one of them, or a plain click on the link.
 *
 * `url` is captured here. The handlers never look at the terminal again,
 * because the hovered link is gone once the native menu is open.
 */
export function buildOpenInItems (
    url: string,
    settings: BrowserSelectSettings,
    detected: readonly DetectedBrowser[],
    actions: MenuActions,
): MenuItemOptions[] {
    const shown = settings.detection.enabled
        ? detected
            .filter(browser => !settings.detection.hidden.includes(browser.id))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        : []
    const launchers: Launcher[] = [...shown, ...settings.browsers.map(fromAddedBrowser)]
    const labels = uniqueLabels(launchers.map(x => x.name), [DEFAULT_BROWSER_LABEL, COPY_LINK_LABEL])
    // "Default browser" stays a reserved label even when it is not shown, so that
    // a browser with that name keeps the same label whether or not the list is empty.
    const defaultBrowser: MenuItemOptions[] = launchers.length
        ? []
        : [{ label: DEFAULT_BROWSER_LABEL, click: () => actions.openDefault(url) }]
    return [
        ...defaultBrowser,
        ...launchers.map((launcher, index): MenuItemOptions => ({
            label: labels[index],
            // The notification names the browser as the menu showed it.
            click: () => actions.launch({ ...launcher, name: labels[index] }, url),
        })),
        { type: 'separator' },
        { label: COPY_LINK_LABEL, click: () => actions.copy(url) },
    ]
}
