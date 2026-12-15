import { NgModule } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import TabbyCoreModule, { ConfigProvider, LogService, TabContextMenuItemProvider } from 'tabby-core'
import TabbyTerminalModule from 'tabby-terminal'
import { SettingsTabProvider } from 'tabby-settings'
import { BrowserSelectSettingsTabComponent } from './components/browserSelectSettingsTab.component'
import { OpenInContextMenu } from './contextMenu'
import { BrowserDetectionService } from './detect/service'
import { BrowserSelectConfigProvider } from './settings'
import { BrowserSelectSettingsTabProvider } from './settingsTab'
import { BROWSER_SELECT_VERSION } from './version'

/** Root Angular module that Tabby loads for the browser-select plugin. */
@NgModule({
    imports: [CommonModule, FormsModule, TabbyCoreModule, TabbyTerminalModule],
    providers: [
        { provide: TabContextMenuItemProvider, useClass: OpenInContextMenu, multi: true },
        { provide: ConfigProvider, useClass: BrowserSelectConfigProvider, multi: true },
        { provide: SettingsTabProvider, useClass: BrowserSelectSettingsTabProvider, multi: true },
    ],
    declarations: [BrowserSelectSettingsTabComponent],
})
export default class BrowserSelectModule {
    // Injecting the detection service creates it, which starts the first
    // detection in the background as soon as the config is loaded.
    constructor (log: LogService, _detection: BrowserDetectionService) {
        log.create('browser-select').info(`browser-select plugin loaded v${BROWSER_SELECT_VERSION}`)
    }
}
