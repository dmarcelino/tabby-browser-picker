# Design

See `proposal.md` for why and what, and `specs/project-website/spec.md` for the requirements.

## Context

- `tabby-drop-n-paste` has the site this one follows: hand-written HTML, a Node build script without dependencies, GitHub Pages deployed from Actions. `tabby-tomux` has a later version of it, with menus in the header and a Vitest spec, the test runner this repo uses too.
- `homepage` in `package.json` already points to the new domain. The domain has no DNS record, and GitHub Pages is off for this repo.
- The plugin is not on npm yet. Task 6.1 of `add-npm-release-and-repo-security` needs the site to answer before 0.1.0 is tagged.
- The only picture of the plugin is `doc/images/context-menu.png` (868 × 360, taken on Windows). There is no demo GIF.
- `doc/TESTING.md` records no test with a browser profile.

## Goals / Non-Goals

**Goals:**

- One visitor, one answer: someone who uses Tabby and more than one browser sees within a few lines what the plugin does, and installs it.
- The site builds without `npm ci`, and a mistake that would ship a broken page fails CI on the pull request.

**Non-Goals:**

- A look of its own, or code shared between the plugins' sites.
- Reference documentation. Settings, the config file and detection details stay in the README and are linked.

## Decisions

### D1. Two pages, for people who use Tabby and more than one browser

The audience is Tabby users who keep separate browsers or profiles, for work and private use or for testing. The action the site asks for is installing the plugin from Tabby's settings.

| | `/` | `/open-terminal-links-browser-profile/` |
|---|---|---|
| **Visitor wants** | To open a link from Tabby in another browser | To open a terminal link in their work profile, not just in a browser |
| **Message** | Right-click a link and choose the browser. A normal click stays as it was | Add the browser with its profile once, and it is an entry in the menu |
| **h1** | Choose which browser opens a link in Tabby | How to open terminal links in a specific browser profile |
| **Sections** | Screenshot, what it does, install (with the Windows setting), your browsers, which link is used, limits, security, FAQ, more documentation | Why the default browser isn't enough, steps in Tabby, programs and arguments that were tried, finding the profile's name, FAQ |
| **Main action** | Install it in Tabby (`#install`) | Install the plugin (`/#install`) |
| **Main search theme** | Tabby: open links in a different browser | Open a link in a specific browser profile from the terminal |
| **Supporting terms** | choose browser for terminal links; Tabby opens links in the wrong browser; Tabby plugin browser; copy link from terminal | open URL in Chrome profile command line; `--profile-directory`; Firefox `-P` open link; work profile links |

FAQ on `/`:

1. How do I open a link from Tabby in a browser that isn't my default?
2. Tabby opens links in the wrong browser. Does this help?
3. Does it change what a normal click does?
4. Right-click pastes instead of opening a menu. What do I do?
5. Does it work for links in SSH sessions?
6. My browser isn't in the menu. How do I add it?
7. Is it free?

FAQ on the profile page:

1. How do I find the name of a Chrome profile's folder?
2. Can I have two profiles of the same browser in the menu?
3. Where does the link go in the arguments?

What the terms are based on, from searches on 2026-12-15:

- **Seen:** people ask for this. A Tabby issue says links open in a browser that isn't the user's default ([Eugeny/tabby#10940](https://github.com/Eugeny/tabby/issues/10940)). Others ask for links in a specific profile ([xdg-utils issue 121](https://gitlab.freedesktop.org/xdg/xdg-utils/issues/121), [Let Us Open URLs in a Specific Browser Profile](https://kevin.burke.dev/?p=3881), [an Obsidian forum thread](https://forum.obsidian.md/t/opening-external-links-in-a-specific-browser-profile/67149)), or for a terminal's links in another browser ([an Xfce forum thread](https://forum.xfce.org/viewtopic.php?id=19283)). The searches returned no page that answers this for Tabby.
- **Assumed:** the exact wording people type, and how many of them there are. No search volumes were looked up.

*Alternatives:* the landing page alone, which would bury the profile steps in a page about something broader. A page comparing the plugin with browser-picker apps such as Velja or Finicky: nothing found shows that Tabby users search for that, and its statements about other tools would have to be kept up to date.

### D2. Files from `tabby-drop-n-paste`, with the menu and fixes from `tabby-tomux`

`site/build.mjs`, `template.html`, `style.css` and `pages.mjs` start as copies of `tabby-drop-n-paste`'s, which is MIT like this repo. From `tabby-tomux` come the header menu (a `<details>` element, so no JavaScript) with its styles, the repeated tag removal in `htmlToText`, and the structure of `site/site.spec.ts`. `tabby-tomux` is GPL-3.0, but the maintainer is the only author of its site and may license those parts under MIT here. Comments at the top of the files say where they come from. Its comparison-page styles are left out.

The header is **Home**, **Browser profiles**, **Tabby Plugins** (tabby-tomux, tabby-drop-n-paste, tabby-bell-indicator), **Source**, **npm**. The avatar and favicon load from dariomarcelino.com, as on the other sites.

*Alternative:* a static site generator. It would add a toolchain for two pages.

### D3. The existing screenshot, copied at build time

The build copies `doc/images/context-menu.png` to `/context-menu.png`, so the README and the site show the same picture and the repo holds it once. `site/og-image.png` (1200 × 630) holds the plugin's name, one line of text and that screenshot, because the screenshot alone has the wrong proportions for social previews.

*Alternative:* waiting for a demo GIF like the one in `tabby-drop-n-paste`. The menu is one still moment, and the screenshot shows it. A GIF can replace it later without changing the spec.

### D4. Profile commands are tried before they are published

The README suggests `-P`, `work` for Firefox and `--profile-directory=Profile 1` for Chrome, but no test of either is recorded. The result can depend on the system, and on whether the browser is already running. On macOS in particular, `open` hands arguments only to a newly started application, so a profile probably needs the program inside the application bundle instead of `open`.

Each combination is tried with the browser closed and with it already running in another profile. To try first:

| Browser | System | Program | Arguments |
|---|---|---|---|
| Chrome | macOS | `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` | `--profile-directory=Profile 1` |
| Chrome | Windows | `C:\Program Files\Google\Chrome\Application\chrome.exe` | `--profile-directory=Profile 1` |
| Firefox | Windows | `C:\Program Files\Mozilla Firefox\firefox.exe` | `-P`, `work` |

What works goes on the page and in `doc/TESTING.md`. If the README turns out to be wrong, it is corrected in the same change. If nothing works, the page is dropped and this change is revised before the site is deployed.

### D5. Systems and the wrong-browser question

The site names the systems the plugin works on as the README does, and says nothing about which were tested. `doc/TESTING.md` stays the place for that.

The FAQ answer about the wrong browser says only what the plugin does: the right-click menu lets you choose, and a click still opens the system default. It links the Tabby issue and doesn't promise a fix for it.

### D6. Deployed by GitHub Actions

`.github/workflows/pages.yml` is `tabby-drop-n-paste`'s, with this repo's paths: it runs on pushes to `main` that touch `site/`, `doc/images/context-menu.png` or the workflow, and by hand. Actions are pinned to commit SHAs, with the same `checkout` and `setup-node` versions as `ci.yml` at that time. Top-level permissions are empty, and only the deploy job may write to Pages. The custom domain is set in the repo's settings, so no `CNAME` file is needed.

CI needs no new job: `site/site.spec.ts` builds the site, and `npm test` already runs on the three systems.

### D7. The site goes live just before 0.1.0

The release needs the `homepage` address to answer, and the site's install steps need the release. One of them has to be first, and the release plan already says it is the site. Until 0.1.0 is on npm and in Tabby's plugin list, the install steps find nothing and the npm link leads to a missing page.

So the site is merged when the release is ready to be tagged, the release follows the same day, and the site isn't announced anywhere before the plugin can be installed. If the release is held up for longer, the install section gets a note that the plugin isn't published yet, with a link to installing from source.

*Alternative:* pointing `homepage` to the README and releasing first. It needs another pull request, and 0.1.0 would carry that address for good, because a published version can't be changed.

## Risks / Trade-offs

- [The site and the README drift apart] → `AGENTS.md` asks for both in the same change, and the tests compare menu labels, the install search term and the Windows setting with the README.
- [Browsers change their profile arguments] → The page says what was tried, and `doc/TESTING.md` says when.
- [The style is now copied in one more repo] → Accepted, as for the other plugins' sites.
- [The avatar and favicon depend on dariomarcelino.com] → They are decoration, and the avatar has a fixed size, so the layout doesn't move without it.

## Migration Plan

1. Turn on GitHub Pages with Actions as its source, and set the custom domain. Then add the DNS record: a `CNAME` from `tabby-browser-picker` to `dmarcelino.github.io`.
2. Merge the pull request. The first deploy runs.
3. Once GitHub has issued the certificate, enforce HTTPS and check the site. Set the repo's homepage URL.
4. Continue with task 6.1 of `add-npm-release-and-repo-security`.

To roll back, revert the change on `main` and run the workflow, or unpublish the site in the repo's Pages settings. The plugin isn't affected.
