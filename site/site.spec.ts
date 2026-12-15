// The project website (site/, built by `npm run site`): the requirements of the project-website
// spec that can be checked on the built files. Layout at phone width, dark mode and keyboard use
// are checked by hand (see the tasks of the OpenSpec change add-project-website).
// Structure adapted from tabby-tomux's site/site.spec.ts, used here under MIT by the same author.
import { spawnSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const root = path.resolve(__dirname, '..')
const ORIGIN = 'https://tabby-browser-picker.dariomarcelino.com'
const SCREENSHOT = 'doc/images/context-menu.png'

interface Page { file: string, path: string }

const home: Page = { file: 'index.html', path: '/' }
const profiles: Page = { file: 'open-terminal-links-browser-profile/index.html', path: '/open-terminal-links-browser-profile/' }
const notFound: Page = { file: '404.html', path: '/404.html' }
const LISTED = [home, profiles]
const ALL = [...LISTED, notFound]

const tempDirs: string[] = []
function tempDir (): string {
    // The real path: the temporary folder is behind a link on macOS, and a short name on Windows.
    const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'browser-picker-site-')))
    tempDirs.push(dir)
    return dir
}
afterAll(() => {
    for (const dir of tempDirs) { fs.rmSync(dir, { recursive: true, force: true }) }
})

/** Run site/build.mjs from the repo at `repo` into `out`. */
function build (repo: string, out: string) {
    return spawnSync(process.execPath, [path.join(repo, 'site', 'build.mjs'), out], { encoding: 'utf8' })
}

/** Every match of a global regex, as arrays of groups. */
function all (text: string, re: RegExp): string[][] {
    const found: string[][] = []
    for (let m = re.exec(text); m; m = re.exec(text)) { found.push([...m]) }
    return found
}

/** Remove tags, again until none are left, so pieces of tags can't join into a new one. */
function stripTags (html: string): string {
    let previous
    do {
        previous = html
        html = html.replace(/<[^>]*>/g, '')
    } while (html !== previous)
    return html
}

const text = (html: string) => stripTags(html).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const article = (html: string) => /<article class="prose">([\s\S]*)<\/article>/.exec(html)![1]
const nav = (html: string) => /<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/.exec(html)![1]

/** A repo document as plain text: without Markdown's bold and code marks. */
const plain = (file: string) => fs.readFileSync(path.join(root, file), 'utf8').replace(/[`]|\*\*/g, '').replace(/\s+/g, ' ')

type JsonLd = Record<string, unknown>
interface Faq { mainEntity: { name: string, acceptedAnswer: { text: string } }[] }

/** The JSON-LD `@graph` of a page (empty when it has none). */
function jsonLd (html: string): JsonLd[] {
    const graphs = all(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)
        .map(([, json]) => (JSON.parse(json) as { '@graph': JsonLd[] })['@graph'])
    return graphs.reduce((items, graph) => items.concat(graph), [])
}
const ofType = (html: string, type: string) => jsonLd(html).find(item => item['@type'] === type)

/** A copy of the parts of the repo the build reads. */
function copyRepo (): string {
    const repo = tempDir()
    fs.cpSync(path.join(root, 'site'), path.join(repo, 'site'), { recursive: true })
    fs.mkdirSync(path.join(repo, path.dirname(SCREENSHOT)), { recursive: true })
    fs.copyFileSync(path.join(root, SCREENSHOT), path.join(repo, SCREENSHOT))
    return repo
}

describe('project website', () => {
    const out = path.join(tempDir(), '_site')
    const read = (file: string) => fs.readFileSync(path.join(out, file), 'utf8')

    beforeAll(() => {
        const result = build(root, out)
        expect(result.status, result.stderr).toBe(0)
    })

    test('each page has one h1 and its own title, description and canonical URL', () => {
        const titles = new Set<string>()
        for (const page of ALL) {
            const html = read(page.file)
            expect(all(html, /<h1[\s>]/g), page.file).toHaveLength(1)
            titles.add(/<title>([^<]+)<\/title>/.exec(html)![1])
            expect(html, page.file).toMatch(/<meta name="description" content="[^"]{50,160}">/)
            expect(html, page.file).toContain(`<link rel="canonical" href="${ORIGIN}${page.path}">`)
        }
        expect(titles.size).toBe(ALL.length)
    })

    test('the 404 page is not indexed and links to both pages', () => {
        const html = read(notFound.file)
        expect(html).toContain('<meta name="robots" content="noindex">')
        for (const page of LISTED) {
            expect(article(html)).toContain(`href="${page.path}"`)
            expect(read(page.file)).toContain('<meta name="robots" content="index, follow">')
        }
    })

    test('the header links to both pages, the source and npm, and marks the current page', () => {
        for (const page of ALL) {
            const header = nav(read(page.file))
            for (const href of ['/', profiles.path, 'https://github.com/dmarcelino/tabby-browser-picker', 'https://www.npmjs.com/package/tabby-browser-picker']) {
                expect(header, page.file).toContain(`href="${href}"`)
            }
            const current = all(header, /<a href="([^"]+)" aria-current="page">/g).map(([, href]) => href)
            expect(current, page.file).toEqual(page === notFound ? [] : [page.path])
        }
    })

    test('the Tabby Plugins menu links to the other plugins’ sites', () => {
        for (const page of ALL) {
            const menus = all(nav(read(page.file)), /<details class="nav-menu"[^>]*>\s*<summary>([^<]*)<\/summary>([\s\S]*?)<\/details>/g)
            expect(menus.map(([, label]) => label), page.file).toEqual(['Tabby Plugins'])
            expect(all(menus[0][2], /<a href="([^"]+)">([^<]+)<\/a>/g).map(([, href, label]) => [label, href]), page.file).toEqual(
                ['tabby-tomux', 'tabby-drop-n-paste', 'tabby-bell-indicator'].map(name => [name, `https://${name}.dariomarcelino.com/`]),
            )
        }
    })

    test('the landing page links to the install steps before the screenshot, which is copied from doc/', () => {
        const html = read(home.file)
        expect(html).toMatch(/<img src="\/context-menu\.png" width="868" height="360"\s+alt="[^"]{40,}">/)
        expect(html).toContain('<h2 id="install">Install</h2>')
        expect(html.indexOf('href="#install"')).toBeGreaterThan(-1)
        expect(html.indexOf('href="#install"')).toBeLessThan(html.indexOf('src="/context-menu.png"'))
        expect(fs.readFileSync(path.join(out, 'context-menu.png')).equals(fs.readFileSync(path.join(root, SCREENSHOT)))).toBe(true)
        expect(fs.existsSync(path.join(root, 'site', 'context-menu.png')), 'stored twice').toBe(false)
    })

    test('the screenshot and the social image have the size the pages state', () => {
        const size = (file: string) => {
            const png = fs.readFileSync(path.join(out, file))
            return [png.readUInt32BE(16), png.readUInt32BE(20)]
        }
        expect(size('context-menu.png')).toEqual([868, 360])
        expect(size('og-image.png')).toEqual([1200, 630])
        expect(read(home.file)).toContain('<meta property="og:image:width" content="1200">')
        expect(read(home.file)).toContain('<meta property="og:image:height" content="630">')
    })

    test('the landing page uses the README’s words', () => {
        const readme = plain('README.md')
        const html = text(read(home.file))
        for (const words of [
            'Search for tabby-browser-picker. Tabby lists it as browser-picker, without the tabby- prefix.',
            'Click Install, then restart Tabby.',
            'Settings → Terminal → Right click',
            'Settings → Browser Picker',
            'It works with Tabby on Windows, macOS and Linux.',
            'Open in ›',
            'Open in default browser',
            'Copy link',
            'Detect again',
            'Add browser',
            'up to four',
        ]) {
            expect(readme.toLowerCase(), `README: ${words}`).toContain(words.toLowerCase())
            expect(html.toLowerCase(), `site: ${words}`).toContain(words.toLowerCase())
        }
        const install = /<h2 id="install">([\s\S]*?)<h2 /.exec(read(home.file))![1]
        expect(text(install)).toMatch(/On Windows, go to Settings → Terminal → Right click and choose Context menu\. By default/)
    })

    test('links to README sections lead to headings that exist', () => {
        const anchors = all(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), /^#+ (.+)$/gm)
            .map(([, heading]) => heading.toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-'))
        const links = ALL.reduce<string[]>((found, page) => found.concat(
            all(read(page.file), /href="https:\/\/github\.com\/dmarcelino\/tabby-browser-picker#([^"]+)"/g).map(([, anchor]) => anchor)), [])
        expect(links.length).toBeGreaterThan(3)
        for (const anchor of links) { expect(anchors).toContain(anchor) }
    })

    test('the profile page answers first and links to the install steps', () => {
        const html = read(profiles.file)
        const lede = /<\/h1>\s*<p class="lede">([\s\S]*?)<\/p>/.exec(html)
        expect(lede, 'a paragraph right after the h1').toBeTruthy()
        expect(text(lede![1])).toMatch(/add the browser once with its profile/)
        expect(html).toContain('href="/#install"')
    })

    test('the profile page gives only programs and arguments recorded in doc/TESTING.md', () => {
        const testing = fs.readFileSync(path.join(root, 'doc', 'TESTING.md'), 'utf8')
        const tables = all(read(profiles.file), /<table>([\s\S]*?)<\/table>/g).map(([, table]) => table)
        expect(tables.length).toBeGreaterThan(0)
        for (const table of tables) {
            for (const field of ['Program', 'Arguments']) {
                const row = new RegExp(`<strong>${field}</strong></td><td>([\\s\\S]*?)</td>`).exec(table)![1]
                const values = all(row, /<code>([^<]+)<\/code>/g).map(([, value]) => value)
                expect(values.length, field).toBeGreaterThan(0)
                for (const value of values) { expect(testing, field).toContain(`\`${value}\``) }
            }
        }
    })

    test('no page states the plugin’s version', () => {
        const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string }
        for (const page of ALL) {
            expect(read(page.file), page.file).not.toContain(version)
            expect(read(page.file), page.file).not.toContain('softwareVersion')
        }
    })

    test('pages run no JavaScript: their only scripts are JSON-LD', () => {
        for (const page of ALL) {
            for (const [tag] of all(read(page.file), /<script\b[^>]*>/gi)) {
                expect(tag, page.file).toBe('<script type="application/ld+json">')
            }
            expect(read(page.file), page.file).not.toMatch(/\son[a-z]+\s*=/i)
        }
    })

    test('looks like dariomarcelino.com, in light and dark mode', () => {
        const css = read('style.css')
        expect(css).toMatch(/--measure: 46rem;/)
        expect(css).toMatch(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root \{\s*--bg: #101010;/)
    })

    test('structured data matches what the page shows', () => {
        const app = ofType(read(home.file), 'SoftwareApplication')
        expect(app?.name).toBe('tabby-browser-picker')
        expect(app?.url).toBe(`${ORIGIN}/`)
        for (const page of LISTED) {
            const html = read(page.file)
            const faq = ofType(html, 'FAQPage') as unknown as Faq
            const visible = /<div class="faq">([\s\S]*?)<\/div>/.exec(html)![1]
            expect(faq.mainEntity.length, page.file).toBeGreaterThanOrEqual(3)
            expect(faq.mainEntity.map(q => q.name), page.file).toEqual(all(visible, /<h3[^>]*>([\s\S]*?)<\/h3>/g).map(([, h]) => text(h)))
            for (const { acceptedAnswer } of faq.mainEntity) { expect(text(visible)).toContain(acceptedAnswer.text) }
        }
        expect(jsonLd(read(notFound.file))).toEqual([])
    })

    test('lists both pages, and nothing else, in sitemap.xml, named by robots.txt', () => {
        expect(all(read('sitemap.xml'), /<loc>([^<]+)<\/loc>/g).map(([, loc]) => loc)).toEqual(LISTED.map(page => ORIGIN + page.path))
        expect(read('robots.txt')).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`)
    })

    test('rebuilds over an earlier build', () => {
        const result = build(root, out)
        expect(result.status, result.stderr).toBe(0)
    })
})

describe('a broken page fails the site build', () => {
    /** Adds `html` to the 404 page of a copy of the site and builds it. */
    function buildWith (html: string) {
        const repo = copyRepo()
        fs.appendFileSync(path.join(repo, 'site', 'content', '404.html'), `${html}\n`)
        const out = path.join(repo, '_site')
        return { ...build(repo, out), hasOutput: fs.existsSync(out) }
    }

    test.each([
        ['a missing page', '/missing/'],
        ['a missing fragment', '/#nowhere'],
        ['a missing file', 'missing.png'],
    ])('a link to %s', (_what, link) => {
        const result = buildWith(`<p><a href="${link}">broken</a></p>`)
        expect(result.status).not.toBe(0)
        expect(result.stderr).toContain('Site build failed: broken links:')
        expect(result.stderr).toContain(`404.html: ${link}`)
        expect(result.hasOutput).toBe(false)
    })

    test.each([
        ['a repeated id', 'main', '404.html: id "main" used twice'],
        ['an empty id', '', '404.html: empty id'],
    ])('%s', (_what, id, message) => {
        const result = buildWith(`<h2 id="${id}">again</h2>`)
        expect(result.status).not.toBe(0)
        expect(result.stderr).toContain(message)
        expect(result.hasOutput).toBe(false)
    })

    test('but a link to a page without its trailing slash, with a fragment, is fine', () => {
        const result = buildWith('<p><a href="/open-terminal-links-browser-profile#faq">fine</a></p>')
        expect(result.status, result.stderr).toBe(0)
    })
})

describe('the site build', () => {
    test('refuses an output folder with other files in it, and leaves it as it was', () => {
        const dir = tempDir()
        fs.writeFileSync(path.join(dir, 'keep.txt'), 'keep')
        const result = build(root, dir)
        expect(result.status).not.toBe(0)
        expect(result.stderr).toMatch(/refusing to build into .*: it is not empty and holds no earlier build/)
        expect(fs.readdirSync(dir)).toEqual(['keep.txt'])
    })

    test('refuses to build over the repo', () => {
        const repo = copyRepo()
        const result = build(repo, repo)
        expect(result.status).not.toBe(0)
        expect(result.stderr).toMatch(/refusing to build into .*: it holds the repo/)
        expect(fs.existsSync(path.join(repo, 'site', 'build.mjs'))).toBe(true)
    })

    test('keeps FAQ text from ending the JSON-LD script element', () => {
        const repo = copyRepo()
        const pages = path.join(repo, 'site', 'pages.mjs')
        const before = fs.readFileSync(pages, 'utf8')
        const after = before.replace('<p>No. A normal click', () => '<p>$& &lt;/script&gt;&lt;script&gt;x No. A normal click')
        expect(after).not.toBe(before)
        fs.writeFileSync(pages, after)
        const out = path.join(repo, '_site')
        const result = build(repo, out)
        expect(result.status, result.stderr).toBe(0)
        const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8')
        expect(all(html, /<script\b/g)).toHaveLength(1)
        const faq = ofType(html, 'FAQPage') as unknown as Faq
        expect(faq.mainEntity[2].acceptedAnswer.text).toContain('$& </script><script>x No.')
    })
})
