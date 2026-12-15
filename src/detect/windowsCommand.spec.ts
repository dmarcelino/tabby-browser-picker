import { describe, expect, it } from 'vitest'
import { URL_ARG } from '../launch'
import { expandEnv, parseOpenCommand, splitCommandLine } from './windowsCommand'

const ENV = { ProgramFiles: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)', LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local' }

describe('expandEnv', () => {
    it('expands %ProgramFiles%', () => {
        expect(expandEnv('"%ProgramFiles%\\Mozilla Firefox\\firefox.exe"', ENV)).toBe('"C:\\Program Files\\Mozilla Firefox\\firefox.exe"')
    })

    it('matches names without regard to case, and names with brackets', () => {
        expect(expandEnv('%PROGRAMFILES%|%localappdata%|%ProgramFiles(x86)%', ENV))
            .toBe('C:\\Program Files|C:\\Users\\me\\AppData\\Local|C:\\Program Files (x86)')
    })

    it('leaves an unknown variable as it is', () => {
        expect(expandEnv('%NoSuchVar%\\browser.exe', ENV)).toBe('%NoSuchVar%\\browser.exe')
    })

    it('does not take %1 for a variable', () => {
        expect(expandEnv('"x.exe" "%1" "%ProgramFiles%"', ENV)).toBe('"x.exe" "%1" "C:\\Program Files"')
    })
})

describe('splitCommandLine', () => {
    it('reads a quoted program path with spaces', () => {
        expect(splitCommandLine('"C:\\Program Files\\Mozilla Firefox\\firefox.exe"')).toEqual(['C:\\Program Files\\Mozilla Firefox\\firefox.exe'])
    })

    it('reads an unquoted program', () => {
        expect(splitCommandLine('C:\\Browsers\\b.exe --flag')).toEqual(['C:\\Browsers\\b.exe', '--flag'])
    })

    it('splits extra arguments', () => {
        expect(splitCommandLine('"C:\\Program Files\\Mozilla Firefox\\firefox.exe" -osint -url "%1"'))
            .toEqual(['C:\\Program Files\\Mozilla Firefox\\firefox.exe', '-osint', '-url', '%1'])
    })

    it('keeps spaces inside quotes and joins adjacent quoted parts', () => {
        expect(splitCommandLine('p.exe "a b" c"d e"f')).toEqual(['p.exe', 'a b', 'cd ef'])
    })

    it('applies the backslash rules before a quote', () => {
        expect(splitCommandLine('p.exe "a\\\\" b')).toEqual(['p.exe', 'a\\', 'b'])
        expect(splitCommandLine('p.exe "a\\"b"')).toEqual(['p.exe', 'a"b'])
        expect(splitCommandLine('p.exe C:\\dir\\file "C:\\dir with space\\"')).toEqual(['p.exe', 'C:\\dir\\file', 'C:\\dir with space"'])
    })

    it('reads two quotes inside a quoted part as one quote, and an empty quoted argument', () => {
        expect(splitCommandLine('p.exe "a""b" ""')).toEqual(['p.exe', 'a"b', ''])
    })

    it('returns nothing for an empty line', () => {
        expect(splitCommandLine('   ')).toEqual([])
    })
})

describe('parseOpenCommand', () => {
    it('adds the link at the end when there is no %1', () => {
        expect(parseOpenCommand('"C:\\Program Files\\Mozilla Firefox\\firefox.exe"', ENV))
            .toEqual({ program: 'C:\\Program Files\\Mozilla Firefox\\firefox.exe', args: [URL_ARG] })
    })

    it('turns %1 inside quotes into the link', () => {
        expect(parseOpenCommand('"C:\\b\\b.exe" -osint -url "%1"', ENV))
            .toEqual({ program: 'C:\\b\\b.exe', args: ['-osint', '-url', URL_ARG] })
    })

    it('turns %1 inside a longer argument into the link', () => {
        expect(parseOpenCommand('b.exe "--open=%1" --single-argument', ENV))
            .toEqual({ program: 'b.exe', args: [{ url: ['--open=', ''] }, '--single-argument'] })
    })

    it('expands variables before splitting', () => {
        expect(parseOpenCommand('"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --single-argument %1', ENV))
            .toEqual({ program: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', args: ['--single-argument', URL_ARG] })
    })

    it('returns null for an empty command', () => {
        expect(parseOpenCommand('', ENV)).toBeNull()
        expect(parseOpenCommand('""', ENV)).toBeNull()
    })
})
