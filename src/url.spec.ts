import { describe, expect, it } from 'vitest'
import { toWebUrl } from './url'

describe('toWebUrl', () => {
    it('accepts http and https', () => {
        expect(toWebUrl('http://example.com/a')).toBe('http://example.com/a')
        expect(toWebUrl('https://example.com/a?b=1#c')).toBe('https://example.com/a?b=1#c')
        expect(toWebUrl('https://example.com')).toBe('https://example.com/')
    })

    it('rejects other schemes', () => {
        for (const text of ['ssh://host', 'file:///etc/passwd', 'ftp://example.com/a', 'javascript:alert(1)', 'mailto:a@example.com']) {
            expect(toWebUrl(text)).toBeNull()
        }
    })

    it('rejects text without a scheme', () => {
        expect(toWebUrl('www.example.com')).toBeNull()
        expect(toWebUrl('/var/log/syslog')).toBeNull()
        expect(toWebUrl('192.168.1.1')).toBeNull()
        expect(toWebUrl('https://')).toBeNull()
    })

    it('trims surrounding whitespace', () => {
        expect(toWebUrl('  https://example.com/a \n')).toBe('https://example.com/a')
    })

    it('rejects inner whitespace by default', () => {
        expect(toWebUrl('see https://example.com/a')).toBeNull()
        expect(toWebUrl('https://example.com/a https://example.com/b')).toBeNull()
        expect(toWebUrl('https://example.com/a b')).toBeNull()
    })

    it('percent-encodes a space when inner whitespace is allowed', () => {
        expect(toWebUrl('https://example.com/a b', { allowInnerWhitespace: true })).toBe('https://example.com/a%20b')
        expect(toWebUrl('see https://example.com/a', { allowInnerWhitespace: true })).toBeNull()
    })

    it('keeps shell characters as part of the URL', () => {
        expect(toWebUrl('https://example.com/?a=1&b=$(id)')).toBe('https://example.com/?a=1&b=$(id)')
    })

    it('rejects values that are not text', () => {
        expect(toWebUrl(undefined)).toBeNull()
        expect(toWebUrl({ href: 'https://example.com' })).toBeNull()
        expect(toWebUrl('')).toBeNull()
    })
})
