import { beforeEach, describe, expect, it, vi } from 'vitest'
import { hoveredLinkText, loadRegistry, resetAdapterWarnings } from './tabbyAdapter'

/** A tab shaped like Tabby's terminal tab around an xterm 5.5 or 6.0 terminal. */
function tabWithLinkifier (linkifier: unknown): unknown {
    return { frontend: { xterm: { _core: { linkifier } } } }
}

function link (text: unknown): unknown {
    return { link: { text, range: { start: { x: 1, y: 1 }, end: { x: 10, y: 1 } }, activate: () => undefined }, state: { isHovered: true } }
}

describe('hoveredLinkText', () => {
    const log = { warn: vi.fn() }

    beforeEach(() => {
        resetAdapterWarnings()
        log.warn.mockClear()
    })

    it('reads the link in the xterm 5.5 layout', () => {
        // xterm 5.5: CoreBrowserTerminal.linkifier is a Linkifier2 with a currentLink getter
        class Linkifier2 {
            protected _currentLink = link('https://example.com/a')
            get currentLink (): unknown { return this._currentLink }
        }
        expect(hoveredLinkText(tabWithLinkifier(new Linkifier2()), log)).toBe('https://example.com/a')
        expect(log.warn).not.toHaveBeenCalled()
    })

    it('reads the link in the xterm 6.0 layout', () => {
        // xterm 6.0: the class is called Linkifier; the member names are the same
        class Linkifier {
            protected _currentLink = link('https://example.com/docs')
            get currentLink (): unknown { return this._currentLink }
        }
        expect(hoveredLinkText(tabWithLinkifier(new Linkifier()), log)).toBe('https://example.com/docs')
        expect(log.warn).not.toHaveBeenCalled()
    })

    it('returns null without logging when no link is hovered', () => {
        expect(hoveredLinkText(tabWithLinkifier({ currentLink: undefined }), log)).toBeNull()
        expect(log.warn).not.toHaveBeenCalled()
    })

    it('returns null and logs when _core is missing', () => {
        expect(hoveredLinkText({ frontend: { xterm: {} } }, log)).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
        expect(log.warn.mock.calls[0][0]).toContain('_core')
    })

    it('returns null and logs when the linkifier is missing', () => {
        expect(hoveredLinkText({ frontend: { xterm: { _core: {} } } }, log)).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
        expect(log.warn.mock.calls[0][0]).toContain('linkifier')
    })

    it('returns null and logs when currentLink is gone', () => {
        expect(hoveredLinkText(tabWithLinkifier({}), log)).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
    })

    it('returns null and logs when the frontend or xterm is missing', () => {
        expect(hoveredLinkText({}, log)).toBeNull()
        expect(hoveredLinkText({ frontend: {} }, log)).toBeNull()
        expect(hoveredLinkText(undefined, log)).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
    })

    it('returns null and logs when the text is not a string', () => {
        expect(hoveredLinkText(tabWithLinkifier({ currentLink: link(42) }), log)).toBeNull()
        expect(hoveredLinkText(tabWithLinkifier({ currentLink: {} }), log)).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
    })

    it('returns null and logs when a getter throws', () => {
        const linkifier = { get currentLink (): unknown { throw new Error('boom') } }
        expect(hoveredLinkText(tabWithLinkifier(linkifier), log)).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
        expect(log.warn.mock.calls[0][0]).toContain('boom')
    })

    it('logs only once per session', () => {
        for (let i = 0; i < 3; i++) {
            expect(hoveredLinkText({ frontend: { xterm: {} } }, log)).toBeNull()
        }
        expect(log.warn).toHaveBeenCalledTimes(1)
    })

    it('does not throw when there is no logger or the logger throws', () => {
        expect(hoveredLinkText({})).toBeNull()
        resetAdapterWarnings()
        expect(hoveredLinkText({}, { warn: () => { throw new Error('log failed') } })).toBeNull()
    })
})

describe('loadRegistry', () => {
    const log = { warn: vi.fn() }
    const registry = {
        HK: { CU: 0x80000001, LM: 0x80000002 },
        getRegistryKey: () => null,
        listRegistrySubkeys: () => [],
    }

    beforeEach(() => {
        resetAdapterWarnings()
        log.warn.mockClear()
    })

    it('returns the module when it is present', () => {
        const requireFn = vi.fn(() => registry)
        expect(loadRegistry(log, requireFn)).toBe(registry)
        expect(requireFn).toHaveBeenCalledWith('windows-native-registry')
        expect(log.warn).not.toHaveBeenCalled()
    })

    it('returns null and logs once when the module is missing', () => {
        const requireFn = (): unknown => {
            throw Object.assign(new Error("Cannot find module 'windows-native-registry'"), { code: 'MODULE_NOT_FOUND' })
        }
        expect(loadRegistry(log, requireFn)).toBeNull()
        expect(loadRegistry(log, requireFn)).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
        expect(log.warn.mock.calls[0][0]).toContain('Cannot find module')
    })

    it('returns null and logs when the module throws on load', () => {
        expect(loadRegistry(log, () => { throw new Error('native.node is not a valid Win32 application') })).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
    })

    it('returns null when the module has an unexpected shape', () => {
        expect(loadRegistry(log, () => ({ HK: {} }))).toBeNull()
        expect(loadRegistry(log, () => undefined)).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
    })

    it('returns null outside a webpack bundle, where the runtime require does not exist', () => {
        expect(loadRegistry(log)).toBeNull()
        expect(log.warn).toHaveBeenCalledTimes(1)
    })
})
