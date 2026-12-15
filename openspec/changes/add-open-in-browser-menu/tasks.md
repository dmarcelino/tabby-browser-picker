# Tasks

## 1. Scaffold the plugin

- [x] 1.1 Add `package.json`, modelled on `tabby-tomux`:
  - name `tabby-browser-select`, keyword `tabby-plugin`, `author`, licence MIT, `main: dist/index.js`, `files`
  - scripts `build`, `watch`, `typecheck`, `test`, `check:package`
  - `tabby-core`, `tabby-settings`, `tabby-terminal` at `1.0.231-nightly.0`, plus Angular 15, RxJS 7 and `@xterm/xterm`, as devDependencies only
  - not `windows-native-registry`: the package installs only on Windows (`"os": ["win32"]`), so `npm ci` fails with it on macOS and Linux. `src/tabbyAdapter.ts` declares the part of its API the plugin uses.

  Verify: `npm ci --ignore-scripts` succeeds.
- [x] 1.2 Add `tsconfig.json`, `tsconfig.spec.json`, `vitest.config.mjs` and `webpack.config.mjs`. The webpack externals are `@angular/*`, `@ng-bootstrap/*`, `rxjs`, `tabby-*`, `electron`, `@electron/*`, `windows-native-registry` and Node built-ins. Webpack passes the version from `package.json` as `__BROWSER_SELECT_VERSION__`.

  Verify: an empty `src/index.ts` module builds to `dist/index.js` and `npm run typecheck` passes.
- [x] 1.3 Add `scripts/check-package.mjs`. It fails unless `npm pack` would ship exactly `package.json`, `README.md`, `LICENSE` and `dist/index.js`.

  Verify: `npm run check:package` passes after a build.
- [x] 1.4 Add `LICENSE` (MIT), `.gitignore` (`node_modules/`, `dist/`, `.env.local`) and `CLAUDE.md` as a symlink to `AGENTS.md`.

  Verify: `git status` shows no build output.
- [x] 1.5 Add `.github/workflows/ci.yml`, running `typecheck`, `test`, `build` and `check:package` on Linux, macOS and Windows.

  Verify: the workflow runs green on a pushed branch.

## 2. Find the link

- [x] 2.1 Add `src/url.ts` with `toWebUrl(text)` (design Decision 5).

  Verify: unit tests cover http and https, other schemes, `www.` without a scheme, surrounding whitespace, inner whitespace, and percent-encoding of a space.
- [x] 2.2 Add `src/tabbyAdapter.ts` with `hoveredLinkText(tab)` (design Decision 3). It is the only file that touches xterm or Tabby internals, and it logs once per session through `LogService`.

  Verify: unit tests pass for:
  - the xterm 5.5 and 6.0 layouts
  - no current link
  - a missing `_core` or `linkifier`
  - a non-string `text`
  - a getter that throws
- [x] 2.3 Add `src/linkSource.ts`, which picks the link: the hovered link through `toWebUrl`, otherwise the selection through `toWebUrl`.

  Verify: unit tests pass for:
  - hovered link wins over the selection
  - selection used when no link is hovered
  - a hovered non-web link with a URL selection uses the selection
  - nothing found returns `null`

## 3. Settings model and launchers

- [x] 3.1 Add `src/settings.ts`: a `ConfigProvider` with the `browserSelect` defaults from design Decision 7, and `currentSettings()`. It drops added browsers without a program, fills in missing names, and treats a missing or invalid `detection` section as enabled with nothing hidden.

  Verify: unit tests cover a missing section, an empty program, an empty name, non-array `args`, and a non-array `hidden`.
- [x] 3.2 Add the launcher shape and `buildArgs(launcher, url)` to `src/launch.ts`, plus `fromAddedBrowser(entry)`, which turns `%u` into the URL marker or adds one at the end (design Decision 6).

  Verify: unit tests cover `%u` in the middle of an argument, several `%u`, no `%u`, and each README example from 5.2.

## 4. Detect installed browsers

- [x] 4.1 Add `loadRegistry()` to `src/tabbyAdapter.ts`. It `require`s `windows-native-registry` and returns `null` (logging once) if that fails.

  Verify: unit tests cover the module present, missing, and throwing on load.
- [x] 4.2 Add `src/detect/windowsCommand.ts`: expand `%VAR%` environment variables, split a command line with Windows quoting rules, and turn `%1` into the URL marker (or add it at the end).

  Verify: unit tests cover a quoted program path with spaces, extra arguments, `%1` inside quotes, `%ProgramFiles%`, and an unknown variable left as is.
- [x] 4.3 Add `src/detect/windows.ts`, which reads the three `StartMenuInternet` keys in order and builds `win:` entries (design Decision 9). The first key wins for a given subkey, and entries whose program file doesn't exist are left out.

  Verify: unit tests with a fake registry and file system cover:
  - Firefox and Edge registered for the machine
  - the same browser registered for the user and the machine (the user's wins)
  - a missing default value (falls back to the subkey name)
  - a program file that doesn't exist
  - a registry read that throws
- [x] 4.4 Add `src/detect/macos.ts`, which scans `/Applications`, its direct subfolders and `~/Applications`, filters `Info.plist` files by the `CFBundleURLTypes` bytes, runs `plutil -extract CFBundleURLTypes json -o -` at most 4 at a time with a 5 s timeout, and builds `mac:` entries that launch with `/usr/bin/open -a`.

  Verify: unit tests with a fake file system and a fake `plutil` cover:
  - a browser declaring `https`
  - an app declaring only a custom scheme
  - an app without `CFBundleURLTypes` (`plutil` not called)
  - an app in a subfolder
  - `plutil` failing or timing out
  - a missing `~/Applications`
- [x] 4.5 Add `src/detect/desktopEntry.ts`: parse the `[Desktop Entry]` group of a `.desktop` file, and unescape, split and expand its `Exec` line following the Desktop Entry Specification (design Decision 9).

  Verify: unit tests cover:
  - quoted arguments with escaped `"`, `` ` ``, `$` and `\`
  - `%u`, `%U`, `%f` and `%F` (only the first one kept)
  - `%i`, `%c` and `%k` dropped
  - `%%`
  - no URL code
  - Flatpak's `@@u %u @@`
  - other groups ignored
  - comments and blank lines
- [x] 4.6 Add `src/detect/linux.ts`, which walks the XDG application directories (including subfolders), applies XDG precedence by desktop file ID, filters by `MimeType`, `Type`, `Hidden`, `NoDisplay`, `Terminal` and `TryExec`, and builds `linux:` entries.

  Verify: unit tests with a fake XDG tree cover:
  - `XDG_DATA_HOME` and `XDG_DATA_DIRS` unset and set
  - a user entry overriding a system entry
  - an entry in a subfolder (ID uses `-`)
  - `NoDisplay=true`
  - `Terminal=true`
  - `TryExec` missing on `PATH`
  - an entry handling only `x-scheme-handler/http`
  - an unreadable directory
- [x] 4.7 Add `BrowserDetectionService` (`src/detect/service.ts`). It runs only the current platform's detector, starts in the background when the plugin loads unless detection is off, never runs two detections at once, exposes the latest result and a "detecting" flag, and logs one line per failed source.

  Verify: unit tests cover:
  - start on load
  - detection off (detector not called)
  - **Detect again** while a detection is running (no second run)
  - a detector that throws (empty result, one log line)
  - a result read before detection finishes (empty, no waiting)
- [x] 4.8 Document detection in `README.md`: where each OS is searched, what is left out, how to hide a detected browser, how to turn detection off, and that browsers installed elsewhere can be added by hand.

  Verify: the README's search locations match `src/detect/*.ts`.

## 5. Settings page

- [x] 5.1 Add the settings page (`SettingsTabProvider` and component) with two sections:
  - **Detected browsers:** a detection on/off switch, **Detect again**, and per detected browser its name, source and a show/hide switch. It shows a notice while detection runs.
  - **Your browsers:** add, edit, remove and reorder, with arguments as separate fields.

  Everything is saved with `config.save()`.

  Verify: component tests with a fake `ConfigService` and a fake detection service show that:
  - each action produces the expected stored settings
  - hiding stores the browser's ID
  - turning detection off stops further detection
  - **Detect again** calls the service once
- [x] 5.2 Document the settings in `README.md`: each field, the `%u` placeholder, the `.exe` requirement on Windows, and the Windows, macOS and Linux examples from design Decision 6.

  Verify: each README example matches a `fromAddedBrowser` and `buildArgs` unit test case from 3.2.

## 6. Open the link

- [x] 6.1 Add `launchBrowser(launcher, url)` to `src/launch.ts`. It uses `spawn` with `shell: false`, `detached: true`, `stdio: 'ignore'` and `unref()`, and shows a toast naming the browser on the process's `error` event. For a launcher marked `failsByExitCode` (browsers detected on macOS, which start through `open`), a non-zero exit code shows the same toast.

  Verify: unit tests with a fake `spawn` check:
  - the exact program and arguments for an added browser and for a detected browser from each OS
  - that `shell` is false
  - a URL containing `&`, `$(` and spaces arrives as one argument
  - an `error` event produces the toast and does not throw
  - a non-zero exit produces the toast only for a launcher marked `failsByExitCode`
- [x] 6.2 Add `src/menu.ts`, which builds the **Open in** submenu in this order:
  1. **Default browser** (`PlatformService.openExternal`)
  2. detected browsers that aren't hidden, sorted by name
  3. added browsers in their configured order
  4. a separator
  5. **Copy link** (`PlatformService.setClipboard`)

  Labels are unique across both lists, and each click handler uses the URL captured when the menu was built.

  Verify: unit tests check:
  - the order
  - hidden browsers left out
  - detection off
  - label de-duplication across detected and added browsers (`Firefox`, `Firefox (2)`)
  - clicking after the hovered link has gone still uses the captured URL
- [x] 6.3 Add `src/contextMenu.ts`, a `TabContextMenuItemProvider` that returns the submenu only for terminal tabs, not for the tab header, and only when a URL is found. Register it, the `ConfigProvider` and the `SettingsTabProvider` with `multi: true` in `src/index.ts`, provide `BrowserDetectionService` so it starts when the plugin loads, and log `browser-select plugin loaded v<version>` on load.

  Verify: unit tests cover a terminal tab with a link, a terminal tab without one, `tabHeader: true`, and a non-terminal tab.
- [x] 6.4 Describe the user-visible behaviour in `README.md`:
  - the menu and where the link comes from
  - the selection fallback
  - http(s) links only
  - links follow Tabby's URL pattern (brackets end a link)
  - Windows "Context menu" right-click setting
  - programs that track the mouse
  - browsers are detected on, and open on, the machine running Tabby, also for SSH sessions
  - how to load the plugin from source

  Verify: every requirement in `specs/open-link-in-browser/spec.md` is reflected in the README.

## 7. Check in a running Tabby

- [ ] 7.1 Load the built plugin into Tabby v1.0.238 on Windows, connect over SSH to a Mac, and run every scenario in `specs/open-link-in-browser/spec.md` that applies to Windows, in both "Context menu" and "Paste if no selection, else copy" (long press) right-click modes. Check that the detected list matches the browsers in Windows' Default apps settings. Print the OSC 8 cases with `printf '\e]8;;URL\e\\TEXT\e]8;;\e\\\n'`. Record the results in `doc/TESTING.md`.

  Verify: `doc/TESTING.md` lists each scenario with a pass or fail.
- [ ] 7.2 On macOS and on Linux, repeat:
  - the plain-URL, OSC 8 and default-browser scenarios
  - that platform's detection scenarios, opening each detected browser once
  - on Linux, one Flatpak or Snap browser if available

  Then repeat the plain-URL and detection scenarios with a Tabby build from master (xterm 6, command-based menus). Record the results in `doc/TESTING.md`.

  Verify: `doc/TESTING.md` has an entry per platform and Tabby version, or says which ones could not be tested.
- [x] 7.3 Confirm `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package` pass with no new build warnings.

  Verify: the command output is clean.

## Workflow follow-up

- Confirm the licence (design Open Questions) before the first publish.
- Archive the change once it has been reviewed and merged.
