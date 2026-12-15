# Design

## Context

How Tabby handles links today. File references are to the Tabby repo, `master` at `4f0654da`, unless noted.

- `tabby-linkifier` installs two link sources on each terminal's xterm instance (`tabby-linkifier/src/decorator.ts`):
  - `xterm.options.linkHandler` handles OSC 8 hyperlinks. It only defines `activate`.
  - A `WebLinksAddon` built from Tabby's `LinkHandler` regexes (URLs, IP addresses, file paths). It only defines a click callback.
  - Neither one tells anyone outside when the pointer is over a link.
- A click ends in `PlatformService.openExternal` (`tabby-electron/src/services/platform.service.ts:157`), which calls `shell.openExternal`.
- xterm asks every registered link provider for links, but only the first provider in registration order that has a link at the pointer becomes the current link. Only that link's `hover`/`leave` callbacks run (`Linkifier._checkLinkProviderResult`). xterm registers its OSC 8 provider in its constructor, and Tabby's `WebLinksAddon` is registered when the terminal is decorated, so both come before anything a plugin adds.
- The hovered link is available as `linkifier.currentLink`, and the terminal core exposes the linkifier as `linkifier`. Both are present under the same names in xterm 5.5.0 (Tabby v1.0.238) and xterm 6.0.0 (Tabby master), in source and in the published bundles. For OSC 8 links, `link.text` is the address. For `WebLinksAddon` links, it is the matched text.
- The terminal body menu:
  - **v1.0.238:** `BaseTerminalTabComponent.buildContextMenu()` calls every `TabContextMenuItemProvider.getItems(tab)`.
  - **master:** the menu is built from commands (`CommandLocation.TabBodyMenu`), and `TabContextMenuItemProvider` still works through a bridge (`tabby-core/src/services/commands.service.ts:43-63`) that turns submenus into child commands.
  - **Both:** the menu is built when the right button is pressed (or released, after a long press). Tabby then shows a native Electron menu.
  - The published `tabby-core` typings (`1.0.231-nightly.0`) do not have `CommandLocation.TabBodyMenu`.
- Right-click opens the menu only when `terminal.rightClick` is `menu` (the default on macOS and Linux), or after a press longer than 250 ms in the `paste`/`clipboard` modes (`clipboard` is the Windows default). When a program is tracking the mouse (vim, tmux with mouse mode on), Tabby sends the right-click to the program instead.

## Goals / Non-Goals

**Goals:**
- Use exactly the link Tabby underlines, for both link kinds, with no selection needed.
- Work in the current Tabby release and on master without changes.
- Keep all private-API access in one file. Degrade to the selection fallback if the link can't be read, and to added browsers only if detection can't run.
- List installed browsers without any setup, from each operating system's own record of what is a web browser.

**Non-Goals:**
- Detecting browsers on the remote machine of an SSH session.
- Browser profiles (e.g. a specific Chrome or Firefox profile) as separate entries. Users can add them as their own browsers with the right arguments.
- Rules that send some links to a given browser automatically (by domain, profile, etc.).
- Changing what a normal click does.
- Changing which text Tabby recognises as a link. Tabby's URL pattern stops at brackets and at characters such as `$`, and the plugin inherits that.
- Opening links in a browser on the remote machine of an SSH session.
- Showing a menu when a program is tracking the mouse.

## Decisions

### 1. A plugin, not a change to Tabby
Ship as the `tabby-browser-select` plugin. Users get it without waiting for an upstream release, and it can be offered upstream later.
**Alternative:** add hover tracking and the menu to `tabby-linkifier`. That would be cleaner, because it needs no private API, but it depends on upstream review and release timing. The adapter below keeps the private access small enough that switching later is cheap.

### 2. Read xterm's current link when the menu is built
When `getItems` runs, read `xterm._core.linkifier.currentLink?.link.text`, then validate it (Decision 5). The `currentLink` property is the result of xterm's hover tracking, so the plugin gets the hover-based result without adding its own tracking.

The URL must be captured at that moment and kept in the menu items' click handlers. After the native menu opens, the pointer leaves the terminal, and xterm clears `currentLink` on `mouseleave`.

Alternatives considered:
- **Register our own link provider with `hover`/`leave`.** Rejected. xterm only calls `hover` on the first provider's link at a position, so for URLs Tabby already matches, our provider never hears about them.
- **Wrap `xterm.options.linkHandler` to add `hover`/`leave`.** This uses only public API, but it covers OSC 8 links only, so on its own it can't meet the plain-URL requirement. It also has to be re-applied if Tabby replaces the handler.
- **Wrap every entry in the linkifier's provider list to watch hovers.** Also private, more invasive, and it has to handle providers being added and removed.
- **Work out the cell under the pointer and re-run a URL regex.** This duplicates Tabby's link detection and drifts from it. It also can't see OSC 8 addresses without private buffer attributes.

### 3. All private access in `src/tabbyAdapter.ts`
That file has two exported functions: `hoveredLinkText(tab): string | null` (described here) and `loadRegistry()` (Decision 9).
- It checks each step before using it: `frontend`, `xterm`, `_core`, `linkifier`, `currentLink`, `link.text` is a string.
- If any step is missing, it returns `null` and logs once per session through Tabby's `LogService` (`create('browser-select')`).
- It never throws.

The rest of the code uses only public Tabby API.

### 4. Menu through `TabContextMenuItemProvider`
- The provider returns one `submenu` item, **Open in**, for terminal tabs (`tab instanceof BaseTerminalTabComponent`) when a URL is found.
- It returns `[]` when `tabHeader` is `true`, for other tabs, and when no URL is found.
- It sits next to Tabby's clipboard items (the weight is set during implementation by checking both Tabby versions).

**Alternative:** a `CommandProvider` with `CommandLocation.TabBodyMenu`. This does not exist in the current release or in the published typings. Revisit once a release ships it, before the bridge is removed.

Master's bridge derives command IDs from labels, and the first item with a given ID wins. So the plugin makes labels unique: a second browser with the same name gets ` (2)`, a third ` (3)`, and so on.

### 5. One function decides what counts as a link
`toWebUrl(text): string | null` (pure, in `src/url.ts`):
- trims the text,
- rejects text containing whitespace,
- parses it with `new URL()`,
- accepts only `http:`/`https:`,
- returns `url.href`.

The browser and the clipboard both get `href`, which percent-encodes characters that are not allowed in a URL. Text without a scheme, such as `www.example.com`, does not parse and gets no menu. Tabby's own click would also fail to open it.

Order of sources: the hovered link first, then the selection (`tab.frontend.getSelection()`).

### 6. Start browsers with `child_process.spawn`
- Every browser, detected or added, becomes the same launcher shape: `{ id, name, program, args }`. Each element of `args` is either a fixed string or a URL marker.
  - Added browsers: each `%u` in an argument becomes the URL marker. If no argument contains `%u`, a URL marker is added at the end.
  - Detected browsers: built by each platform's detector (Decision 9).
- Call: `spawn(program, args, { shell: false, detached: true, stdio: 'ignore' })`, then `unref()`, with each URL marker replaced by the URL. Building the argument list is a pure function in `src/launch.ts`.
- Errors: a listener on the process's `error` event shows a toast that names the browser.
- A launcher can be marked `failsByExitCode`. Then a non-zero exit code of the process shows the same toast. Only the macOS detector sets it: `open` starts even when the application is gone, and reports that by exiting with 1. It is never set for a browser's own program, whose exit code says nothing about the launch.

**Alternative:** `PlatformService.exec(app, argv)`. Rejected because it wraps `execFile`, which waits for the process to exit and buffers its output. A browser started cold keeps running, and the plugin only needs to start it.

With `shell: false`, Node on Windows refuses to start `.bat`/`.cmd` files. The README tells users to point at the browser's `.exe`.

**Platform examples for the README:**

| Platform | Program | Arguments |
|---|---|---|
| Windows | `C:\Program Files\Mozilla Firefox\firefox.exe` | none |
| macOS | `open` | `-a`, `Firefox`, `%u` |
| Linux | `firefox` | none |

### 7. Settings
- **Stored values:**
  - `ConfigProvider` default: `browserSelect: { detection: { enabled: true, hidden: [] }, browsers: [] }`.
  - `detection.hidden` holds the IDs of hidden detected browsers (Decision 9). IDs that no longer match a detected browser are kept, so a browser that is reinstalled stays hidden.
  - Each entry in `browsers`: `{ name: string, program: string, args: string[] }`.
  - Code reads settings through `currentSettings()` (`src/settings.ts`). It drops entries with an empty `program`, and uses the program's file name when `name` is empty.
- **Settings page:** a `SettingsTabProvider` page with two sections.
  - **Detected browsers:** a switch to turn detection on or off, a **Detect again** button, and one row per detected browser with its name, where it was found, and a show/hide switch. While detection runs, the section says so.
  - **Your browsers:** one row per added browser with name, program, arguments as separate fields that can be added and removed, plus move up/down and remove buttons.
  - The page writes with `config.save()`. The menu reads settings on every right-click, so changes apply immediately.
  - Arguments are separate fields, not a single string. This avoids having to define quoting rules for spaces in arguments.

### 8. Tests
- **Unit tests (vitest)** on the pure modules: `toWebUrl`, argument building, label de-duplication, and menu building.
- **Adapter tests:** `hoveredLinkText` against fake xterm shapes (xterm 5 and 6 layouts, missing members, non-string `text`). `loadRegistry` when the module is missing or throws.
- **Detection tests:** each platform detector runs against fakes of what it reads: a fake registry, a fake file system with `.app` bundles and a fake `plutil`, and a fake XDG tree with `.desktop` files. The parsers (Windows command lines, desktop entries, `Exec` lines) have their own tests. These tests run on every OS in CI, so the Windows detector is also tested on Linux and macOS.
- **No running Tabby needed:** Tabby's Angular services are faked.
- **Manual run in Tabby:** recorded in `doc/TESTING.md`. The primary case is Tabby on Windows over SSH to macOS, using both right-click modes.

### 9. Detecting installed browsers
A `BrowserDetectionService` runs detection once, in the background, when the plugin loads, unless detection is turned off. It runs again on **Detect again**.
- Results are kept in memory, not in the config. The menu reads whatever is ready. A right-click never waits for detection.
- Each detector returns `{ id, name, program, args, source }` entries. `source` is shown on the settings page.
- A detector that fails returns nothing and logs one line. Detectors for other sources still contribute.
- Only the detector for the current platform runs.
- All file and process work is asynchronous, so the renderer is not blocked.

**Windows** (`src/detect/windows.ts`)
- **Source:** browsers registered under `Clients\StartMenuInternet`, the documented list Windows uses for its default-browser settings.
- **Reading the registry:** through `windows-native-registry`, which Tabby ships in its app `node_modules`. Tabby adds that folder to the module path plugins use (`app/src/plugins.ts`, `initModuleLookup`). Tabby itself uses the module in tabby-local and tabby-electron. `loadRegistry()` in the adapter `require`s it and returns `null` if that fails. The module is a webpack external, never bundled.
- **Keys read, in order:**
  1. `HKCU\SOFTWARE\Clients\StartMenuInternet`
  2. `HKLM\SOFTWARE\Clients\StartMenuInternet`
  3. `HKLM\SOFTWARE\WOW6432Node\Clients\StartMenuInternet`

  The first key with a given subkey name wins.
- **Each browser:**
  - ID: `win:<subkey name>`.
  - Name: the subkey's default value, falling back to the subkey name.
  - Program and arguments: the default value of `shell\open\command`. Environment variables such as `%ProgramFiles%` are expanded, and the value is split with Windows command-line quoting rules. The first part is the program. `%1` in the rest becomes the URL marker. If there is no `%1`, the URL marker goes at the end.
  - A browser whose program file does not exist is left out.
- **Alternatives considered:**
  - `reg.exe query`: prints in the console code page, which garbles non-ASCII names and paths.
  - `reg.exe export`: writes UTF-16 but needs a temporary file per key.
  - PowerShell: slow to start and sometimes restricted by policy.

  The native module avoids all three problems and Tabby already depends on it.

**macOS** (`src/detect/macos.ts`)
- **Source:** `.app` bundles in `/Applications`, its direct subfolders and `~/Applications` whose `Info.plist` declares `http` or `https` in `CFBundleURLTypes`.
- **Fast filter:** the `Info.plist` is read as raw bytes, and only files containing `CFBundleURLTypes` are looked at further.
- **Reading the plist:** `plutil -extract CFBundleURLTypes json -o - <Info.plist>` (built into macOS, works on binary and XML plists), at most 4 at a time, each with a 5 s timeout.
- **Each browser:**
  - ID: `mac:<bundle path>`.
  - Name: the bundle's folder name without `.app`, as Finder shows it.
  - Launch: `/usr/bin/open` with `-a`, the bundle path, and the URL marker, marked `failsByExitCode` (Decision 6). The path is absolute, like `plutil`'s, so that a program named `open` earlier on `PATH` can't receive the links.
- **Alternatives considered:**
  - Launch Services (`LSCopyAllHandlersForURLScheme`): needs native code.
  - `lsregister -dump`: undocumented, large and slow.
  - Electron's `app.getApplicationNameForProtocol`: only returns the default handler.
  - Scanning folders misses browsers installed elsewhere. Users can add those themselves.

**Linux** (`src/detect/linux.ts`)
- **Source:** `.desktop` files in the XDG application directories:
  1. `$XDG_DATA_HOME/applications` (default `~/.local/share/applications`)
  2. each `<dir>/applications` in `$XDG_DATA_DIRS` (default `/usr/local/share:/usr/share`)

  Subfolders are read too. Flatpak and Snap export their desktop entries into directories that are on `XDG_DATA_DIRS` when they are installed.
- **Desktop file ID:** the path relative to the `applications` directory, with `/` replaced by `-`. The first directory with a given ID wins, which is the XDG precedence rule.
- **Included:**
  - only the `[Desktop Entry]` group,
  - only `Type=Application`,
  - only entries whose `MimeType` includes `x-scheme-handler/http` or `x-scheme-handler/https`.
- **Excluded:**
  - `Hidden=true`,
  - `NoDisplay=true`,
  - `Terminal=true` (a text-mode browser needs a terminal, and the plugin starts programs without one),
  - entries whose `TryExec` is neither an existing absolute path nor found on `PATH`.
- **Each browser:**
  - ID: `linux:<desktop file id>`.
  - Name: the entry's unlocalised `Name`.
  - Program and arguments: from `Exec`, unescaped and split with the Desktop Entry Specification's quoting rules. The first of `%u`, `%U`, `%f` or `%F` becomes the URL marker, and later ones are dropped. `%i`, `%c`, `%k` and the deprecated codes are dropped. `%%` becomes `%`. If there is no URL or file code, the URL marker goes at the end.
  - Other words in `Exec` are passed through unchanged. That includes Flatpak's `@@u`/`@@` forwarding markers, which `flatpak run` needs around the URL.
- **Alternatives considered:** `gio launch` or `gtk-launch` would launch the entry for us, but they are not installed everywhere and would hide errors.

## Risks / Trade-offs

- [xterm renames or removes `linkifier`/`currentLink`] → The adapter returns `null`, logs once, and the selection fallback still works. Adapter tests describe both known layouts, so an upgrade that breaks them is caught by checking the new layout against those tests.
- [Right-click comes before xterm has finished resolving links for a line it just entered] → No current link. The menu falls back to the selection or omits **Open in**. A second right-click works. This is documented in the README.
- [Windows users on the default `clipboard` right-click mode only get a menu on a long press] → The README says to set Right click to "Context menu".
- [Programs that track the mouse get the right-click instead of Tabby] → Out of scope. The README notes it.
- [Master's command bridge is deprecated and may be removed] → Track upstream. Switch to `CommandProvider` (Decision 4) when the targeted release ships it.
- [A configured program is a script or a URL handler, not a browser] → The plugin only starts what the user configured. It never builds a command line from the link, so a link can't change which program runs.
- [The link comes from untrusted remote output] → Only http(s) links, normalized with `href`, passed as a single argument without a shell.
- [Tabby stops shipping `windows-native-registry`, or changes its module path] → `loadRegistry()` returns `null`. Windows detection is empty, the log says why, and added browsers still work.
- [A browser is installed somewhere detection doesn't look: a portable browser, a macOS app outside the scanned folders, a Windows browser that doesn't register] → The user adds it under **Your browsers**. The README lists where each OS is searched.
- [Detection lists something that is not really a browser, for example a browser-picker app or a helper that handles web links] → The user hides it. It stays hidden by ID.
- [A detected browser is uninstalled while Tabby runs] → Starting it fails, and the toast names it (spec: Browser failure). On macOS the failure is `open`'s exit code. On Linux, an entry that starts through a helper such as `flatpak run` is not covered: the helper starts, and its exit code is not watched. **Detect again** removes it.
- [Many `.app` bundles on macOS] → The raw-bytes filter skips most bundles without starting a process. `plutil` runs at most 4 at a time, in the background.

## Migration Plan

New plugin, nothing to migrate. To roll back, uninstall the plugin. The `browserSelect` config section can stay; Tabby ignores unknown sections. Detection results are never written to the config, so nothing goes stale there.

## Open Questions

- Licence: MIT is assumed (no code is ported from GPL sources). Confirm before the first publish.
