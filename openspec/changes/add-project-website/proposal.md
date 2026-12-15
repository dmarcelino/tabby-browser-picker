# Proposal

## Why

The plugin's only public page is its GitHub README, a long reference document. Someone looking for a way to open a terminal link in another browser, or in a work profile, has no short page that answers the question and shows how to install the plugin.

It is also needed now: `homepage` in `package.json` already points to `https://tabby-browser-picker.dariomarcelino.com/`, which doesn't exist yet, and the release of 0.1.0 waits for it (`add-npm-release-and-repo-security`, task 6.1).

## What Changes

- **New static site in `site/`**, built by `npm run site` into `_site/`, following `tabby-drop-n-paste`'s site. No new dependencies and no JavaScript on the pages. It has:
  - `/`: the landing page. What the plugin does, the menu screenshot, installing it (with the right-click setting Windows needs), the browsers it lists, which link it uses, limits, security and a short FAQ.
  - `/open-terminal-links-browser-profile/`: a how-to page for opening a link in a specific browser profile, such as a work profile.
  - a 404 page, `sitemap.xml` and `robots.txt`.
- **Looks like dariomarcelino.com**, as the sites of the maintainer's other Tabby plugins do, with a **Tabby Plugins** menu that links to them.
- **Build checks:** a broken internal link, a missing `#fragment` or a repeated `id` fails the build, and so fails CI on the pull request.
- **Deploy:** a new workflow publishes the site to GitHub Pages at `tabby-browser-picker.dariomarcelino.com` from `main`. Pull requests build it but don't deploy it.
- **Docs:** `README.md` links to the site. `AGENTS.md` gets the site's command and the rule to keep it in step with the README.

Out of scope:

- Changes to the plugin.
- Rendering the README into the site, analytics, a blog, and pages comparing other tools.
- A demo GIF. The site starts with the existing screenshot.
- Adding this plugin to the menus of the other plugins' sites. Those are changes in their repos.
- Publishing 0.1.0 to npm, which stays in `add-npm-release-and-repo-security`.

## Capabilities

### New Capabilities

- `project-website`: the plugin's public site: its pages, where their statements come from, how it looks, the checks its build runs, and when and where it is deployed.

### Modified Capabilities

None.

## Impact

- **New:** `site/` (template, stylesheet, pages, build script, social image, tests) and `.github/workflows/pages.yml`.
- **Changed:** `package.json` (a `site` script), `vitest.config.mjs` and `tsconfig.spec.json` (include the site's tests), `.gitignore` (`_site/`), `README.md`, `AGENTS.md`, `doc/TESTING.md` (the profile commands that were tried).
- **npm package:** the same four files. The plugin's code is unchanged.
- **Outside the repo:** a DNS record for the domain, GitHub Pages with the custom domain and HTTPS, and the repo's homepage URL.
- **Order with the release:** the site goes live first, then 0.1.0 is published. In between, the install steps don't work yet (design D7).
