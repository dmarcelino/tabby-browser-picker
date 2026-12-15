import { Observable, Subject } from 'rxjs'
import type { AdapterLog } from '../tabbyAdapter'
import { DetectedBrowser, DetectionResult, errorText } from './types'

export interface DetectionDeps {
    /** The current platform's detector, or `null` on a platform without one. */
    detect: (() => Promise<DetectionResult>) | null
    /** Whether the user has detection turned on. Read on every run. */
    isEnabled (): boolean
    log: AdapterLog
}

/**
 * Runs browser detection in the background and keeps the latest result in
 * memory (design Decision 9). Nothing here waits: the menu reads `browsers`
 * as it is at that moment.
 */
export class BrowserDetection {
    private latest: DetectedBrowser[] = []
    private running: Promise<void> | null = null
    private changed = new Subject<void>()

    constructor (private deps: DetectionDeps) { }

    /** The browsers found by the last finished detection. Empty until one finishes. */
    get browsers (): readonly DetectedBrowser[] {
        return this.latest
    }

    /** True while a detection is running. */
    get detecting (): boolean {
        return this.running !== null
    }

    /** Fires when `browsers` or `detecting` changes. */
    get changed$ (): Observable<void> {
        return this.changed
    }

    /**
     * Starts a detection in the background, unless detection is turned off or
     * one is already running (then that run is returned). The promise settles
     * when the run ends and never rejects.
     */
    detect (): Promise<void> {
        if (this.running) {
            return this.running
        }
        let enabled = true
        try {
            enabled = this.deps.isEnabled()
        } catch { /* settings can't be read: keep the default, which is on */ }
        if (!enabled || !this.deps.detect) {
            return Promise.resolve()
        }
        const run = this.run(this.deps.detect).then(() => {
            this.running = null
            this.changed.next()
        })
        this.running = run
        this.changed.next()
        return run
    }

    private async run (detect: () => Promise<DetectionResult>): Promise<void> {
        try {
            const result = await detect()
            this.latest = result.browsers
            for (const failure of result.failures) {
                this.warn(`Browser detection: ${failure}`)
            }
        } catch (error) {
            this.latest = []
            this.warn(`Browser detection failed: ${errorText(error)}`)
        }
    }

    private warn (message: string): void {
        try {
            this.deps.log.warn(message)
        } catch { /* logging must never break detection */ }
    }
}

/** Picks the detector for `platform`. Only that one ever runs. */
export function pickDetector<T> (platform: string, detectors: { win32: T, darwin: T, linux: T }): T | null {
    return platform === 'win32' || platform === 'darwin' || platform === 'linux' ? detectors[platform] : null
}
