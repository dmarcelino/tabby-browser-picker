import { describe, expect, it, Mock, vi } from 'vitest'
import { URL_ARG } from '../launch'
import { BrowserDetection, pickDetector } from './detection'
import type { DetectedBrowser, DetectionResult } from './types'

const FIREFOX: DetectedBrowser = { id: 'linux:firefox.desktop', name: 'Firefox', program: 'firefox', args: [URL_ARG], source: '/usr/share/applications/firefox.desktop' }

/** A detector whose runs finish when the test says so. */
function controlledDetector (): { detect: Mock<() => Promise<DetectionResult>>, finish (result: DetectionResult): void, fail (error: Error): void } {
    const pending: { resolve (r: DetectionResult): void, reject (e: Error): void }[] = []
    return {
        detect: vi.fn(() => new Promise<DetectionResult>((resolve, reject) => pending.push({ resolve, reject }))),
        finish: result => pending.shift()!.resolve(result),
        fail: error => pending.shift()!.reject(error),
    }
}

describe('BrowserDetection', () => {
    it('starts a detection and publishes its result', async () => {
        const detector = controlledDetector()
        const log = { warn: vi.fn() }
        const detection = new BrowserDetection({ detect: detector.detect, isEnabled: () => true, log })
        const changes = vi.fn()
        detection.changed$.subscribe(changes)

        const run = detection.detect()
        expect(detector.detect).toHaveBeenCalledTimes(1)
        expect(detection.detecting).toBe(true)
        expect(changes).toHaveBeenCalledTimes(1)

        detector.finish({ browsers: [FIREFOX], failures: [] })
        await run
        expect(detection.detecting).toBe(false)
        expect(detection.browsers).toEqual([FIREFOX])
        expect(changes).toHaveBeenCalledTimes(2)
        expect(log.warn).not.toHaveBeenCalled()
    })

    it('does not call the detector when detection is off', async () => {
        const detector = controlledDetector()
        const detection = new BrowserDetection({ detect: detector.detect, isEnabled: () => false, log: { warn: vi.fn() } })
        await detection.detect()
        expect(detector.detect).not.toHaveBeenCalled()
        expect(detection.detecting).toBe(false)
        expect(detection.browsers).toEqual([])
    })

    it('reads the setting on every run, so turning detection off stops further detection', async () => {
        let enabled = true
        const detect = vi.fn(async () => ({ browsers: [FIREFOX], failures: [] }))
        const detection = new BrowserDetection({ detect, isEnabled: () => enabled, log: { warn: vi.fn() } })
        await detection.detect()
        enabled = false
        await detection.detect()
        expect(detect).toHaveBeenCalledTimes(1)
    })

    it('does not start a second run while one is running', async () => {
        const detector = controlledDetector()
        const detection = new BrowserDetection({ detect: detector.detect, isEnabled: () => true, log: { warn: vi.fn() } })
        const first = detection.detect()
        const second = detection.detect()
        expect(second).toBe(first)
        expect(detector.detect).toHaveBeenCalledTimes(1)
        detector.finish({ browsers: [], failures: [] })
        await first

        const third = detection.detect()
        expect(detector.detect).toHaveBeenCalledTimes(2)
        detector.finish({ browsers: [FIREFOX], failures: [] })
        await third
        expect(detection.browsers).toEqual([FIREFOX])
    })

    it('gives an empty result and one log line when the detector throws', async () => {
        const detector = controlledDetector()
        const log = { warn: vi.fn() }
        const detection = new BrowserDetection({ detect: detector.detect, isEnabled: () => true, log })
        const first = detection.detect()
        detector.finish({ browsers: [FIREFOX], failures: [] })
        await first

        const second = detection.detect()
        detector.fail(new Error('boom'))
        await expect(second).resolves.toBeUndefined()
        expect(detection.browsers).toEqual([])
        expect(detection.detecting).toBe(false)
        expect(log.warn).toHaveBeenCalledTimes(1)
        expect(log.warn).toHaveBeenCalledWith('Browser detection failed: boom')
    })

    it('gives an empty result when the detector throws before returning a promise', async () => {
        const log = { warn: vi.fn() }
        const detection = new BrowserDetection({ detect: () => { throw new Error('sync boom') }, isEnabled: () => true, log })
        await detection.detect()
        expect(detection.browsers).toEqual([])
        expect(log.warn).toHaveBeenCalledTimes(1)
    })

    it('logs one line per failed source and keeps what was found', async () => {
        const log = { warn: vi.fn() }
        const detect = async (): Promise<DetectionResult> => ({ browsers: [FIREFOX], failures: ['/a: EACCES', '/b: EACCES'] })
        const detection = new BrowserDetection({ detect, isEnabled: () => true, log })
        await detection.detect()
        expect(detection.browsers).toEqual([FIREFOX])
        expect(log.warn.mock.calls).toEqual([['Browser detection: /a: EACCES'], ['Browser detection: /b: EACCES']])
    })

    it('answers at once, with nothing, before the first detection finishes', () => {
        const detector = controlledDetector()
        const detection = new BrowserDetection({ detect: detector.detect, isEnabled: () => true, log: { warn: vi.fn() } })
        expect(detection.browsers).toEqual([])
        void detection.detect()
        expect(detection.browsers).toEqual([])
        expect(detection.detecting).toBe(true)
    })

    it('does nothing on a platform without a detector', async () => {
        const detection = new BrowserDetection({ detect: null, isEnabled: () => true, log: { warn: vi.fn() } })
        await detection.detect()
        expect(detection.detecting).toBe(false)
        expect(detection.browsers).toEqual([])
    })
})

describe('pickDetector', () => {
    it("picks only the current platform's detector", () => {
        const detectors = { win32: 'windows', darwin: 'mac', linux: 'linux' }
        expect(pickDetector('win32', detectors)).toBe('windows')
        expect(pickDetector('darwin', detectors)).toBe('mac')
        expect(pickDetector('linux', detectors)).toBe('linux')
        expect(pickDetector('freebsd', detectors)).toBeNull()
    })
})
