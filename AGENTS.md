# AGENTS.md

This repo is `tabby-browser-picker`, a Tabby plugin: an Angular module that Tabby loads at runtime. Right-click a link in a terminal and the menu lists the installed browsers (**Open in Firefox**, …), so you choose which one opens it, instead of always the system default. Installed browsers are detected automatically, and users can add their own. User-facing behaviour and setup are in `README.md`.
Upstream: https://github.com/Eugeny/tabby. Its docs are thin, so for APIs read its source (tabby-core, tabby-terminal, tabby-linkifier) or the typings in `node_modules/tabby-*`. For link detection read xterm's `src/browser/Linkifier.ts` and `OscLinkProvider.ts` in `node_modules/@xterm/xterm`. For how plugins resolve modules Tabby ships, read Tabby's `app/src/plugins.ts`.

## Commands
- Install: `npm ci --ignore-scripts`
- Build: `npm run build` (webpack, production mode → `dist/index.js`)
- Watch: `npm run watch` (development mode, with source map)
- Test: `npm test` (vitest, `src/**/*.spec.ts` and `site/**/*.spec.ts`)
- Typecheck: `npm run typecheck`
- Package check: `npm run check:package` (after a build). It fails unless `npm pack` would ship exactly `package.json`, `README.md`, `LICENSE` and `dist/index.js`.
- Release: pushing a tag `vX.Y.Z` publishes to npm through `.github/workflows/release.yml`. See `doc/RELEASING.md`.
- Website: `npm run site` builds `site/` into `_site/`. Links start with `/`, so preview it through a web server: `python3 -m http.server -d _site`. `.github/workflows/pages.yml` deploys it to `tabby-browser-picker.dariomarcelino.com` on pushes to `main` that touch `site/` or the screenshot. Pages, their metadata and FAQs are in `site/pages.mjs`, their bodies in `site/content/`. The screenshot is copied from `doc/images/` at build time; don't add a second copy. The build fails on a broken internal link or `#fragment`, or a repeated `id`.
- Run in Tabby: link the repo into Tabby's user plugins folder as `plugins/node_modules/tabby-browser-picker`, then restart Tabby after each build.
  - macOS: `~/Library/Application Support/tabby/plugins/node_modules/` (`ln -s "$PWD" …`)
  - Linux: `~/.config/tabby/plugins/node_modules/` (`ln -s "$PWD" …`)
  - Windows: `%APPDATA%\tabby\plugins\node_modules\` (`New-Item -ItemType Junction`)
  - Remove any installed copy of the plugin first.
- Check that it loaded: `log.txt` in Tabby's data folder contains `browser-picker plugin loaded v<version>`.
- Test links:
  - Plain URL: print any `https://` URL.
  - Link that a program embeds in its output (OSC 8): `printf '\e]8;;https://example.com/docs\e\\docs\e]8;;\e\\\n'`
- Check detection: open the plugin's settings page. It lists what was detected and where each browser was found, and **Detect again** reruns detection.
- Don't use `TABBY_PLUGINS`. Tabby splits it on `:`, which breaks Windows drive paths, and pointing it at a shared parent folder loads every `tabby-*` checkout in that folder.

## Rules
- Everything listed in `externals` in `webpack.config.mjs` comes from Tabby at runtime. Never bundle it, and list these packages in devDependencies only. Those are `@angular/*`, `@ng-bootstrap/*`, `rxjs`, `tabby-*`, `electron`, `@electron/*`, `windows-native-registry` (a native module Tabby ships) and Node built-ins. The exception is `windows-native-registry`: npm installs it only on Windows, so it is not a devDependency, and `src/tabbyAdapter.ts` declares the part of its API we use.
- The build fails if code from any other npm package would be bundled into `dist/index.js`. Either Tabby provides the package at runtime, and it belongs in `externals`, or you bundle it deliberately: change the guard in `webpack.config.mjs`, only for a package with a permissive licence, and ship its licence notice with it.
- Not every built-in Tabby plugin is shared with third-party plugins. tabby-core, tabby-terminal and tabby-settings are. tabby-linkifier and tabby-ssh are not: never `require` them.
- Use Tabby's public providers (`TabContextMenuItemProvider`, `ConfigProvider`, `SettingsTabProvider`), registered with `multi: true` in `src/index.ts`.
- All access to xterm or Tabby internals goes in `src/tabbyAdapter.ts` and nowhere else. That covers xterm's hovered link and loading `windows-native-registry`. Feature-detect every step and never throw. When something is missing, log once and degrade, so a Tabby or xterm update never breaks the context menu:
  - if the link can't be read, fall back to the selection
  - if the registry can't be read, skip Windows detection; added browsers keep working
- The plugin must work with the current Tabby release (v1.0.238, xterm 5.5) and with master (xterm 6, command-based menus). Check both before changing how the link or the menu is obtained.
- Angular (15), RxJS (7) and the `tabby-*` devDependencies must match the Tabby release we target. Check upstream before upgrading any of them.
- Config defaults live in the `ConfigProvider` in `src/settings.ts`, under `browserPicker`. Code reads settings through `currentSettings()`, which handles missing or invalid values. Don't scatter fallbacks through the code.
- Links come from terminal output, which may come from a remote machine. Treat them as untrusted:
  - only `http:`/`https:` links, normalized by `toWebUrl()` in `src/url.ts`
  - started with `spawn` and `shell: false`
  - the URL is always exactly one argument
  - never build a command line or pick a program from the link
- The plugin must work on every OS Tabby runs on (Windows, macOS, Linux). Don't assume a POSIX shell, a path separator or an installed browser. Browsers are detected on, and start on, the machine running Tabby, even for links in SSH sessions.
- Browser detection (`src/detect/`):
  - Runs in the background, uses only asynchronous file and process calls, and never makes the context menu wait.
  - Results stay in memory. Only the user's choices (detection on or off, hidden browser IDs, added browsers, the order of the browsers) go in the config.
  - Each platform has its own detector and its own parsers. Keep each one testable on every OS with fakes, so Windows detection is tested in CI on Linux and macOS too.
- Never change what a normal click on a link does. If a link can't be handled, leave the menu as Tabby built it.
- The version is written only in `package.json`. webpack passes it to the bundle as `__BROWSER_PICKER_VERSION__`. Never write it anywhere else.
- Keep the package name `tabby-browser-picker`, the `tabby-plugin` keyword and the `author` field in `package.json`. Tabby silently skips a plugin without `author`.
- Planned work goes through OpenSpec: `openspec/changes/`, using the `openspec-*` skills in `.agents/skills/`. Tick off tasks in the change's `tasks.md` as you finish them. The specs in `openspec/specs/` describe current behaviour.
- User-visible behaviour, settings, limits and notification texts are documented in `README.md`. Update it in the same change as the code.
- The website (`site/`) summarises `README.md`. A change to user-visible behaviour, settings or limits updates the site in the same change, with the same names for menu entries and settings. Don't state the plugin's version on it. The profile page gives commands only for combinations of browser and system recorded in `doc/TESTING.md`.
- Public repo: no secrets, tokens, hostnames, internal URLs or personal paths in code, test fixtures, docs or commit messages. Machine-specific settings go in `.env.local`, which git ignores.
- Don't bump the version or publish to npm unless asked.
- Commit messages and PR titles you write follow Conventional Commits: `type(scope): description`.
  - Types: `feat`, `fix`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`.
  - The scope is optional and names the area changed, e.g. `menu`, `link`, `launch`, `detect`, `settings`, `adapter`, `openspec`, `testing`.
  - Write the description in the imperative, lowercase, with no trailing period, e.g. `fix(link): ignore a hovered file path`.
- Never claim more than is true.

## Done means
`npm run typecheck`, `npm test`, `npm run build` and `npm run check:package` pass, and the build shows no new warnings. New behaviour comes with unit tests that fake Tabby's services, xterm, and what the detectors read (registry, file system, `plutil`), without a running Tabby.
State whether you tested the change in a running Tabby, and on which OS and Tabby version. If you did, record the results in `doc/TESTING.md`. If you couldn't, say so.
