import { Injectable } from '@angular/core'
import { ConfigService, LogService } from 'tabby-core'
import { currentSettings } from '../settings'
import { BrowserDetection, pickDetector } from './detection'
import { linuxDetector } from './linux'
import { macDetector } from './macos'
import { windowsDetector } from './windows'

/**
 * The detection the plugin uses in Tabby: the current platform's detector,
 * switched by the `browserPicker.detection.enabled` setting. The first
 * detection starts in the background once the config is loaded.
 */
@Injectable({ providedIn: 'root' })
export class BrowserDetectionService extends BrowserDetection {
    constructor (config: ConfigService, logService: LogService) {
        const log = logService.create('browser-picker')
        super({
            detect: pickDetector(process.platform, {
                win32: windowsDetector(log),
                darwin: macDetector(),
                linux: linuxDetector(),
            }),
            isEnabled: () => currentSettings(config).detection.enabled,
            log,
        })
        config.ready$.subscribe({
            complete: () => { void this.detect() },
            error: () => undefined,
        })
    }
}
