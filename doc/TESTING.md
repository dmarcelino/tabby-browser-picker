# Manual tests in a running Tabby

Unit tests (`npm test`) cover the logic with fakes. This file records what was checked in a real Tabby, and what was not.

## Summary

| Platform | Tabby | Result |
|---|---|---|
| macOS (Apple silicon) | v1.0.238 (xterm 5.5) | Tested on 2026-12-15, see below. All checked scenarios passed. |
| Windows | v1.0.238 | Checked by hand by the maintainer. The results per scenario are not recorded in this file. |
| Linux | v1.0.238 | **Not tested.** This includes Linux detection against real desktop entries, and Flatpak or Snap browsers. |
| any | master (xterm 6, command-based menus) | **Not tested.** |

## macOS, Tabby v1.0.238, 2026-12-15

### How it was run

- The released Tabby app with its normal data folder, and this checkout linked in as `plugins/node_modules/tabby-browser-select`. Build: `npm run build`, plugin version 0.1.0. An earlier run the same day, with a separate empty data folder, gave the same results for the scenarios it covered.
- Tabby was driven by a script through its DevTools port, not by hand:
  - Hovering and right-clicking were real mouse events sent to the window (`Input.dispatchMouseEvent`).
  - The native context menu can't be operated that way. For the right-click checks, `PlatformService.popupContextMenu` was replaced to record the menu Tabby was about to show. Menu entries were then chosen by calling their `click` handler. **Nobody looked at or clicked the native menu.**
  - The settings page was operated through its rendered buttons, switches and fields.
  - `child_process.spawn` was wrapped to record what the plugin started and the exit code.
- Browsers installed on the machine: Google Chrome and Safari in `/Applications`. For the detection checks, a bundle named `Zz Test Browser.app`, holding only an `Info.plist` that declares `https`, was put in `~/Applications` and later deleted.
- The local shell was bash. No SSH session was used.

### Results

| Scenario (spec requirement) | Result |
|---|---|
| Plugin loads: `log.txt` has `browser-select plugin loaded v0.1.0` | pass |
| xterm exposes `_core.linkifier.currentLink` | pass |
| Plain URL, nothing selected: `https://github.com/Eugeny/tabby/blob/master/tabby-linkifier/src/decorator.ts` gets **Open in** for the whole URL (Link under the pointer) | pass |
| `https://en.wikipedia.org/wiki/Tabby_(cat)`: the link used is `https://en.wikipedia.org/wiki/Tabby_` (Same link as a click) | pass |
| OSC 8 link with text `docs-link` and address `https://example.com/docs`: the address is used (Link that a program embeds) | pass |
| OSC 8 address `https://example.com/a b`: **Copy link** gives `https://example.com/a%20b` (Link as received by the browser) | pass (earlier run) |
| OSC 8 address `ssh://host`: no **Open in** (Web links only) | pass |
| A file path that Tabby underlines: no **Open in** (Web links only) | not checked: Tabby underlined none of `/usr/bin/open`, `~/.bashrc`, `./README.md`, `/etc/hosts:3`, so there was no hovered path to test |
| Pointer on blank space, nothing selected: no **Open in** | pass |
| Selection `https://en.wikipedia.org/wiki/Tabby_(cat)`, pointer on blank space: **Open in** for the full URL (Selection fallback) | pass (earlier run) |
| Selection `wiki https://en.wiki`, pointer on blank space: no **Open in** (Selection is not a single URL) | pass (earlier run) |
| Menu contents and order: detected browsers by name, added browsers in their order, separator, **Copy link**; with the plugin as it was then, **Default browser** came first (Menu contents) | pass |
| Position: **Open in** is its own section right after **Copy** and **Paste** | pass |
| Tab header menu: nothing added | pass (earlier run) |
| Right-click with Right click set to "Context menu" (press), on a plain URL and on an OSC 8 link: the menu Tabby builds contains **Open in** | pass |
| Right-click with "Paste if no selection, else copy", held 450 ms: the menu Tabby builds contains **Open in** | pass |
| Right-click on blank space: the menu Tabby builds has no **Open in** | pass |
| **Copy link** for `https://example.com/?a=1&b=$(id)`: the clipboard has exactly that (Copy link) | pass |
| Entries still work after the pointer has left the link (xterm's current link was `null` when they were chosen) | pass |
| **Google Chrome** for `https://example.com/?a=1&b=$(id)`: started `/usr/bin/open` with `-a`, `/Applications/Google Chrome.app` and the URL as one argument, `shell: false`, exit code 0 (Open in a detected browser, Link containing shell characters) | pass |
| **Safari**, same link: started `/usr/bin/open` with `-a`, `/Applications/Safari.app` and the URL, exit code 0 | pass |
| **Default browser**: handler ran without an error (Open in default browser). It was listed next to the other browsers then; see the next section for when it is listed now | pass, but the script did not check which browser showed the page |
| Detection at start found Google Chrome and Safari, and nothing else (macOS detection) | pass |
| A browser put in `~/Applications` while Tabby runs is listed after **Detect again**, on the settings page and in the next menu (Browser installed while Tabby runs) | pass |
| A detected browser deleted after detection, then chosen: `/usr/bin/open` exited with 1, an error notification said `Could not start Zz Test Browser: /usr/bin/open exited with code 1`, and the terminal still ran commands (Browser failure) | pass |
| **Detect again** after the deletion: the browser is gone from the list | pass |
| Settings page lists the detected browsers with their paths, and the switches, **Detect again**, **Add browser** render | pass |
| Hide Safari on the settings page: the config has `hidden: [mac:/Applications/Safari.app]`, and the menu has no Safari (Browser hidden) | pass |
| After quitting and starting Tabby again, Safari is still off on the settings page and still not in the menu | pass |
| Detection turned off: the page hides the list, and the next menu has the added browser and **Copy link**, and at that time **Default browser** (Detection turned off) | pass (earlier run) |
| Detection turned on again: both browsers are listed again | pass (earlier run) |
| **Add browser**, with name, program and four arguments typed into the fields: saved to the config, and listed in the next menu without a restart (Browser added) | pass |
| Removing one argument with its **Remove** button | pass |
| Added browser `/usr/bin/open` with arguments `-a`, `Safari`, `%u`: started with `-a`, `Safari` and the URL, exit code 0 (Program with a placeholder) | pass |
| An added browser without a program: the page says "Not in the menu yet: enter a program.", and the menu does not list it (Entry without a program) | pass |
| **Move up** and **Move down**: the config and the menu follow the new order | pass |
| **Remove** on an added browser | pass |
| Added browser with program `/nonexistent/browser`: an error notification says `Could not start Missing Browser: spawn /nonexistent/browser ENOENT`, and the terminal still runs commands (Browser failure) | pass (earlier run) |
| Nothing from the plugin in `log.txt` besides the "loaded" line: no warnings about the link or about detection | pass |

Not checked on macOS: a browser in a subfolder of `/Applications` (unit tests only), a link in an SSH session, and two entries with the same name.

### Default browser only when no other browser is listed (change `hide-redundant-default-browser`)

Run the same day, the same way, with the plugin rebuilt after that change. The menu was read for a hovered OSC 8 link.

| State | Expected menu | Result |
|---|---|---|
| Google Chrome and Safari detected, none added | **Google Chrome**, **Safari**, separator, **Copy link** | pass |
| The same, with a real right-button press: the menu Tabby builds | **Open in** holds the same four entries | pass |
| Both detected browsers hidden, none added | **Default browser**, separator, **Copy link** | pass |
| **Default browser** chosen in that state | the handler runs without an error or notification | pass, but the script did not check which browser showed the page |
| Detection off, none added | **Default browser**, separator, **Copy link** | pass |
| Detection off, one added browser | the added browser, separator, **Copy link** | pass |
| Detection on, one added browser | **Google Chrome**, **Safari**, the added browser, separator, **Copy link** | pass |

Not checked in Tabby: a right-click before the first detection has finished, and a browser that is itself named "Default browser" (unit tests only).

### Buttons next to a text field keep their width

Run the same day in the same Tabby. On the settings page, with one added browser and one argument, the card was narrowed to 230 px by script.

| Check | Result |
|---|---|
| **Move up**, **Move down** and both **Remove** buttons are as wide as their text | pass |
| The same buttons without the fix, at that width: the text is cut off (**Remove** 39 px wide for 71 px of content) | reproduced |

### Notes

- The script's simulated hover was unreliable: xterm sometimes reported no hovered link for the same mouse position, mostly after switching tabs, and the script retried. Whether this also happens with a hand-held mouse was not checked. The README describes the related limit ("A link that has only just appeared").
- A terminal tab that Tabby restored at start, and that had not been shown yet, had no `_core.linkifier`. A tab that is not shown can't be right-clicked, so this did not reach the plugin.
- After the run, the test entries were removed again through the settings page. The run left an empty `browserSelect` section in Tabby's config, and the link to this checkout in Tabby's plugins folder.
