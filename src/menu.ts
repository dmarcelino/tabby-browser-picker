import type { MenuItemOptions } from 'tabby-core'
import { browserRows } from './browserOrder'
import type { DetectedBrowser } from './detect/types'
import { fromAddedBrowser, Launcher } from './launch'
import type { BrowserPickerSettings } from './settings'

/** The submenu's label, and the start of each browser entry's label ("Open in Firefox"). */
export const OPEN_IN_LABEL = 'Open in'
export const OPEN_IN_DEFAULT_LABEL = 'Open in default browser'
export const COPY_LINK_LABEL = 'Copy link'

/** Up to this many browsers are all listed directly. */
export const MAX_DIRECT = 4
/** With more browsers, this many are listed directly, next to the submenu that holds them all. */
export const DIRECT_WITH_SUBMENU = 2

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
 * Makes each name occur once: a second "Firefox" becomes "Firefox (2)", a
 * third "Firefox (3)". Names are compared without regard to case, because
 * Tabby master derives command IDs from the lowercased label and only the
 * first item with a given ID is kept.
 */
export function uniqueLabels (names: readonly string[]): string[] {
    const used = new Set<string>()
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
 * The browsers the menu lists, in the order of the settings page: the rows of
 * `browserRows()` without hidden browsers. Added browsers without a program
 * are not in `settings` to begin with.
 */
function listedLaunchers (settings: BrowserPickerSettings, detected: readonly DetectedBrowser[]): Launcher[] {
    return browserRows(settings.browsers, detected, settings.detection.enabled).flatMap((row): Launcher[] => {
        if (row.kind === 'added') {
            return [fromAddedBrowser(row.browser, row.index)]
        }
        return settings.detection.hidden.includes(row.browser.id) ? [] : [row.browser]
    })
}

/**
 * The plugin's entries of the context menu for `url`, by the number of
 * browsers to list:
 *
 * - none: Open in default browser, Copy link
 * - up to `MAX_DIRECT`: "Open in <name>" for each, Copy link
 * - more: "Open in <name>" for the first `DIRECT_WITH_SUBMENU`, the "Open in"
 *   submenu with every browser by name, Copy link
 *
 * There are no separator items. Tabby sets one provider's items apart from
 * the next, and Tabby master drops a separator inside them.
 *
 * `url` is captured here. The handlers never look at the terminal again,
 * because the hovered link is gone once the native menu is open.
 */
export function buildOpenInItems (
    url: string,
    settings: BrowserPickerSettings,
    detected: readonly DetectedBrowser[],
    actions: MenuActions,
): MenuItemOptions[] {
    const copyLink: MenuItemOptions = { label: COPY_LINK_LABEL, click: () => actions.copy(url) }
    const launchers = listedLaunchers(settings, detected)
    if (!launchers.length) {
        return [{ label: OPEN_IN_DEFAULT_LABEL, click: () => actions.openDefault(url) }, copyLink]
    }
    const names = uniqueLabels(launchers.map(x => x.name))
    const entry = (index: number, label: string): MenuItemOptions => ({
        label,
        // The notification names the browser as the menu showed it.
        click: () => actions.launch({ ...launchers[index], name: names[index] }, url),
    })
    const withSubmenu = launchers.length > MAX_DIRECT
    const direct = names.slice(0, withSubmenu ? DIRECT_WITH_SUBMENU : MAX_DIRECT)
    return [
        ...direct.map((name, index) => entry(index, `${OPEN_IN_LABEL} ${name}`)),
        ...withSubmenu ? [{ label: OPEN_IN_LABEL, submenu: names.map((name, index) => entry(index, name)) }] : [],
        copyLink,
    ]
}
