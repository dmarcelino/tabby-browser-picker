import { Injectable } from '@angular/core'
import { SettingsTabProvider } from 'tabby-settings'
import { BrowserSelectSettingsTabComponent } from './components/browserSelectSettingsTab.component'

/** Adds the plugin's page to Tabby's settings. */
@Injectable()
export class BrowserSelectSettingsTabProvider extends SettingsTabProvider {
    id = 'browser-select'
    icon = 'globe'
    title = 'Browser Select'

    getComponentType (): any {
        return BrowserSelectSettingsTabComponent
    }
}
