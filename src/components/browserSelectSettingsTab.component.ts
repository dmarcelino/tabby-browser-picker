import { Component, NgZone, OnDestroy, OnInit } from '@angular/core'
import { Subscription } from 'rxjs'
import { ConfigService } from 'tabby-core'
import { BrowserDetectionService } from '../detect/service'
import type { DetectedBrowser } from '../detect/types'
import { AddedBrowser, currentSettings, storedBrowsers } from '../settings'

/**
 * The plugin's settings page: the detected browsers (show or hide each one,
 * turn detection off, detect again) and the browsers the user added.
 * Every change is written with `config.save()`; the menu reads the settings
 * on each right-click, so changes apply at once.
 */
@Component({
    template: `
<h3 class="mb-3">Browser Select</h3>
<p class="text-muted">
  Right-click a link in a terminal and choose <strong>Open in</strong> to pick the browser that opens it.
</p>

<h4 class="mt-4 mb-3">Detected browsers</h4>
<div class="form-line">
  <div class="header">
    <div class="title">Detect installed browsers</div>
    <div class="description">Looks for the browsers installed on this computer when Tabby starts</div>
  </div>
  <toggle [ngModel]="detectionEnabled" (ngModelChange)="setDetectionEnabled($event)"></toggle>
</div>
<ng-container *ngIf="detectionEnabled">
  <div class="form-line">
    <div class="header">
      <div class="title">Installed browsers</div>
      <div class="description" *ngIf="detection.detecting">Looking for browsers…</div>
      <div class="description" *ngIf="!detection.detecting && !detected.length">No browsers were found. You can add yours below.</div>
      <div class="description" *ngIf="!detection.detecting && detected.length">Turn a browser off to hide it from the menu</div>
    </div>
    <button class="btn btn-secondary" type="button" [disabled]="detection.detecting" (click)="detectAgain()">Detect again</button>
  </div>
  <div class="form-line" *ngFor="let browser of detected; trackBy: trackById">
    <div class="header">
      <div class="title">{{ browser.name }}</div>
      <div class="description">{{ browser.source }}</div>
    </div>
    <toggle [ngModel]="!isHidden(browser.id)" (ngModelChange)="setHidden(browser.id, !$event)"></toggle>
  </div>
</ng-container>

<h4 class="mt-4 mb-3">Your browsers</h4>
<p class="text-muted">
  Add a browser that was not detected, or one with its own arguments, such as a profile.
  Put <code>%u</code> where the link goes; without it, the link is added as the last argument.
</p>
<div class="card mb-3" *ngFor="let browser of browsers; let i = index; trackBy: trackByIndex">
  <div class="card-body">
    <div class="d-flex mb-2">
      <input class="form-control me-2" type="text" placeholder="Name" aria-label="Name"
             [ngModel]="browser.name" (ngModelChange)="setField(i, 'name', $event)">
      <button class="btn btn-secondary flex-shrink-0 me-1" type="button" title="Move up" aria-label="Move up" [disabled]="i === 0" (click)="moveBrowser(i, -1)">↑</button>
      <button class="btn btn-secondary flex-shrink-0 me-1" type="button" title="Move down" aria-label="Move down" [disabled]="i === browsers.length - 1" (click)="moveBrowser(i, 1)">↓</button>
      <button class="btn btn-danger flex-shrink-0" type="button" (click)="removeBrowser(i)">Remove</button>
    </div>
    <input class="form-control mb-2" type="text" placeholder="Program, e.g. firefox or C:\\Program Files\\Mozilla Firefox\\firefox.exe" aria-label="Program"
           [ngModel]="browser.program" (ngModelChange)="setField(i, 'program', $event)">
    <div class="d-flex mb-2" *ngFor="let arg of browser.args; let j = index; trackBy: trackByIndex">
      <input class="form-control me-2" type="text" placeholder="Argument" aria-label="Argument"
             [ngModel]="arg" (ngModelChange)="setArg(i, j, $event)">
      <button class="btn btn-secondary flex-shrink-0" type="button" (click)="removeArg(i, j)">Remove</button>
    </div>
    <button class="btn btn-link p-0" type="button" (click)="addArg(i)">Add argument</button>
    <div class="text-warning mt-2" *ngIf="!browser.program.trim()">Not in the menu yet: enter a program.</div>
  </div>
</div>
<button class="btn btn-primary" type="button" (click)="addBrowser()">Add browser</button>
`,
})
export class BrowserSelectSettingsTabComponent implements OnInit, OnDestroy {
    private subscription?: Subscription

    constructor (
        public config: ConfigService,
        public detection: BrowserDetectionService,
        private zone: NgZone,
    ) { }

    ngOnInit (): void {
        // Detection finishes in Node callbacks, outside Angular's zone: ask for a refresh.
        this.subscription = this.detection.changed$.subscribe(() => this.zone.run(() => undefined))
    }

    ngOnDestroy (): void {
        this.subscription?.unsubscribe()
    }

    get detectionEnabled (): boolean {
        return currentSettings(this.config).detection.enabled
    }

    /** The detected browsers, by name, as the menu orders them. */
    get detected (): DetectedBrowser[] {
        return [...this.detection.browsers].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
    }

    /** The added browsers as stored, including entries that are not complete yet. */
    get browsers (): AddedBrowser[] {
        return storedBrowsers(this.config)
    }

    trackById (_index: number, browser: DetectedBrowser): string {
        return browser.id
    }

    trackByIndex (index: number): number {
        return index
    }

    isHidden (id: string): boolean {
        return currentSettings(this.config).detection.hidden.includes(id)
    }

    setDetectionEnabled (enabled: boolean): void {
        this.writeDetection({ enabled })
        if (enabled) {
            void this.detection.detect()
        }
    }

    detectAgain (): void {
        void this.detection.detect()
    }

    setHidden (id: string, hidden: boolean): void {
        const others = currentSettings(this.config).detection.hidden.filter(x => x !== id)
        this.writeDetection({ hidden: hidden ? [...others, id] : others })
    }

    addBrowser (): void {
        this.writeBrowsers([...this.browsers, { name: '', program: '', args: [] }])
    }

    removeBrowser (index: number): void {
        this.writeBrowsers(this.browsers.filter((_, i) => i !== index))
    }

    moveBrowser (index: number, delta: -1 | 1): void {
        const browsers = this.browsers
        const target = index + delta
        if (index < 0 || index >= browsers.length || target < 0 || target >= browsers.length) {
            return
        }
        [browsers[index], browsers[target]] = [browsers[target], browsers[index]]
        this.writeBrowsers(browsers)
    }

    setField (index: number, field: 'name' | 'program', value: string): void {
        this.writeBrowsers(this.browsers.map((browser, i) => i === index ? { ...browser, [field]: value } : browser))
    }

    addArg (index: number): void {
        this.writeBrowsers(this.browsers.map((browser, i) => i === index ? { ...browser, args: [...browser.args, ''] } : browser))
    }

    setArg (index: number, argIndex: number, value: string): void {
        this.writeBrowsers(this.browsers.map((browser, i) => i === index
            ? { ...browser, args: browser.args.map((arg, j) => j === argIndex ? value : arg) }
            : browser))
    }

    removeArg (index: number, argIndex: number): void {
        this.writeBrowsers(this.browsers.map((browser, i) => i === index
            ? { ...browser, args: browser.args.filter((_, j) => j !== argIndex) }
            : browser))
    }

    /** The stored section, created or repaired if it is missing or not an object. */
    private section (): any {
        const store = this.config.store
        if (typeof store.browserSelect !== 'object' || store.browserSelect === null || Array.isArray(store.browserSelect)) {
            store.browserSelect = {}
        }
        return store.browserSelect
    }

    private writeDetection (change: { enabled?: boolean, hidden?: string[] }): void {
        const current = currentSettings(this.config).detection
        const section = this.section()
        const detection = section.detection
        if (typeof detection !== 'object' || detection === null || Array.isArray(detection)) {
            section.detection = { ...current, ...change }
        } else {
            // Assign field by field: in Tabby, `detection` is a config proxy, not a plain object.
            detection.enabled = change.enabled ?? current.enabled
            detection.hidden = change.hidden ?? current.hidden
        }
        void this.config.save()
    }

    private writeBrowsers (browsers: AddedBrowser[]): void {
        this.section().browsers = browsers
        void this.config.save()
    }
}
