import { Component, NgZone, OnDestroy, OnInit } from '@angular/core'
import { Subscription } from 'rxjs'
import { ConfigService } from 'tabby-core'
import { BrowserRow, browserRows } from '../browserOrder'
import { BrowserDetectionService } from '../detect/service'
import { AddedBrowser, currentSettings, isPlacement, StoredEntry, storedList } from '../settings'

/**
 * The plugin's settings page: detection (on or off, detect again) and one
 * list of the browsers, detected and added, in the order of the menu. Each
 * row can be moved, a detected browser can be hidden, and an added browser
 * can be edited or removed.
 * Every change is written with `config.save()`; the menu reads the settings
 * on each right-click, so changes apply at once.
 */
@Component({
    template: `
<h3 class="mb-3">Browser Picker</h3>
<p class="text-muted">
  Right-click a link in a terminal and choose the browser that opens it.
</p>

<h4 class="mt-4 mb-3">Detection</h4>
<div class="form-line">
  <div class="header">
    <div class="title">Detect installed browsers</div>
    <div class="description">Looks for the browsers installed on this computer when Tabby starts</div>
  </div>
  <toggle [ngModel]="detectionEnabled" (ngModelChange)="setDetectionEnabled($event)"></toggle>
</div>
<div class="form-line" *ngIf="detectionEnabled">
  <div class="header">
    <div class="title">Installed browsers</div>
    <div class="description" *ngIf="detection.detecting">Looking for browsers…</div>
    <div class="description" *ngIf="!detection.detecting && !detectedCount">No browsers were found. You can add yours below.</div>
    <div class="description" *ngIf="!detection.detecting && detectedCount">The browsers that were found are in the list below</div>
  </div>
  <button class="btn btn-secondary" type="button" [disabled]="detection.detecting" (click)="detectAgain()">Detect again</button>
</div>

<h4 class="mt-4 mb-3">Browsers</h4>
<p class="text-muted">
  The menu lists the browsers in this order. Use the arrows to move one.
  With more than four browsers, the menu lists the first two, and all of them under <strong>Open in</strong>.
  Turn a detected browser off to hide it from the menu.
</p>
<p class="text-muted">
  Add a browser that was not detected, or one with its own arguments, such as a profile.
  Put <code>%u</code> where the link goes; without it, the link is added as the last argument.
</p>
<ng-container *ngFor="let row of rows; let position = index; let last = last; trackBy: trackByIndex">
  <div class="form-line" *ngIf="row.kind === 'detected'">
    <div class="header">
      <div class="title">{{ row.browser.name }}</div>
      <div class="description">{{ row.browser.source }}</div>
    </div>
    <button class="btn btn-secondary flex-shrink-0 me-1" type="button" title="Move up" aria-label="Move up" [disabled]="position === 0" (click)="moveRow(position, -1)">↑</button>
    <button class="btn btn-secondary flex-shrink-0 me-3" type="button" title="Move down" aria-label="Move down" [disabled]="last" (click)="moveRow(position, 1)">↓</button>
    <toggle [ngModel]="!isHidden(row.browser.id)" (ngModelChange)="setHidden(row.browser.id, !$event)"></toggle>
  </div>
  <div class="card my-3" *ngIf="row.kind === 'added'">
    <div class="card-body">
      <div class="d-flex mb-2">
        <input class="form-control me-2" type="text" placeholder="Name" aria-label="Name"
               [ngModel]="row.browser.name" (ngModelChange)="setField(row.index, 'name', $event)">
        <button class="btn btn-secondary flex-shrink-0 me-1" type="button" title="Move up" aria-label="Move up" [disabled]="position === 0" (click)="moveRow(position, -1)">↑</button>
        <button class="btn btn-secondary flex-shrink-0 me-1" type="button" title="Move down" aria-label="Move down" [disabled]="last" (click)="moveRow(position, 1)">↓</button>
        <button class="btn btn-danger flex-shrink-0" type="button" (click)="removeBrowser(row.index)">Remove</button>
      </div>
      <input class="form-control mb-2" type="text" placeholder="Program, e.g. firefox or C:\\Program Files\\Mozilla Firefox\\firefox.exe" aria-label="Program"
             [ngModel]="row.browser.program" (ngModelChange)="setField(row.index, 'program', $event)">
      <div class="d-flex mb-2" *ngFor="let arg of row.browser.args; let j = index; trackBy: trackByIndex">
        <input class="form-control me-2" type="text" placeholder="Argument" aria-label="Argument"
               [ngModel]="arg" (ngModelChange)="setArg(row.index, j, $event)">
        <button class="btn btn-secondary flex-shrink-0" type="button" (click)="removeArg(row.index, j)">Remove</button>
      </div>
      <button class="btn btn-link p-0" type="button" (click)="addArg(row.index)">Add argument</button>
      <div class="text-warning mt-2" *ngIf="!row.browser.program.trim()">Not in the menu yet: enter a program.</div>
    </div>
  </div>
</ng-container>
<button class="btn btn-primary mt-3" type="button" (click)="addBrowser()">Add browser</button>
`,
})
export class BrowserPickerSettingsTabComponent implements OnInit, OnDestroy {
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

    /**
     * The browsers in the order of the menu. Unlike the menu, the page also
     * shows hidden browsers and added browsers that have no program yet.
     */
    get rows (): BrowserRow[] {
        return browserRows(storedList(this.config), this.detection.browsers, this.detectionEnabled)
    }

    get detectedCount (): number {
        return this.detection.browsers.length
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

    /** Adds an empty browser as the last row. */
    addBrowser (): void {
        this.writeList([...this.placed().list, { name: '', program: '', args: [] }])
    }

    /** Removes the added browser at `index` of the stored list. */
    removeBrowser (index: number): void {
        const list = storedList(this.config)
        if (list[index] && !isPlacement(list[index])) {
            this.writeList(list.filter((_, i) => i !== index))
        }
    }

    /**
     * Moves the row at `position` of `rows` one row up or down, by swapping
     * the two entries in the stored list. Entries that are not shown, such
     * as the placement of a browser that is not detected now, stay where
     * they are.
     */
    moveRow (position: number, delta: -1 | 1): void {
        const { list, indexes } = this.placed()
        const target = position + delta
        if (!Number.isInteger(position) || position < 0 || position >= indexes.length || target < 0 || target >= indexes.length) {
            return
        }
        const from = indexes[position]
        const to = indexes[target];
        [list[from], list[to]] = [list[to], list[from]]
        this.writeList(list)
    }

    setField (index: number, field: 'name' | 'program', value: string): void {
        this.editBrowser(index, browser => ({ ...browser, [field]: value }))
    }

    addArg (index: number): void {
        this.editBrowser(index, browser => ({ ...browser, args: [...browser.args, ''] }))
    }

    setArg (index: number, argIndex: number, value: string): void {
        this.editBrowser(index, browser => ({ ...browser, args: browser.args.map((arg, j) => j === argIndex ? value : arg) }))
    }

    removeArg (index: number, argIndex: number): void {
        this.editBrowser(index, browser => ({ ...browser, args: browser.args.filter((_, j) => j !== argIndex) }))
    }

    /**
     * The stored list with a placement added for every detected browser that
     * is shown and has none, and for each row its index in that list. The
     * placements are added in the order shown, so the order does not change.
     * Moving a row or adding a browser starts from this list: from then on
     * the rows keep their places, and a browser detected later goes last.
     */
    private placed (): { list: StoredEntry[], indexes: number[] } {
        const list = storedList(this.config)
        const indexes = this.rows.map(row => {
            if (row.kind === 'added') {
                return row.index
            }
            if (row.index !== null) {
                return row.index
            }
            list.push({ detected: row.browser.id })
            return list.length - 1
        })
        return { list, indexes }
    }

    /** Changes the added browser at `index` of the stored list. */
    private editBrowser (index: number, change: (browser: AddedBrowser) => AddedBrowser): void {
        const list = storedList(this.config)
        const entry = list[index]
        if (entry && !isPlacement(entry)) {
            list[index] = change(entry)
            this.writeList(list)
        }
    }

    /** The stored section, created or repaired if it is missing or not an object. */
    private section (): any {
        const store = this.config.store
        if (typeof store.browserPicker !== 'object' || store.browserPicker === null || Array.isArray(store.browserPicker)) {
            store.browserPicker = {}
        }
        return store.browserPicker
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

    private writeList (list: StoredEntry[]): void {
        this.section().browsers = list
        void this.config.save()
    }
}
