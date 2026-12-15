import { describe, expect, it } from 'vitest'
import { URL_ARG } from '../launch'
import { execToCommand, listValue, parseDesktopEntry, splitExec, unescapeValue } from './desktopEntry'

describe('parseDesktopEntry', () => {
    it('reads the [Desktop Entry] group and ignores other groups', () => {
        const entry = parseDesktopEntry([
            '[Desktop Entry]',
            'Type=Application',
            'Name=Firefox',
            'Exec=firefox %u',
            '',
            '[Desktop Action new-private-window]',
            'Name=New Private Window',
            'Exec=firefox --private-window %u',
        ].join('\n'))
        expect(entry).toEqual({ Type: 'Application', Name: 'Firefox', Exec: 'firefox %u' })
    })

    it('ignores comments and blank lines, and keys before the group', () => {
        const entry = parseDesktopEntry('# a comment\nName=Too early\n\n[Desktop Entry]\n# another\n\nName=Chromium\n   \nNoDisplay=false\n')
        expect(entry).toEqual({ Name: 'Chromium', NoDisplay: 'false' })
    })

    it('keeps localised keys apart and ignores spaces around the equals sign', () => {
        const entry = parseDesktopEntry('[Desktop Entry]\r\nName = Web Browser\r\nName[de]=Internetbrowser\r\nMimeType=text/html;x-scheme-handler/http;\r\n')
        expect(entry).toMatchObject({ Name: 'Web Browser', 'Name[de]': 'Internetbrowser' })
        expect(listValue(entry!.MimeType)).toEqual(['text/html', 'x-scheme-handler/http'])
    })

    it('keeps an equals sign in the value and the first of a repeated key', () => {
        expect(parseDesktopEntry('[Desktop Entry]\nExec=env A=b browser %u\nExec=other')).toEqual({ Exec: 'env A=b browser %u' })
    })

    it('returns null without a [Desktop Entry] group', () => {
        expect(parseDesktopEntry('[Other]\nName=X\n')).toBeNull()
        expect(parseDesktopEntry('')).toBeNull()
    })
})

describe('unescapeValue', () => {
    it('undoes the string escapes', () => {
        expect(unescapeValue('a\\sb\\tc\\\\d\\ne\\rf')).toBe('a b\tc\\d\ne\rf')
        expect(unescapeValue('\\x stays')).toBe('\\x stays')
    })
})

describe('splitExec', () => {
    it('splits on spaces and keeps quoted spaces', () => {
        expect(splitExec('"/opt/My Browser/browser" --name "two words"  %u')).toEqual(['/opt/My Browser/browser', '--name', 'two words', '%u'])
    })

    it('reads escaped ", `, $ and \\ inside quotes', () => {
        expect(splitExec('prog "a\\"b" "c\\`d" "e\\$f" "g\\\\h" "i\\jk"')).toEqual(['prog', 'a"b', 'c`d', 'e$f', 'g\\h', 'i\\jk'])
    })

    it('keeps an empty quoted word', () => {
        expect(splitExec('prog "" x')).toEqual(['prog', '', 'x'])
    })
})

describe('execToCommand', () => {
    it('reads quoted arguments with escaped characters as written in a file', () => {
        // In the file the Exec quoting backslash is itself escaped as "\\"
        expect(execToCommand('sh -c "echo \\\\"hi\\\\" \\\\`x\\\\` \\\\$HOME \\\\\\\\ done" %u'))
            .toEqual({ program: 'sh', args: ['-c', 'echo "hi" `x` $HOME \\ done', URL_ARG] })
    })

    it('puts the link where %u, %U, %f or %F is', () => {
        for (const code of ['%u', '%U', '%f', '%F']) {
            expect(execToCommand(`/usr/lib/firefox/firefox ${code}`)).toEqual({ program: '/usr/lib/firefox/firefox', args: [URL_ARG] })
        }
    })

    it('keeps only the first URL or file code', () => {
        expect(execToCommand('browser %U --also %u --file=%f')).toEqual({ program: 'browser', args: [URL_ARG, '--also', '--file='] })
    })

    it('drops %i, %c and %k, and the deprecated codes', () => {
        expect(execToCommand('chromium --class=Chromium %U %i')).toEqual({ program: 'chromium', args: ['--class=Chromium', URL_ARG] })
        expect(execToCommand('browser %c %k %d %D %n %N %v %m %u')).toEqual({ program: 'browser', args: [URL_ARG] })
    })

    it('reads %% as a percent sign', () => {
        expect(execToCommand('browser --zoom=100%% %u')).toEqual({ program: 'browser', args: ['--zoom=100%', URL_ARG] })
    })

    it('adds the link at the end when there is no URL or file code', () => {
        expect(execToCommand('browser --new-window')).toEqual({ program: 'browser', args: ['--new-window', URL_ARG] })
    })

    it('keeps a URL code inside a longer word', () => {
        expect(execToCommand('browser --app=%u')).toEqual({ program: 'browser', args: [{ url: ['--app=', ''] }] })
    })

    it("passes Flatpak's forwarding markers through", () => {
        expect(execToCommand('/usr/bin/flatpak run --branch=stable --arch=x86_64 --command=firefox --file-forwarding org.mozilla.firefox @@u %u @@'))
            .toEqual({
                program: '/usr/bin/flatpak',
                args: ['run', '--branch=stable', '--arch=x86_64', '--command=firefox', '--file-forwarding', 'org.mozilla.firefox', '@@u', URL_ARG, '@@'],
            })
    })

    it('reads a quoted program path with a space', () => {
        expect(execToCommand('"/opt/My Browser/browser" %u')).toEqual({ program: '/opt/My Browser/browser', args: [URL_ARG] })
    })

    it('returns null without a program', () => {
        expect(execToCommand('')).toBeNull()
        expect(execToCommand('%u')).toBeNull()
        expect(execToCommand('"" %u')).toBeNull()
    })
})
