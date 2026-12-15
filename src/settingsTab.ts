import { Injectable } from '@angular/core'
import { SettingsTabProvider } from 'tabby-settings'
import { BrowserPickerSettingsTabComponent } from './components/browserPickerSettingsTab.component'

/** Adds the plugin's page to Tabby's settings. */
@Injectable()
export class BrowserPickerSettingsTabProvider extends SettingsTabProvider {
    id = 'browser-picker'
    icon = 'globe'
    title = 'Browser Picker'

    getComponentType (): any {
        return BrowserPickerSettingsTabComponent
    }
}
