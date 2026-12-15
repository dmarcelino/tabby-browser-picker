import { ConfigProvider } from 'tabby-core'

/** A browser the user added on the settings page, as stored in the config. */
export interface AddedBrowser {
    name: string
    program: string
    args: string[]
}

/** Gives a detected browser its place in the list, as stored in the config. */
export interface DetectedPlacement {
    /** The detected browser's ID. */
    detected: string
}

/**
 * One entry of the stored list `browserPicker.browsers`. The order of the
 * list is the order of the browsers.
 */
export type StoredEntry = AddedBrowser | DetectedPlacement

export function isPlacement (entry: StoredEntry): entry is DetectedPlacement {
    return 'detected' in entry
}

export interface BrowserPickerSettings {
    detection: {
        enabled: boolean
        /** IDs of detected browsers the user hid. */
        hidden: string[]
    }
    /** The stored list, in order: the added browsers that can be started, and the placements. */
    browsers: StoredEntry[]
}

/** Defaults for the plugin's `browserPicker` config section (design Decision 7). */
export class BrowserPickerConfigProvider extends ConfigProvider {
    defaults = {
        browserPicker: {
            detection: {
                enabled: true,
                hidden: [],
            },
            browsers: [],
        },
    }

    platformDefaults = {}
}

/** The part of Tabby's `ConfigService` the settings code reads. */
export interface ConfigLike {
    store: any
}

function isRecord (value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function strings (value: unknown): string[] {
    return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : []
}

function section (config: ConfigLike): Record<string, unknown> {
    try {
        const value = config.store?.browserPicker
        return isRecord(value) ? value : {}
    } catch {
        return {}
    }
}

/** The file name of a program path, whichever separator it uses. */
function fileName (program: string): string {
    return program.split(/[\\/]/).filter(Boolean).pop() ?? program
}

/**
 * The stored list exactly as the settings page edits it. An entry with a
 * non-empty string `detected` places a detected browser. Every other entry is
 * an added browser, kept even without a program yet, with invalid fields
 * replaced by empty ones.
 */
export function storedList (config: ConfigLike): StoredEntry[] {
    const browsers = section(config).browsers
    if (!Array.isArray(browsers)) {
        return []
    }
    return browsers.filter(isRecord).map((entry): StoredEntry => typeof entry.detected === 'string' && entry.detected
        ? { detected: entry.detected }
        : {
            name: typeof entry.name === 'string' ? entry.name : '',
            program: typeof entry.program === 'string' ? entry.program : '',
            args: strings(entry.args),
        })
}

/**
 * The settings as the rest of the code uses them. This is the only place that
 * handles missing or invalid values:
 * - a missing or invalid `detection` section means enabled, nothing hidden
 * - added browsers without a program are dropped
 * - an added browser without a name is named after its program file
 */
export function currentSettings (config: ConfigLike): BrowserPickerSettings {
    const detection = section(config).detection
    const browsers = storedList(config).flatMap((entry): StoredEntry[] => {
        if (isPlacement(entry)) {
            return [entry]
        }
        const program = entry.program.trim()
        return program ? [{ ...entry, name: entry.name.trim() || fileName(program), program }] : []
    })
    return {
        detection: {
            enabled: isRecord(detection) && typeof detection.enabled === 'boolean' ? detection.enabled : true,
            hidden: isRecord(detection) ? strings(detection.hidden) : [],
        },
        browsers,
    }
}
