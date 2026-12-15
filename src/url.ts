/**
 * Decides what counts as a link the plugin handles (design Decision 5).
 * Links come from terminal output, possibly from a remote machine, so they
 * are untrusted: only http(s), and always in the normalized `href` form.
 */

export interface ToWebUrlOptions {
    /**
     * Accept whitespace inside the text and percent-encode it. Used for the
     * link under the pointer, which is one link by definition (an OSC 8
     * address may contain a space). The selection never gets this, so that
     * two URLs separated by a space are not taken for one.
     */
    allowInnerWhitespace?: boolean
}

/** Returns the normalized http(s) URL for `text`, or `null` if it isn't one. */
export function toWebUrl (text: unknown, options: ToWebUrlOptions = {}): string | null {
    if (typeof text !== 'string') {
        return null
    }
    const trimmed = text.trim()
    if (!trimmed) {
        return null
    }
    if (!options.allowInnerWhitespace && /\s/.test(trimmed)) {
        return null
    }
    let url: URL
    try {
        url = new URL(trimmed)
    } catch {
        return null
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return null
    }
    return url.href
}
