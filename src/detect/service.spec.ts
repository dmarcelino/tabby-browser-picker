import { AsyncSubject } from 'rxjs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('tabby-core', () => ({ ConfigService: class ConfigService {}, LogService: class LogService {}, ConfigProvider: class ConfigProvider {} }))

const detectors = vi.hoisted(() => ({ win: vi.fn(), mac: vi.fn(), linux: vi.fn() }))
vi.mock('./windows', () => ({ windowsDetector: () => detectors.win }))
vi.mock('./macos', () => ({ macDetector: () => detectors.mac }))
vi.mock('./linux', () => ({ linuxDetector: () => detectors.linux }))

import { BrowserDetectionService } from './service'

function current (): ReturnType<typeof vi.fn> {
    return process.platform === 'win32' ? detectors.win : process.platform === 'darwin' ? detectors.mac : detectors.linux
}

function setup (enabled: boolean): { ready: AsyncSubject<boolean>, service: BrowserDetectionService } {
    const ready = new AsyncSubject<boolean>()
    const config: any = { ready$: ready, store: { browserPicker: { detection: { enabled, hidden: [] }, browsers: [] } } }
    const logService: any = { create: () => ({ warn: vi.fn() }) }
    return { ready, service: new BrowserDetectionService(config, logService) }
}

describe('BrowserDetectionService', () => {
    beforeEach(() => {
        for (const detector of Object.values(detectors)) {
            detector.mockReset()
            detector.mockResolvedValue({ browsers: [], failures: [] })
        }
    })

    it('starts detecting when the config is loaded, with only the current platform\'s detector', async () => {
        const { ready, service } = setup(true)
        expect(current()).not.toHaveBeenCalled()
        ready.next(true)
        ready.complete()
        expect(current()).toHaveBeenCalledTimes(1)
        await service.detect()
        const calls = detectors.win.mock.calls.length + detectors.mac.mock.calls.length + detectors.linux.mock.calls.length
        expect(calls).toBe(1)
    })

    it('does not detect on load when detection is off', () => {
        const { ready } = setup(false)
        ready.next(true)
        ready.complete()
        expect(current()).not.toHaveBeenCalled()
    })
})
