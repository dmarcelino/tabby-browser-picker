# Manual tests in a running Tabby

Unit tests (`npm test`) cover the logic with fakes. This file records what was checked in a real Tabby, and what was not.

## Summary

| Platform | Tabby | Result |
|---|---|---|
| macOS (Apple silicon) | v1.0.238 (xterm 5.5) | Tested on 2026-12-15, see below. All checked scenarios passed. The notification for a detected browser that was removed was added afterwards and checked outside Tabby only. |
| Windows | v1.0.238 | **Not tested.** This includes the primary case, Tabby on Windows over SSH to a Mac, and Windows detection against a real registry. |
| Linux | v1.0.238 | **Not tested.** This includes Linux detection against real desktop entries, and Flatpak or Snap browsers. |
| any | master (xterm 6, command-based menus) | **Not tested.** |

## macOS, Tabby v1.0.238, 2026-12-15

### How it was run

- The released Tabby app, started with its own data folder (`--user-data-dir` and `TABBY_CONFIG_DIRECTORY`), with this checkout linked in as `plugins/node_modules/tabby-browser-select`. Build: `npm run build`, plugin version 0.1.0.
- Tabby was driven by a script through its DevTools port, not by hand:
  - Hovering and right-clicking were real mouse events sent to the window (`Input.dispatchMouseEvent`).
  - The native context menu can't be operated that way. For the right-click checks, `PlatformService.popupContextMenu` was replaced to record the menu Tabby was about to show. Menu entries were then chosen by calling their `click` handler. **Nobody looked at or clicked the native menu.**
  - The settings page was operated through its rendered buttons, switches and fields.
  - `child_process.spawn` was wrapped to record what the plugin started and the exit code.
- Browsers installed on the machine: Google Chrome and Safari in `/Applications`.
- The local shell was bash. No SSH session was used.

### Results

| Scenario (spec requirement) | Result |
|---|---|
| Plugin loads: `log.txt` has `browser-select plugin loaded v0.1.0` | pass |
| xterm exposes `_core.linkifier.currentLink` | pass |
| Plain URL, nothing selected: `https://github.com/Eugeny/tabby/blob/master/tabby-linkifier/src/decorator.ts` gets **Open in** for the whole URL (Link under the pointer) | pass |
| `https://en.wikipedia.org/wiki/Tabby_(cat)`: the link used is `https://en.wikipedia.org/wiki/Tabby_` (Same link as a click) | pass |
| OSC 8 link with text `docs-link` and address `https://example.com/docs`: the address is used (Link that a program embeds) | pass |
| OSC 8 address `https://example.com/a b`: **Copy link** gives `https://example.com/a%20b` (Link as received by the browser) | pass |
| OSC 8 address `ssh://host`: no **Open in** (Web links only) | pass |
| A file path that Tabby underlines: no **Open in** (Web links only) | not checked: Tabby did not underline `/etc/hosts`, so there was no hovered path to test |
| Pointer on blank space, nothing selected: no **Open in** | pass |
| Selection `https://en.wikipedia.org/wiki/Tabby_(cat)`, pointer on blank space: **Open in** for the full URL (Selection fallback) | pass |
| Selection `wiki https://en.wiki`, pointer on blank space: no **Open in** (Selection is not a single URL) | pass |
| Menu contents and order: **Default browser**, **Google Chrome**, **Safari**, an added browser, separator, **Copy link** (Menu contents) | pass |
| Position: **Open in** is its own section right after **Copy** and **Paste** | pass |
| Tab header menu: nothing added | pass |
| Right-click with Right click set to "Context menu" (press), on a plain URL and on an OSC 8 link: the menu Tabby builds contains **Open in** | pass |
| Right-click with "Paste if no selection, else copy", held 450 ms: the menu Tabby builds contains **Open in** | pass |
| **Copy link** for `https://example.com/?a=1&b=$(id)`: the clipboard has exactly that (Copy link) | pass |
| Entries still work after the pointer has left the link (xterm's current link was `null` when they were chosen) | pass |
| **Google Chrome** for `https://example.com/?a=1&b=$(id)`: started `open` with `-a`, `/Applications/Google Chrome.app` and the URL as one argument, `shell: false`, exit code 0 (Open in a detected browser, Link containing shell characters) | pass |
| **Safari**, same link: started `open` with `-a`, `/Applications/Safari.app` and the URL, exit code 0 | pass |
| **Default browser**: handler ran without an error (Open in default browser) | pass, but the script did not check which browser showed the page |
| Detection at start found Google Chrome and Safari, and nothing else (macOS detection) | pass |
| Settings page lists both browsers with their paths, and the switches, **Detect again**, **Add browser** render | pass |
| Hide Safari on the settings page: the config has `hidden: [mac:/Applications/Safari.app]`, and the next menu has no Safari (Browser hidden) | pass; "also after Tabby restarts" was not checked |
| Detection turned off: the page hides the list, and the next menu has **Default browser**, the added browser and **Copy link** (Detection turned off) | pass |
| Detection turned on again, then **Detect again**: both browsers are listed again | pass |
| **Add browser**, name and program typed into the fields: saved to the config, and listed in the next menu without a restart (Browser added) | pass |
| Added browser with program `/nonexistent/browser`: an error notification says `Could not start Missing Browser: spawn /nonexistent/browser ENOENT`, and the terminal still runs commands (Browser failure) | pass |

Not checked on macOS: move up/down, arguments and **Remove** on the settings page with real clicks (unit tests only), a browser in `~/Applications` or a subfolder (unit tests only), a link in an SSH session, an entry with an empty program.

The script's simulated hover was unreliable: after switching tabs, xterm sometimes reported no hovered link for the same mouse position, and the script retried. Whether this also happens with a hand-held mouse was not checked. The README describes the related limit ("A link that has only just appeared").

### Detected browser removed after detection

Spec scenario "Program missing" also covers a detected browser that was uninstalled after detection. On macOS, detected browsers are started with `open -a <application>`. When the application is gone, `open` itself starts fine and then exits with code 1, so the plugin reports a non-zero exit of `open` as a failure.

- Checked outside Tabby, with the plugin's `launchBrowser` and the real `/usr/bin/open`: for `/Applications/NoSuchBrowserXyz.app` the message was `Could not start Gone Browser: /usr/bin/open exited with code 1`.
- **Not checked in a running Tabby.** This was added after the run above. So was starting `open` by its full path, `/usr/bin/open`: in the run above the program was `open`, found on `PATH`. That run does show that a failure message reaches the screen as a notification.
