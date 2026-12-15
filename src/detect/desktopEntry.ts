/**
 * Parsing of freedesktop.org desktop entries (`.desktop` files), following
 * the Desktop Entry Specification: the `[Desktop Entry]` group, string
 * escapes, and the quoting and field codes of the `Exec` key.
 */
import { isUrlArg, LauncherArg, URL_ARG } from '../launch'

const GROUP = 'Desktop Entry'

/**
 * The keys of the `[Desktop Entry]` group, values as written (not unescaped).
 * Other groups, comments and blank lines are ignored. A localised key such as
 * `Name[de]` is a different key from `Name`. Returns `null` if the file has
 * no `[Desktop Entry]` group.
 */
export function parseDesktopEntry (text: string): Record<string, string> | null {
    let entry: Record<string, string> | null = null
    let inGroup = false
    for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#')) {
            continue
        }
        if (line.startsWith('[') && line.endsWith(']')) {
            inGroup = line.slice(1, -1) === GROUP
            if (inGroup && !entry) {
                entry = {}
            }
            continue
        }
        const equals = line.indexOf('=')
        if (!inGroup || !entry || equals <= 0) {
            continue
        }
        const key = line.slice(0, equals).trim()
        if (!(key in entry)) {
            entry[key] = line.slice(equals + 1).trim()
        }
    }
    return entry
}

/** Undoes the escapes of a string value: `\s`, `\n`, `\t`, `\r` and `\\`. */
export function unescapeValue (value: string): string {
    return value.replace(/\\([sntr\\])/g, (_match, char: string) => {
        switch (char) {
            case 's': return ' '
            case 'n': return '\n'
            case 't': return '\t'
            case 'r': return '\r'
            default: return '\\'
        }
    })
}

/** True if a boolean key is set to `true`. */
export function isTrue (value: string | undefined): boolean {
    return value === 'true'
}

/** The entries of a `;`-separated list value. */
export function listValue (value: string | undefined): string[] {
    return (value ?? '').split(';').map(x => x.trim()).filter(Boolean)
}

/**
 * Splits an (already unescaped) `Exec` value into words. Words are separated
 * by spaces. A word or part of it can be in double quotes, where a backslash
 * escapes `"`, `` ` ``, `$` and `\`.
 */
export function splitExec (exec: string): string[] {
    const words: string[] = []
    let word = ''
    let started = false
    let quoted = false
    for (let i = 0; i < exec.length; i++) {
        const char = exec[i]
        if (quoted) {
            if (char === '\\' && i + 1 < exec.length && '"`$\\'.includes(exec[i + 1])) {
                word += exec[++i]
            } else if (char === '"') {
                quoted = false
            } else {
                word += char
            }
        } else if (char === '"') {
            quoted = true
            started = true
        } else if (char === ' ' || char === '\t') {
            if (started) {
                words.push(word)
            }
            word = ''
            started = false
        } else {
            word += char
            started = true
        }
    }
    if (started) {
        words.push(word)
    }
    return words
}

export interface ExecCommand {
    program: string
    args: LauncherArg[]
}

/**
 * Turns the `Exec` value of a desktop entry, as written in the file, into a
 * program and arguments.
 * - The first of `%u`, `%U`, `%f` and `%F` is where the link goes. Later ones are dropped.
 * - `%i`, `%c`, `%k` and the deprecated codes are dropped.
 * - `%%` is a literal `%`.
 * - Without a URL or file code, the link is the last argument.
 * - Everything else is passed through, including Flatpak's `@@u` and `@@`.
 * Returns `null` if there is no program.
 */
export function execToCommand (exec: string): ExecCommand | null {
    let hasUrl = false
    const parts: LauncherArg[] = []
    for (const word of splitExec(unescapeValue(exec))) {
        const pieces = ['']
        let hadCode = false
        for (let i = 0; i < word.length; i++) {
            if (word[i] !== '%' || i + 1 >= word.length) {
                pieces[pieces.length - 1] += word[i]
                continue
            }
            const code = word[++i]
            if (code === '%') {
                pieces[pieces.length - 1] += '%'
                continue
            }
            hadCode = true
            if ('uUfF'.includes(code) && !hasUrl) {
                hasUrl = true
                pieces.push('')
            }
            // Every other code, and a second URL or file code, is dropped.
        }
        if (pieces.length > 1) {
            parts.push(pieces.length === 2 && !pieces[0] && !pieces[1] ? URL_ARG : { url: pieces })
        } else if (pieces[0] || !hadCode) {
            parts.push(pieces[0])
        }
        // A word that was only dropped codes disappears.
    }
    const [program, ...args] = parts
    if (program === undefined || isUrlArg(program) || !program) {
        return null
    }
    if (!hasUrl) {
        args.push(URL_ARG)
    }
    return { program, args }
}
