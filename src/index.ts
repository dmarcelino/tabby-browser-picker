import { NgModule } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import TabbyCoreModule, { ConfigProvider, LogService, TabContextMenuItemProvider } from 'tabby-core'
import TabbyTerminalModule from 'tabby-terminal'
import { SettingsTabProvider } from 'tabby-settings'
import { BrowserPickerSettingsTabComponent } from './components/browserPickerSettingsTab.component'
import { OpenInContextMenu } from './contextMenu'
import { BrowserDetectionService } from './detect/service'
import { BrowserPickerConfigProvider } from './settings'
import { BrowserPickerSettingsTabProvider } from './settingsTab'
import { BROWSER_PICKER_VERSION } from './version'

/** Root Angular module that Tabby loads for the browser-picker plugin. */
@NgModule({
    imports: [CommonModule, FormsModule, TabbyCoreModule, TabbyTerminalModule],
    providers: [
        { provide: TabContextMenuItemProvider, useClass: OpenInContextMenu, multi: true },
        { provide: ConfigProvider, useClass: BrowserPickerConfigProvider, multi: true },
        { provide: SettingsTabProvider, useClass: BrowserPickerSettingsTabProvider, multi: true },
    ],
    declarations: [BrowserPickerSettingsTabComponent],
})
export default class BrowserPickerModule {
    // Injecting the detection service creates it, which starts the first
    // detection in the background as soon as the config is loaded.
    constructor (log: LogService, _detection: BrowserDetectionService) {
        log.create('browser-picker').info(`browser-picker plugin loaded v${BROWSER_PICKER_VERSION}`)
    }
}
