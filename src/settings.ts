import { ConfigProvider } from 'tabby-core'

/** A browser the user added on the settings page, as stored in the config. */
export interface AddedBrowser {
    name: string
    program: string
    args: string[]
}

export interface BrowserSelectSettings {
    detection: {
        enabled: boolean
        /** IDs of detected browsers the user hid. */
        hidden: string[]
    }
    browsers: AddedBrowser[]
}

/** Defaults for the plugin's `browserSelect` config section (design Decision 7). */
export class BrowserSelectConfigProvider extends ConfigProvider {
    defaults = {
        browserSelect: {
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
        const value = config.store?.browserSelect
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
 * The added browsers exactly as the settings page edits them: every entry is
 * kept, including ones without a program yet, with invalid fields replaced by
 * empty ones.
 */
export function storedBrowsers (config: ConfigLike): AddedBrowser[] {
    const browsers = section(config).browsers
    if (!Array.isArray(browsers)) {
        return []
    }
    return browsers.filter(isRecord).map(entry => ({
        name: typeof entry.name === 'string' ? entry.name : '',
        program: typeof entry.program === 'string' ? entry.program : '',
        args: strings(entry.args),
    }))
}

/**
 * The settings as the rest of the code uses them. This is the only place that
 * handles missing or invalid values:
 * - a missing or invalid `detection` section means enabled, nothing hidden
 * - added browsers without a program are dropped
 * - an added browser without a name is named after its program file
 */
export function currentSettings (config: ConfigLike): BrowserSelectSettings {
    const detection = section(config).detection
    const browsers = storedBrowsers(config)
        .map(entry => ({ ...entry, name: entry.name.trim(), program: entry.program.trim() }))
        .filter(entry => entry.program)
        .map(entry => ({ ...entry, name: entry.name || fileName(entry.program) }))
    return {
        detection: {
            enabled: isRecord(detection) && typeof detection.enabled === 'boolean' ? detection.enabled : true,
            hidden: isRecord(detection) ? strings(detection.hidden) : [],
        },
        browsers,
    }
}
