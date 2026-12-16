# Tasks

Steps marked *(after confirmation)* change something outside this checkout: a GitHub setting, a push or a pull request. Claude shows the exact command and waits for a yes, each time. Steps marked *(maintainer)* are done by the maintainer.

The references are `tabby-drop-n-paste` and `tabby-tomux`, checked out next to this repo.

## 1. Build script and layout

- [x] 1.1 Add `site/build.mjs`, `site/template.html`, `site/style.css` and `site/pages.mjs` (design D2), a 404 page in `site/content/404.html`, the `site` script in `package.json`, and `_site/` in `.gitignore`. Verify: `npm run site` works in a checkout without `node_modules`, and no name, link or text of another plugin is left outside the **Tabby Plugins** menu and the comments on where the files come from.
- [x] 1.2 Add `site/site.spec.ts` with the tests that don't depend on page content: broken link, missing fragment, repeated `id`, output folder with other files, rebuild over an earlier build, no scripts, navigation. Include `site/**/*.spec.ts` in `vitest.config.mjs` and `tsconfig.spec.json`, and update the Test line in `AGENTS.md`. Verify: `npm test` and `npm run typecheck` pass, and `npm test` fails when a link on a page is broken on purpose.

## 2. Landing page

- [x] 2.1 Write `site/content/index.html` with its metadata, FAQ and JSON-LD in `site/pages.mjs` (design D1, D3, D5), every statement taken from `README.md`. Add tests for the landing page requirements, the structured data, the supported systems, the missing version number, and the menu labels, install search term and Windows setting that must match the README. Verify: `npm test` passes.
- [x] 2.2 Make `site/og-image.png` (1200 × 630) from the screenshot and set its size and text alternative in the template. Verify: look at the image, and the test for its size passes.
- [x] 2.3 In `README.md`, link to the site near the top and add `npm run site` under Development. Verify: both are there, and `npm run check:package` still passes after a build.

## 3. Browser profile page

- [x] 3.1 Try Chrome with a profile on macOS through the plugin (design D4), with Chrome closed and with it already running in another profile. This opens browser windows on the maintainer's computer, so ask first. Verify: the program, the arguments and both results are in `doc/TESTING.md`.
  - Note: 2026-12-15: passed in all three cases (Chrome closed, Chrome open in another profile, both profiles open). Run by a script in a separate Tabby, with a Chrome data folder of its own, so the maintainer's Chrome profiles weren't used.
- [ ] 3.2 *(maintainer)* Try Chrome and Firefox with a profile on Windows in the same way. Verify: the results are in `doc/TESTING.md`, marked as reported by the maintainer. A combination that isn't tried is left off the page and doesn't hold up the other tasks.
  - Note: skipped for now by the maintainer on 2026-12-15.
- [x] 3.3 Write `site/content/open-terminal-links-browser-profile.html` with its metadata and FAQ, using only the combinations recorded in 3.1 and 3.2. Correct the profile examples in `README.md` if the results differ from them. Add tests for the profile page and for `sitemap.xml` and `robots.txt`. Verify: `npm test` passes, and each program and argument on the page is in `doc/TESTING.md`.
  - Note: written with Chrome on macOS only, because 3.2 isn't done. The README example was wrong for macOS: `open` rejects the profile arguments. Corrected. If 3.2 adds combinations, they go on the page then.

## 4. Deployment files

- [x] 4.1 Add `.github/workflows/pages.yml` (design D6). Verify: `diff` with `tabby-drop-n-paste`'s file shows only this repo's names, paths and action versions, and each pinned SHA matches its version tag.
- [x] 4.2 In `AGENTS.md`, add the Website command and the rule that the site changes together with the README. Verify: `CLAUDE.md` still shows the same content.

## 5. Check and pull request

- [x] 5.1 Look at both pages and the 404 page in a browser, at desktop width and 360 px, light and dark: layout, menu, links, no sideways scroll. Go through the header with the keyboard only. Verify: what was checked, and what wasn't, is noted under this task.
  - Note: 2026-12-15, headless Chrome 159: all three pages at 1280 and 360 px, light and dark. No sideways scroll and no broken images. With the keyboard, Tab reaches every header link, and Enter opens the **Tabby Plugins** menu. Screenshots looked at: both pages at 1280 px, the profile page at 360 px, the open menu at 360 px and the social image. Not checked: a real phone, a screen reader, other browsers.
- [x] 5.2 Run `npm run typecheck`, `npm test`, `npm run build`, `npm run check:package`, `npm run site` and `openspec validate add-project-website --strict`. Verify: all pass, the build shows no new warnings, and the package still has the same four files.
- [x] 5.3 *(after confirmation)* Commit, push the branch and open the pull request. Verify: the three `Check (...)` jobs pass.

## 6. Go live

- [x] 6.1 *(after confirmation)* Turn on GitHub Pages with GitHub Actions as the source, and set the custom domain. Verify: `gh api repos/dmarcelino/tabby-browser-picker/pages` shows `build_type` `workflow` and the domain in `cname`.
  - Note: 2026-12-15: the maintainer turned Pages on, and the custom domain was set after it.
- [x] 6.2 *(maintainer)* Add the DNS record: `CNAME`, `tabby-browser-picker` → `dmarcelino.github.io`. Verify: `dig +short tabby-browser-picker.dariomarcelino.com` shows `dmarcelino.github.io.`.
  - Note: 2026-12-15: added by Claude at the maintainer's request. It resolves to GitHub Pages.
- [x] 6.3 *(maintainer)* When 0.1.0 is ready to be tagged (design D7), merge the pull request. Verify: the Pages workflow passes on `main`.
  - Note: 2026-12-16: merged and deployed. Over http, every file the build produces is served and identical to a local build of the same commit, and an unknown address answers 404 with the site's page.
- [x] 6.4 *(after confirmation)* Once GitHub has issued the certificate, enforce HTTPS and set the repo's homepage URL to the site. Verify: `http://` redirects to `https://`; both pages, the images, `style.css`, `sitemap.xml` and `robots.txt` answer 200; an unknown address answers 404 with the site's own page.
  - Note: 2026-12-16: GitHub issued the certificate only after the custom domain was removed and added again, because it was first set before the DNS record existed. HTTPS is enforced and the homepage URL is set. Over https, every built file answers 200 and is identical to a local build, and an unknown address answers 404 with the site's page.
- [x] 6.5 After 0.1.0 is published, check the site's npm link and follow the install steps as written. If the release doesn't follow on the same day, add the note from design D7 instead, and remove it after the release. Verify: the result is noted under this task.
  - Note: 2026-12-16: 0.1.0 was published the same day, so the note from design D7 was not needed. The npm link points to the published package. The maintainer installed the plugin from Tabby on Windows and opened a link with it (reported by the maintainer, see `doc/TESTING.md`).

## Workflow follow-up

- The release continues with task 6.1 of `add-npm-release-and-repo-security`.
- Archive this change after task 6.5.
- Add this plugin to the **Tabby Plugins** menus of the other plugins' sites, in their own repos.
