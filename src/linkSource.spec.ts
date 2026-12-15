import { beforeEach, describe, expect, it } from 'vitest'
import { findLink } from './linkSource'
import { resetAdapterWarnings } from './tabbyAdapter'

function tab (hovered: string | undefined, selection: string): unknown {
    return {
        frontend: {
            xterm: { _core: { linkifier: { currentLink: hovered === undefined ? undefined : { link: { text: hovered } } } } },
            getSelection: () => selection,
        },
    }
}

describe('findLink', () => {
    beforeEach(() => resetAdapterWarnings())

    it('prefers the hovered link over the selection', () => {
        expect(findLink(tab('https://example.com/hovered', 'https://example.com/selected'))).toBe('https://example.com/hovered')
    })

    it('uses the selection when no link is hovered', () => {
        expect(findLink(tab(undefined, ' https://example.com/a\n'))).toBe('https://example.com/a')
    })

    it('uses a URL selection when the hovered link is not a web link', () => {
        expect(findLink(tab('/var/log/syslog', 'https://example.com/a'))).toBe('https://example.com/a')
        expect(findLink(tab('ssh://host', 'https://example.com/a'))).toBe('https://example.com/a')
    })

    it('returns null when nothing is found', () => {
        expect(findLink(tab(undefined, ''))).toBeNull()
        expect(findLink(tab('/var/log/syslog', 'some text'))).toBeNull()
        expect(findLink(tab(undefined, 'see https://example.com/a'))).toBeNull()
    })

    it('percent-encodes a space in a hovered OSC 8 address', () => {
        expect(findLink(tab('https://example.com/a b', ''))).toBe('https://example.com/a%20b')
    })

    it('does not take two selected URLs for one', () => {
        expect(findLink(tab(undefined, 'https://example.com/a https://example.com/b'))).toBeNull()
    })

    it('falls back to the selection when the link cannot be read', () => {
        expect(findLink({ frontend: { getSelection: () => 'https://example.com/a' } })).toBe('https://example.com/a')
    })

    it('never throws', () => {
        expect(findLink(undefined)).toBeNull()
        expect(findLink({ frontend: { xterm: {}, getSelection: () => { throw new Error('boom') } } })).toBeNull()
    })
})
