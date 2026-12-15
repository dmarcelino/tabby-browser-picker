import { describe, expect, it, vi } from 'vitest'

vi.mock('tabby-core', () => ({ ConfigProvider: class ConfigProvider {} }))

import { BrowserSelectConfigProvider, currentSettings, storedBrowsers } from './settings'

const DEFAULTS = { detection: { enabled: true, hidden: [] }, browsers: [] }

describe('BrowserSelectConfigProvider', () => {
    it('provides the browserSelect defaults', () => {
        expect(new BrowserSelectConfigProvider().defaults).toEqual({ browserSelect: DEFAULTS })
    })
})

describe('currentSettings', () => {
    it('uses the defaults when the section is missing', () => {
        expect(currentSettings({ store: {} })).toEqual(DEFAULTS)
        expect(currentSettings({ store: undefined })).toEqual(DEFAULTS)
        expect(currentSettings({ store: { browserSelect: 'nonsense' } })).toEqual(DEFAULTS)
    })

    it('reads valid settings', () => {
        const store = {
            browserSelect: {
                detection: { enabled: false, hidden: ['win:Firefox'] },
                browsers: [{ name: 'Firefox Dev', program: 'open', args: ['-a', 'Firefox Developer Edition', '%u'] }],
            },
        }
        expect(currentSettings({ store })).toEqual(store.browserSelect)
    })

    it('drops an added browser with an empty program', () => {
        const store = { browserSelect: { browsers: [
            { name: 'No program', program: '', args: [] },
            { name: 'Blank', program: '   ', args: [] },
            { name: 'Missing' },
            { name: 'Kept', program: 'firefox', args: [] },
            'nonsense',
        ] } }
        expect(currentSettings({ store }).browsers).toEqual([{ name: 'Kept', program: 'firefox', args: [] }])
    })

    it('names a browser without a name after its program file', () => {
        const store = { browserSelect: { browsers: [
            { name: '', program: 'C:\\Program Files\\Mozilla Firefox\\firefox.exe', args: [] },
            { name: '  ', program: '/usr/bin/chromium', args: [] },
            { program: 'open', args: [] },
        ] } }
        expect(currentSettings({ store }).browsers.map(x => x.name)).toEqual(['firefox.exe', 'chromium', 'open'])
    })

    it('treats non-array args as no arguments', () => {
        const store = { browserSelect: { browsers: [
            { name: 'A', program: 'a', args: '--new-window %u' },
            { name: 'B', program: 'b' },
            { name: 'C', program: 'c', args: ['--ok', 7, null, '%u'] },
        ] } }
        expect(currentSettings({ store }).browsers.map(x => x.args)).toEqual([[], [], ['--ok', '%u']])
    })

    it('treats a non-array hidden list as nothing hidden', () => {
        expect(currentSettings({ store: { browserSelect: { detection: { enabled: true, hidden: 'win:Firefox' } } } }).detection)
            .toEqual({ enabled: true, hidden: [] })
    })

    it('treats an invalid detection section as enabled', () => {
        expect(currentSettings({ store: { browserSelect: { detection: null } } }).detection).toEqual({ enabled: true, hidden: [] })
        expect(currentSettings({ store: { browserSelect: { detection: { enabled: 'no' } } } }).detection).toEqual({ enabled: true, hidden: [] })
    })

    it('does not throw when the store throws', () => {
        const config = { get store (): any { throw new Error('not loaded') } }
        expect(currentSettings(config)).toEqual(DEFAULTS)
    })
})

describe('storedBrowsers', () => {
    it('keeps entries the settings page is still editing', () => {
        const store = { browserSelect: { browsers: [{ name: '', program: '', args: [] }, { name: 'X', program: 3 }] } }
        expect(storedBrowsers({ store })).toEqual([{ name: '', program: '', args: [] }, { name: 'X', program: '', args: [] }])
    })
})
