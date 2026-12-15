import { Subject } from 'rxjs'
import { describe, expect, it, vi } from 'vitest'

vi.mock('tabby-core', () => ({ ConfigService: class ConfigService {}, ConfigProvider: class ConfigProvider {} }))
vi.mock('../detect/service', () => ({ BrowserDetectionService: class BrowserDetectionService {} }))

import { URL_ARG } from '../launch'
import { currentSettings } from '../settings'
import { BrowserSelectSettingsTabComponent } from './browserSelectSettingsTab.component'

const EDGE = { id: 'win:Microsoft Edge', name: 'Microsoft Edge', program: 'C:\\e\\msedge.exe', args: [URL_ARG], source: 'HKLM\\SOFTWARE\\Clients\\StartMenuInternet\\Microsoft Edge' }
const FIREFOX = { id: 'win:Firefox', name: 'Firefox', program: 'C:\\f\\firefox.exe', args: [URL_ARG], source: 'HKLM\\SOFTWARE\\Clients\\StartMenuInternet\\Firefox' }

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
    it('lists the detected browsers by name', () => {
        expect(setup().component.detected.map(x => x.name)).toEqual(['Firefox', 'Microsoft Edge'])
    })

    it('adds a browser and edits its fields', () => {
        const { component, config } = setup({ detection: { enabled: true, hidden: [] }, browsers: [] })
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
        expect(currentSettings(config).browsers.map(x => x.name)).toEqual(['Edge Beta'])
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

    it('reorders browsers and ignores a move past either end', () => {
        const { component, config } = setup({ browsers: [
            { name: 'A', program: 'a', args: [] },
            { name: 'B', program: 'b', args: [] },
            { name: 'C', program: 'c', args: [] },
        ] })
        const names = (): string[] => config.store.browserSelect.browsers.map((x: any) => x.name)
        component.moveBrowser(0, 1)
        expect(names()).toEqual(['B', 'A', 'C'])
        component.moveBrowser(2, -1)
        expect(names()).toEqual(['B', 'C', 'A'])
        component.moveBrowser(0, -1)
        component.moveBrowser(2, 1)
        expect(names()).toEqual(['B', 'C', 'A'])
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
                browsers: [{ name: '', program: '', args: [] }],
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
