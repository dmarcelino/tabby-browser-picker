import { Subject } from 'rxjs'
import { describe, expect, it, vi } from 'vitest'

vi.mock('tabby-core', () => ({ ConfigService: class ConfigService {}, ConfigProvider: class ConfigProvider {} }))
vi.mock('../detect/service', () => ({ BrowserDetectionService: class BrowserDetectionService {} }))

import { URL_ARG } from '../launch'
import { currentSettings } from '../settings'
import { BrowserSelectSettingsTabComponent } from './browserSelectSettingsTab.component'

const EDGE = { id: 'win:Microsoft Edge', name: 'Microsoft Edge', program: 'C:\\e\\msedge.exe', args: [URL_ARG], source: 'HKLM\\SOFTWARE\\Clients\\StartMenuInternet\\Microsoft Edge' }
const FIREFOX = { id: 'win:Firefox', name: 'Firefox', program: 'C:\\f\\firefox.exe', args: [URL_ARG], source: 'HKLM\\SOFTWARE\\Clients\\StartMenuInternet\\Firefox' }

const BRAVE = { id: 'win:Brave', name: 'Brave', program: 'C:\\b\\brave.exe', args: [URL_ARG], source: 'HKLM\\SOFTWARE\\Clients\\StartMenuInternet\\Brave' }
const A = { name: 'A', program: 'a', args: [] }
const B = { name: 'B', program: 'b', args: [] }

/** The names of the rows, in the order shown. */
function names (component: BrowserSelectSettingsTabComponent): string[] {
    return component.rows.map(row => row.browser.name)
}

function setup (browserSelect?: any): { component: BrowserSelectSettingsTabComponent, config: any, detection: any, zone: any } {
    const config = { store: browserSelect === undefined ? {} : { browserSelect }, save: vi.fn(async () => undefined) }
    const changed = new Subject<void>()
    const detection = {
        browsers: [EDGE, FIREFOX],
        detecting: false,
        changed$: changed,
        changed,
        // Like the real service: does nothing while detection is turned off
        detect: vi.fn(async () => { if (!currentSettings(config).detection.enabled) { return } detection.ran++ }),
        ran: 0,
    }
    const zone = { run: vi.fn((fn: () => unknown) => fn()) }
    const component = new BrowserSelectSettingsTabComponent(config as any, detection as any, zone as any)
    return { component, config, detection, zone }
}

describe('BrowserSelectSettingsTabComponent', () => {
    it('lists the detected browsers by name when nothing is stored', () => {
        expect(names(setup().component)).toEqual(['Firefox', 'Microsoft Edge'])
    })

    it('lists the rows in the stored order, with unplaced detected browsers last', () => {
        const { component } = setup({ browsers: [{ detected: EDGE.id }, A] })
        expect(names(component)).toEqual(['Microsoft Edge', 'A', 'Firefox'])
        expect(component.rows.map(row => row.kind)).toEqual(['detected', 'added', 'detected'])
    })

    it('lists only the added browsers while detection is off', () => {
        const { component } = setup({ detection: { enabled: false, hidden: [] }, browsers: [{ detected: EDGE.id }, A] })
        expect(names(component)).toEqual(['A'])
    })

    it('moving a detected browser up places all shown detected browsers and swaps the two', () => {
        const { component, config } = setup({ browsers: [] })
        component.moveRow(1, -1)
        expect(config.store.browserSelect.browsers).toEqual([{ detected: EDGE.id }, { detected: FIREFOX.id }])
        expect(names(component)).toEqual(['Microsoft Edge', 'Firefox'])
        expect(config.save).toHaveBeenCalledTimes(1)
    })

    it('moves an added browser between two detected browsers', () => {
        const { component, config } = setup({ browsers: [A] })
        expect(names(component)).toEqual(['A', 'Firefox', 'Microsoft Edge'])
        component.moveRow(0, 1)
        expect(config.store.browserSelect.browsers).toEqual([{ detected: FIREFOX.id }, A, { detected: EDGE.id }])
        expect(names(component)).toEqual(['Firefox', 'A', 'Microsoft Edge'])
    })

    it('puts a browser that is detected after a move last', () => {
        const { component, detection } = setup({ browsers: [] })
        component.moveRow(1, -1)
        detection.browsers = [BRAVE, EDGE, FIREFOX]
        expect(names(component)).toEqual(['Microsoft Edge', 'Firefox', 'Brave'])
    })

    it('adds a browser as the last row, after the detected browsers', () => {
        const { component, config } = setup({ browsers: [] })
        component.addBrowser()
        expect(config.store.browserSelect.browsers).toEqual([{ detected: FIREFOX.id }, { detected: EDGE.id }, { name: '', program: '', args: [] }])
        expect(component.rows.map(row => row.kind)).toEqual(['detected', 'detected', 'added'])
    })

    it('lists browsers that are detected after a browser was added, with detection off or not finished, after it', () => {
        for (const start of [{ detection: { enabled: false, hidden: [] }, browsers: [] }, { browsers: [] }]) {
            const { component, config, detection } = setup(start)
            // Not finished yet: no result. Off: the page shows no detected browser.
            detection.browsers = start.detection ? detection.browsers : []
            component.addBrowser()
            component.setField(0, 'name', 'Firefox Dev')
            expect(config.store.browserSelect.browsers).toEqual([{ name: 'Firefox Dev', program: '', args: [] }])

            detection.browsers = [EDGE, FIREFOX]
            component.setDetectionEnabled(true)
            expect(names(component)).toEqual(['Firefox Dev', 'Firefox', 'Microsoft Edge'])
        }
    })

    it('keeps a placement whose browser is not detected where it is when other rows move', () => {
        const { component, config } = setup({ browsers: [{ detected: EDGE.id }, { detected: 'win:Gone' }, A, { detected: FIREFOX.id }] })
        expect(names(component)).toEqual(['Microsoft Edge', 'A', 'Firefox'])
        component.moveRow(2, -1)
        expect(config.store.browserSelect.browsers).toEqual([{ detected: EDGE.id }, { detected: 'win:Gone' }, { detected: FIREFOX.id }, A])
        component.moveRow(0, 1)
        expect(config.store.browserSelect.browsers).toEqual([{ detected: FIREFOX.id }, { detected: 'win:Gone' }, { detected: EDGE.id }, A])
        expect(names(component)).toEqual(['Firefox', 'Microsoft Edge', 'A'])
    })

    it('moves the added browsers that are shown while detection is off, and keeps the placements', () => {
        const { component, config } = setup({ detection: { enabled: false, hidden: [] }, browsers: [{ detected: EDGE.id }, A, { detected: FIREFOX.id }, B] })
        component.moveRow(1, -1)
        expect(config.store.browserSelect.browsers).toEqual([{ detected: EDGE.id }, B, { detected: FIREFOX.id }, A])
    })

    it('ignores a move of the first row up, of the last row down, and of a row that does not exist', () => {
        const { component, config } = setup({ browsers: [A] })
        component.moveRow(0, -1)
        component.moveRow(2, 1)
        component.moveRow(7, -1)
        component.moveRow(-1, 1)
        expect(config.store.browserSelect.browsers).toEqual([A])
        expect(config.save).not.toHaveBeenCalled()
    })

    it('writes no placements when hiding, showing, editing or removing', () => {
        const { component, config } = setup({ detection: { enabled: true, hidden: [] }, browsers: [A, B] })
        component.setHidden(EDGE.id, true)
        component.setHidden(EDGE.id, false)
        component.setField(0, 'name', 'A2')
        component.addArg(0)
        component.setArg(0, 0, '%u')
        component.removeArg(0, 0)
        component.removeBrowser(1)
        expect(config.store.browserSelect.browsers).toEqual([{ ...A, name: 'A2' }])
        expect(config.save).toHaveBeenCalledTimes(7)
    })

    it('edits and removes an added browser by its place in the stored list, and never a placement', () => {
        const { component, config } = setup({ browsers: [{ detected: EDGE.id }, A] })
        component.setField(1, 'name', 'A2')
        component.setField(0, 'name', 'not a browser')
        component.addArg(0)
        component.removeBrowser(0)
        component.removeBrowser(5)
        expect(config.store.browserSelect.browsers).toEqual([{ detected: EDGE.id }, { ...A, name: 'A2' }])
        expect(config.save).toHaveBeenCalledTimes(1)
        component.removeBrowser(1)
        expect(config.store.browserSelect.browsers).toEqual([{ detected: EDGE.id }])
    })

    it('adds a browser and edits its fields', () => {
        const { component, config, detection } = setup({ detection: { enabled: true, hidden: [] }, browsers: [] })
        detection.browsers = []
        component.addBrowser()
        expect(config.store.browserSelect.browsers).toEqual([{ name: '', program: '', args: [] }])
        component.setField(0, 'name', 'Edge Beta')
        component.setField(0, 'program', 'C:\\Program Files (x86)\\Microsoft\\Edge Beta\\Application\\msedge.exe')
        component.addArg(0)
        component.setArg(0, 0, '--profile-directory=Work')
        component.addArg(0)
        component.setArg(0, 1, '%u')
        expect(config.store.browserSelect.browsers).toEqual([{
            name: 'Edge Beta',
            program: 'C:\\Program Files (x86)\\Microsoft\\Edge Beta\\Application\\msedge.exe',
            args: ['--profile-directory=Work', '%u'],
        }])
        expect(config.save).toHaveBeenCalledTimes(7)
        expect(currentSettings(config).browsers).toMatchObject([{ name: 'Edge Beta' }])
    })

    it('removes an argument and a browser', () => {
        const { component, config } = setup({ browsers: [
            { name: 'A', program: 'a', args: ['-x', '-y', '%u'] },
            { name: 'B', program: 'b', args: [] },
        ] })
        component.removeArg(0, 1)
        expect(config.store.browserSelect.browsers[0].args).toEqual(['-x', '%u'])
        component.removeBrowser(0)
        expect(config.store.browserSelect.browsers).toEqual([{ name: 'B', program: 'b', args: [] }])
        expect(config.save).toHaveBeenCalledTimes(2)
    })

    it('stores the ID of a hidden browser and removes it when shown again', () => {
        const { component, config } = setup({ detection: { enabled: true, hidden: ['win:Old'] }, browsers: [] })
        component.setHidden(EDGE.id, true)
        expect(config.store.browserSelect.detection).toEqual({ enabled: true, hidden: ['win:Old', 'win:Microsoft Edge'] })
        expect(component.isHidden(EDGE.id)).toBe(true)
        component.setHidden(EDGE.id, true)
        expect(config.store.browserSelect.detection.hidden).toEqual(['win:Old', 'win:Microsoft Edge'])
        component.setHidden(EDGE.id, false)
        expect(config.store.browserSelect.detection.hidden).toEqual(['win:Old'])
        expect(component.isHidden(EDGE.id)).toBe(false)
        expect(config.save).toHaveBeenCalledTimes(3)
    })

    it('turning detection off stores it and stops further detection', () => {
        const { component, config, detection } = setup({ detection: { enabled: true, hidden: ['win:Firefox'] }, browsers: [] })
        component.setDetectionEnabled(false)
        expect(config.store.browserSelect.detection).toEqual({ enabled: false, hidden: ['win:Firefox'] })
        expect(component.detectionEnabled).toBe(false)
        expect(detection.detect).not.toHaveBeenCalled()
        component.detectAgain()
        expect(detection.ran).toBe(0)
    })

    it('turning detection on again stores it and detects', () => {
        const { component, config, detection } = setup({ detection: { enabled: false, hidden: [] }, browsers: [] })
        component.setDetectionEnabled(true)
        expect(config.store.browserSelect.detection.enabled).toBe(true)
        expect(detection.detect).toHaveBeenCalledTimes(1)
        expect(detection.ran).toBe(1)
    })

    it('Detect again calls the service once', () => {
        const { component, detection, config } = setup({ detection: { enabled: true, hidden: [] }, browsers: [] })
        component.detectAgain()
        expect(detection.detect).toHaveBeenCalledTimes(1)
        expect(config.save).not.toHaveBeenCalled()
    })

    it('creates the section when it is missing or invalid', () => {
        for (const broken of [undefined, 'nonsense', { detection: 'x', browsers: 'y' }]) {
            const { component, config } = setup(broken)
            component.setHidden(EDGE.id, true)
            component.addBrowser()
            expect(config.store.browserSelect).toEqual({
                detection: { enabled: true, hidden: ['win:Microsoft Edge'] },
                browsers: [{ detected: FIREFOX.id }, { detected: EDGE.id }, { name: '', program: '', args: [] }],
            })
        }
    })

    it('refreshes the page when detection changes, until it is destroyed', () => {
        const { component, detection, zone } = setup()
        component.ngOnInit()
        detection.changed.next()
        expect(zone.run).toHaveBeenCalledTimes(1)
        component.ngOnDestroy()
        detection.changed.next()
        expect(zone.run).toHaveBeenCalledTimes(1)
    })
})
