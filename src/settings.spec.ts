import { describe, expect, it, vi } from 'vitest'

vi.mock('tabby-core', () => ({ ConfigProvider: class ConfigProvider {} }))

import { BrowserPickerConfigProvider, currentSettings, isPlacement, storedList } from './settings'

const DEFAULTS = { detection: { enabled: true, hidden: [] }, browsers: [] }

describe('BrowserPickerConfigProvider', () => {
    it('provides the browserPicker defaults', () => {
        expect(new BrowserPickerConfigProvider().defaults).toEqual({ browserPicker: DEFAULTS })
    })
})

describe('currentSettings', () => {
    it('uses the defaults when the section is missing', () => {
        expect(currentSettings({ store: {} })).toEqual(DEFAULTS)
        expect(currentSettings({ store: undefined })).toEqual(DEFAULTS)
        expect(currentSettings({ store: { browserPicker: 'nonsense' } })).toEqual(DEFAULTS)
    })

    it('reads valid settings', () => {
        const store = {
            browserPicker: {
                detection: { enabled: false, hidden: ['win:Firefox'] },
                browsers: [{ name: 'Firefox Dev', program: 'open', args: ['-a', 'Firefox Developer Edition', '%u'] }],
            },
        }
        expect(currentSettings({ store })).toEqual(store.browserPicker)
    })

    it('drops an added browser with an empty program', () => {
        const store = { browserPicker: { browsers: [
            { name: 'No program', program: '', args: [] },
            { name: 'Blank', program: '   ', args: [] },
            { name: 'Missing' },
            { name: 'Kept', program: 'firefox', args: [] },
            'nonsense',
        ] } }
        expect(currentSettings({ store }).browsers).toEqual([{ name: 'Kept', program: 'firefox', args: [] }])
    })

    it('names a browser without a name after its program file', () => {
        const store = { browserPicker: { browsers: [
            { name: '', program: 'C:\\Program Files\\Mozilla Firefox\\firefox.exe', args: [] },
            { name: '  ', program: '/usr/bin/chromium', args: [] },
            { program: 'open', args: [] },
        ] } }
        expect(currentSettings({ store }).browsers).toMatchObject([{ name: 'firefox.exe' }, { name: 'chromium' }, { name: 'open' }])
    })

    it('treats non-array args as no arguments', () => {
        const store = { browserPicker: { browsers: [
            { name: 'A', program: 'a', args: '--new-window %u' },
            { name: 'B', program: 'b' },
            { name: 'C', program: 'c', args: ['--ok', 7, null, '%u'] },
        ] } }
        expect(currentSettings({ store }).browsers).toMatchObject([{ args: [] }, { args: [] }, { args: ['--ok', '%u'] }])
    })

    it('reads a placement of a detected browser, and leaves the added browser next to it as it is', () => {
        const store = { browserPicker: { browsers: [
            { detected: 'win:Microsoft Edge' },
            { name: 'Firefox Dev', program: 'firefox-dev', args: ['%u'] },
        ] } }
        expect(currentSettings({ store }).browsers).toEqual([
            { detected: 'win:Microsoft Edge' },
            { name: 'Firefox Dev', program: 'firefox-dev', args: ['%u'] },
        ])
    })

    it('keeps only the ID of a placement', () => {
        const store = { browserPicker: { browsers: [{ detected: 'mac:/Applications/Safari.app', name: 'Safari', program: 'open', extra: 1 }] } }
        expect(currentSettings({ store }).browsers).toEqual([{ detected: 'mac:/Applications/Safari.app' }])
    })

    it('reads an entry with an empty or non-string detected as an added browser', () => {
        const store = { browserPicker: { browsers: [
            { detected: '', name: 'A', program: 'a', args: [] },
            { detected: 7, name: 'B', program: 'b', args: [] },
            { detected: null },
        ] } }
        expect(currentSettings({ store }).browsers).toEqual([
            { name: 'A', program: 'a', args: [] },
            { name: 'B', program: 'b', args: [] },
        ])
    })

    it('gives an empty list for a missing or invalid browsers value', () => {
        for (const browsers of [undefined, null, 'firefox', { detected: 'win:Firefox' }, 3]) {
            expect(currentSettings({ store: { browserPicker: { browsers } } }).browsers).toEqual([])
        }
    })

    it('reads the config example of the README as two placements and one added browser', () => {
        // The same values as "In the config file" in README.md.
        const store = { browserPicker: {
            detection: { enabled: true, hidden: ['win:IEXPLORE.EXE'] },
            browsers: [
                { detected: 'win:Microsoft Edge' },
                { name: 'Firefox (work)', program: 'C:\\Program Files\\Mozilla Firefox\\firefox.exe', args: ['-P', 'work'] },
                { detected: 'win:Google Chrome' },
            ],
        } }
        const settings = currentSettings({ store })
        expect(settings.browsers.map(isPlacement)).toEqual([true, false, true])
        expect(settings).toEqual(store.browserPicker)
    })

    it('treats a non-array hidden list as nothing hidden', () => {
        expect(currentSettings({ store: { browserPicker: { detection: { enabled: true, hidden: 'win:Firefox' } } } }).detection)
            .toEqual({ enabled: true, hidden: [] })
    })

    it('treats an invalid detection section as enabled', () => {
        expect(currentSettings({ store: { browserPicker: { detection: null } } }).detection).toEqual({ enabled: true, hidden: [] })
        expect(currentSettings({ store: { browserPicker: { detection: { enabled: 'no' } } } }).detection).toEqual({ enabled: true, hidden: [] })
    })

    it('does not throw when the store throws', () => {
        const config = { get store (): any { throw new Error('not loaded') } }
        expect(currentSettings(config)).toEqual(DEFAULTS)
    })
})

describe('storedList', () => {
    it('keeps entries the settings page is still editing', () => {
        const store = { browserPicker: { browsers: [{ name: '', program: '', args: [] }, { name: 'X', program: 3 }] } }
        expect(storedList({ store })).toEqual([{ name: '', program: '', args: [] }, { name: 'X', program: '', args: [] }])
    })

    it('keeps placements where they are', () => {
        const store = { browserPicker: { browsers: [{ name: '', program: '', args: [] }, { detected: 'linux:firefox.desktop' }, 'nonsense'] } }
        expect(storedList({ store })).toEqual([{ name: '', program: '', args: [] }, { detected: 'linux:firefox.desktop' }])
    })
})
