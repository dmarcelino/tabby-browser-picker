import { Injectable, NgZone } from '@angular/core'
import { BaseTabComponent, ConfigService, Logger, LogService, MenuItemOptions, NotificationsService, PlatformService, TabContextMenuItemProvider } from 'tabby-core'
import { BaseTerminalTabComponent } from 'tabby-terminal'
import { BrowserDetectionService } from './detect/service'
import { launchBrowser } from './launch'
import { findLink } from './linkSource'
import { buildOpenInItems } from './menu'
import { currentSettings } from './settings'

/**
 * Adds the plugin's entries ("Open in <browser>" and "Copy link") to the
 * terminal's context menu when a web link is under the pointer or selected.
 * Tabby sets them apart from the other entries as a group of their own. In
 * every other case it adds nothing, and it never throws, so the menu Tabby
 * built stays as it is.
 */
@Injectable()
export class OpenInContextMenu extends TabContextMenuItemProvider {
    // Right after Tabby's Copy and Paste (-10 in v1.0.238; -10 and -9.9 on master).
    weight = -9

    private log: Logger

    constructor (
        private config: ConfigService,
        private platform: PlatformService,
        private notifications: NotificationsService,
        private detection: BrowserDetectionService,
        private zone: NgZone,
        logService: LogService,
    ) {
        super()
        this.log = logService.create('browser-picker')
    }

    async getItems (tab: BaseTabComponent, tabHeader?: boolean): Promise<MenuItemOptions[]> {
        try {
            if (tabHeader || !(tab instanceof BaseTerminalTabComponent)) {
                return []
            }
            const url = findLink(tab, this.log)
            if (!url) {
                return []
            }
            return buildOpenInItems(url, currentSettings(this.config), this.detection.browsers, {
                openDefault: link => this.platform.openExternal(link),
                copy: link => this.platform.setClipboard({ text: link }),
                launch: (launcher, link) => launchBrowser(launcher, link, {
                    // The failure arrives from a Node process event, outside Angular's zone.
                    notifyError: message => this.zone.run(() => this.notifications.error(message)),
                }),
            })
        } catch (error) {
            try {
                this.log.warn('Could not build the menu entries:', error)
            } catch { /* nothing more to do */ }
            return []
        }
    }
}
