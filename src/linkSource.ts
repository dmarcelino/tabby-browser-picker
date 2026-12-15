import { AdapterLog, hoveredLinkText } from './tabbyAdapter'
import { toWebUrl } from './url'

/** The part of a terminal tab `findLink` uses besides the adapter. */
interface TabWithSelection {
    frontend?: { getSelection? (): unknown }
}

/**
 * Picks the link for the context menu: the link under the pointer if it is a
 * web link, otherwise the selection if it is exactly one web link.
 */
export function findLink (tab: unknown, log?: AdapterLog): string | null {
    const hovered = hoveredLinkText(tab, log)
    if (hovered !== null) {
        const url = toWebUrl(hovered, { allowInnerWhitespace: true })
        if (url) {
            return url
        }
    }
    try {
        const selection = (tab as TabWithSelection | null | undefined)?.frontend?.getSelection?.()
        return toWebUrl(selection)
    } catch {
        return null
    }
}
