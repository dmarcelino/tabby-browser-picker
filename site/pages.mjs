// The site's pages: where each one's body lives, its metadata and its FAQ.
// Every statement about the plugin must match README.md (see AGENTS.md).

export const ORIGIN = 'https://tabby-browser-picker.dariomarcelino.com'
export const REPO = 'https://github.com/dmarcelino/tabby-browser-picker'
export const NPM = 'https://www.npmjs.com/package/tabby-browser-picker'

const PROFILES = '/open-terminal-links-browser-profile/'

/** Links in the header, in order. `page` marks the entry for a page of this site; `children` makes a menu. */
export const NAV = [
    { label: 'Home', href: '/', page: 'home' },
    { label: 'Browser profiles', href: PROFILES, page: 'profiles' },
    {
        label: 'Tabby Plugins',
        children: [
            { label: 'tabby-tomux', href: 'https://tabby-tomux.dariomarcelino.com/' },
            { label: 'tabby-drop-n-paste', href: 'https://tabby-drop-n-paste.dariomarcelino.com/' },
            { label: 'tabby-bell-indicator', href: 'https://tabby-bell-indicator.dariomarcelino.com/' },
        ],
    },
    { label: 'Source', href: REPO },
    { label: 'npm', href: NPM },
]

const author = { '@type': 'Person', name: 'Dário Marcelino', url: 'https://dariomarcelino.com/' }

/**
 * Each page: `id` (matches NAV `page`), `path` (URL path), `out` (file in the output folder),
 * `content` (body in site/content/), `title`, `description`, `faq` (rendered where the body
 * has `{{faq}}`, and as FAQPage JSON-LD), `jsonLd` (other JSON-LD objects), `inSitemap`.
 * FAQ answers are HTML; the JSON-LD gets their text.
 */
export const PAGES = [
    {
        id: 'home',
        path: '/',
        out: 'index.html',
        content: 'index.html',
        title: 'tabby-browser-picker: open links from Tabby in any browser',
        description: 'Free plugin for the Tabby terminal: right-click a link and choose which installed browser opens it, instead of always the system default.',
        inSitemap: true,
        jsonLd: [{
            '@type': 'SoftwareApplication',
            name: 'tabby-browser-picker',
            description: 'A plugin for the Tabby terminal that adds an entry for each browser to the context menu of a link.',
            applicationCategory: 'DeveloperApplication',
            applicationSubCategory: 'Tabby terminal plugin',
            operatingSystem: 'Windows, macOS, Linux',
            url: `${ORIGIN}/`,
            downloadUrl: NPM,
            installUrl: `${ORIGIN}/#install`,
            screenshot: `${ORIGIN}/context-menu.png`,
            license: 'https://opensource.org/license/mit',
            isAccessibleForFree: true,
            author,
            sameAs: [REPO, NPM],
        }],
        faq: [
            {
                q: 'How do I open a link from Tabby in a browser that isn’t my default?',
                a: '<p>With the plugin installed, right-click the link and choose the browser, <strong>Open in Firefox</strong> for example. You don’t have to select the link first.</p>',
            },
            {
                q: 'Tabby opens links in the wrong browser. Does this help?',
                a: '<p>It gives you a way around it: right-click the link and choose the right browser. A normal click still goes to the browser your system reports as the default, which isn’t always the one you expect: see <a href="https://github.com/Eugeny/tabby/issues/10940">this Tabby issue</a>. The plugin doesn’t change that.</p>',
            },
            {
                q: 'Does it change what a normal click does?',
                a: '<p>No. A normal click on a link works exactly as before.</p>',
            },
            {
                q: 'Right-click pastes instead of opening a menu. What do I do?',
                a: '<p>That is Tabby’s default on Windows, where only a long press opens the menu. Go to <strong>Settings → Terminal → Right click</strong> and choose <strong>Context menu</strong>.</p>',
            },
            {
                q: 'Does it work for links in SSH sessions?',
                a: '<p>Yes. The link opens in a browser on the computer where Tabby runs. The browsers of the remote machine are neither detected nor started.</p>',
            },
            {
                q: 'My browser isn’t in the menu. How do I add it?',
                a: `<p>If you have just installed it, open <strong>Settings → Browser Picker</strong> and click <strong>Detect again</strong>. Otherwise use <strong>Add browser</strong> there and enter its program. You can give it arguments too, for example to <a href="${PROFILES}">open links in a specific profile</a>.</p>`,
            },
            {
                q: 'Is it free?',
                a: `<p>Yes. It is open source under the MIT License. The <a href="${REPO}">source is on GitHub</a>, and so are <a href="${REPO}/issues">bug reports and ideas</a>.</p>`,
            },
        ],
    },
    {
        id: 'profiles',
        path: PROFILES,
        out: 'open-terminal-links-browser-profile/index.html',
        content: 'open-terminal-links-browser-profile.html',
        title: 'How to open terminal links in a specific browser profile',
        description: 'Open links from the terminal in your work profile: add a browser with a chosen profile to the right-click menu of the Tabby terminal.',
        inSitemap: true,
        jsonLd: [{
            '@type': 'TechArticle',
            headline: 'How to open terminal links in a specific browser profile',
            url: ORIGIN + PROFILES,
            author,
            about: ['Tabby', 'Browser profiles', 'Google Chrome'],
        }],
        faq: [
            {
                q: 'How do I find the name of a Chrome profile’s folder?',
                a: '<p>Open <code>chrome://version</code> in that profile. The last part of <strong>Profile Path</strong> is the folder’s name, such as <code>Profile 1</code>. It isn’t the name Chrome shows for the profile, such as “Work”.</p>',
            },
            {
                q: 'Can I have two profiles of the same browser in the menu?',
                a: '<p>Yes. Add the browser once for each profile, with a different name and profile argument. You can hide the detected entry for that browser if you no longer need it.</p>',
            },
            {
                q: 'Where does the link go in the arguments?',
                a: '<p>It is added as the last argument. If the browser needs it somewhere else, write <code>%u</code> there: each <code>%u</code> in an argument is replaced by the link.</p>',
            },
        ],
    },
    {
        id: '404',
        path: '/404.html',
        out: '404.html',
        content: '404.html',
        title: 'Page not found | tabby-browser-picker',
        description: 'This page doesn’t exist. tabby-browser-picker is a Tabby plugin for choosing which browser opens a link in the terminal.',
        inSitemap: false,
        noindex: true,
        jsonLd: [],
        faq: [],
    },
]
