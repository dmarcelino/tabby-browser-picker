# Manual tests in a running Tabby

Unit tests (`npm test`) cover the logic with fakes. This file records what was checked in a real Tabby, and what was not.

## Summary

| Platform | Tabby | Result |
|---|---|---|
| macOS (Apple silicon) | v1.0.238 (xterm 5.5) | Tested on 2026-12-15, see below. All checked scenarios passed. After the plugin was renamed, loading, the settings page and the menu for a plain URL were checked again. |
| Windows | v1.0.238 | Checked by hand by the maintainer. The results per scenario are not recorded in this file. On 2026-12-16, 0.1.0 was installed from npm through Tabby and opened a link, see [below](#windows-tabby-v10238-2026-12-16-010-installed-from-npm). |
| Linux | v1.0.238 | **Not tested.** This includes Linux detection against real desktop entries, and Flatpak or Snap browsers. |
| any | master (xterm 6, command-based menus) | **Not tested.** How master lays out the plugin's entries (a separator above and below them, none between them) comes from reading Tabby's source, not from running it. |

## macOS, Tabby v1.0.238, 2026-12-15

### How it was run

- The released Tabby app with its normal data folder, and this checkout linked into `plugins/node_modules` under the package name it had then. Build: `npm run build`, plugin version 0.1.0. An earlier run the same day, with a separate empty data folder, gave the same results for the scenarios it covered.
- Tabby was driven by a script through its DevTools port, not by hand:
  - Hovering and right-clicking were real mouse events sent to the window (`Input.dispatchMouseEvent`).
  - The native context menu can't be operated that way. For the right-click checks, `PlatformService.popupContextMenu` was replaced to record the menu Tabby was about to show. Menu entries were then chosen by calling their `click` handler. **Nobody looked at or clicked the native menu.**
  - The settings page was operated through its rendered buttons, switches and fields.
  - `child_process.spawn` was wrapped to record what the plugin started and the exit code.
- Browsers installed on the machine: Google Chrome and Safari in `/Applications`. For the detection checks, a bundle named `Zz Test Browser.app`, holding only an `Info.plist` that declares `https`, was put in `~/Applications` and later deleted.
- The local shell was bash. No SSH session was used.

### Results

These rows were recorded with the plugin as it was then: the browsers and **Copy link** were entries of an **Open in** submenu. Where a row says a link "gets **Open in**", the plugin's entries are now in the context menu itself. The menu as it is now is recorded under [Browsers listed directly](#browsers-listed-directly-in-one-order-change-list-browsers-directly).

| Scenario (spec requirement) | Result |
|---|---|
| Plugin loads: `log.txt` has the plugin's `plugin loaded v0.1.0` line | pass |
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
| Menu contents and order, with the plugin as it was then: inside **Open in**, **Default browser** first, detected browsers by name, added browsers in their order, separator, **Copy link** (Menu contents). The order and the layout have changed since | pass |
| Position: **Open in**, then the plugin's only entry, is its own section right after **Copy** and **Paste** | pass |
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

Run the same day, the same way, with the plugin rebuilt after that change. The menu was read for a hovered OSC 8 link. The expected menus below are the entries of the **Open in** submenu the plugin had then. The entry is now **Open in default browser**, in the context menu itself.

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

### Browsers listed directly, in one order (change `list-browsers-directly`)

Run on 2026-12-15 with the plugin rebuilt after that change (`npm run build`, version 0.1.0), in the released Tabby v1.0.238 app on macOS.

How it differs from the runs above:

- Tabby ran as a separate instance with its own data folder, empty at the start, in a temporary folder (`--user-data-dir`), with this checkout linked into that folder's `plugins/node_modules`. Tabby's normal data folder was not used.
- The script recorded more and ran less. Nothing in this section started a browser or changed the clipboard:
  - `PlatformService.popupContextMenu` recorded the menu Tabby was about to show. **Nobody looked at the native menu.** The separators below are the items Tabby passed to it.
  - `child_process.spawn` recorded the plugin's calls and started nothing.
  - `PlatformService.openExternal` and `setClipboard` recorded their argument and did nothing.
- Hovering and right-clicking were mouse events sent to the window. The settings page was operated through its rendered buttons, switches and fields, and one screenshot of it was looked at.
- Detected on the machine: Google Chrome and Safari. The three added browsers had made-up programs (`firefox-dev`, `msedge-beta`, `brave-nightly`).

| Check | Result |
|---|---|
| The plugin loads from the separate data folder: `log.txt` has the plugin's `plugin loaded v0.1.0` line | pass |
| Right-click on blank space: the menu Tabby builds has none of the plugin's entries | pass |
| Hovered plain URL, two detected browsers, nothing stored: after **Paste** and a separator come **Open in Google Chrome**, **Open in Safari**, **Copy link**, then a separator. No separator between the three, and no **Open in** submenu (Menu contents, A group of its own) | pass |
| Hovered OSC 8 link: the same entries, for the link's address | pass |
| **Open in Safari** and **Open in Google Chrome** chosen: the plugin called `spawn` with `/usr/bin/open`, `-a`, the application and the address as one argument, `shell: false` (Open in a detected browser) | pass, the call was recorded and not run |
| **Copy link** chosen: `setClipboard` was called with the address (Copy link) | pass, recorded only |
| The settings page shows one **Browsers** list: each detected browser with its path, the arrow buttons and its switch. **Move up** is disabled on the first row and **Move down** on the last | pass |
| **Move up** on Safari: the page shows Safari, Google Chrome, and the config holds a `detected` entry for each, in that order (Detected browser moved to the top) | pass |
| **Add browser**: the new card is the last row and says "Not in the menu yet: enter a program." until a program is typed. In the config it comes after the two `detected` entries (Browser added on the settings page) | pass |
| **Move up** on the added browser: it is between Safari and Google Chrome on the page and in the config (Added browser moved between detected browsers) | pass |
| Five browsers, after adding two more: **Open in Safari**, **Open in Firefox Dev**, **Open in** with all five in the order of the page, **Copy link** (More than four browsers) | pass |
| Chosen there: the direct entry **Open in Firefox Dev**, and **Brave Nightly** and **Google Chrome** in the submenu. Each time the plugin called `spawn` with that browser's program and the address (Browser chosen in the submenu) | pass, the calls were recorded and not run |
| Google Chrome hidden on the page: the next menu has the four other browsers as direct entries and no submenu (Back to four browsers) | pass |
| After quitting and starting Tabby again: Google Chrome is still hidden, and the page and the menu have the same order | pass |
| Google Chrome shown again: the menu has the five-browser layout, with Google Chrome third as before (Hidden browser keeps its place) | pass |
| **Remove** on the three added browsers: the page and the config hold the two `detected` entries | pass |
| Detection turned off, none added: the page lists no browser, the config keeps the two `detected` entries, and the menu has **Open in default browser** and **Copy link** | pass |
| **Open in default browser** chosen: `openExternal` was called with the address (Open in default browser) | pass, recorded only: no browser was opened |
| Detection turned on again: the page and the menu list Safari, then Google Chrome (Detection turned off and on again) | pass |
| Nothing from the plugin in `log.txt` besides the "loaded" lines | pass |

Not checked in Tabby for this change:

- How the native menu draws the group. Tabby passed two separators in a row where a neighbouring plugin section was empty, as it does without this plugin, and nobody looked at how they are drawn.
- A real browser start, the real clipboard and the real default browser with this build. The code that does these was not changed.
- A browser detected later going to the end of the list, an entry for a browser that is not detected, and two browsers with the same name (unit tests only).
- Windows, Linux and Tabby master.

Seen during the run, not caused by this change and not checked further: with the menu replaced by a recorder, the release of the right button reached xterm, and Tabby's own link handler asked to open the link (`openExternal` was called once per simulated right-click on a link, and recorded). In normal use the native menu is open at that moment. Whether a right-click on a link also opens it in normal use was not checked by hand.

### Plugin renamed (change `rename-to-tabby-browser-picker`)

Checked on macOS with Tabby v1.0.238 on 2026-12-15, after the rename. Windows, Linux and Tabby master were not tested for this change.

How it was run: the released Tabby app with its normal data folder, this checkout linked in as `plugins/node_modules/tabby-browser-picker`, build from `npm run build`, plugin version 0.1.0. Tabby was driven by a script through its DevTools port. Hovering and right-clicking were real mouse events sent to the window. Electron's `Menu.buildFromTemplate` was replaced to record the menu Tabby was about to show. **Nobody looked at or clicked the native menu**, and no menu entry was chosen.

| Scenario | Result |
|---|---|
| Plugin loads under the new folder name: `log.txt` has `browser-picker plugin loaded v0.1.0` | pass |
| The settings list has **Browser Picker**, and the page it opens has that heading | pass |
| The settings page lists the detected browsers, Google Chrome and Safari | pass |
| Right-click on the plain URL `https://example.com/docs?a=1`, nothing selected: the menu is **Copy**, **Paste**, a separator, **Open in Google Chrome**, **Open in Safari**, **Copy link**, a separator, then Tabby's entries | pass |

What was not checked:

- Starting a browser, **Copy link**, added browsers, hiding and ordering. The rename changed names only, and unit tests cover these.
- Settings stored under the new config section. Nothing was changed on the settings page, and Tabby's config had no such section after the run.

### Links opened in a browser profile (change `add-project-website`)

Checked on macOS with Tabby v1.0.238 and Google Chrome 159 on 2026-12-15, plugin version 0.1.0 built with `npm run build`. Other systems and browsers were not tried.

How it was run: a separate Tabby with its own empty data folder and this checkout linked in, driven by a script through its DevTools port. The two added browsers were in its config file. Chrome ran with a data folder of its own, with a personal (`Default`) and a work (`Profile 1`) profile, so each entry had `--user-data-dir`, `--no-first-run` and `--no-default-browser-check` as well as the arguments below. The right-click on an OSC 8 link was a real mouse event. `Menu.buildFromTemplate` was replaced to record the menu, and the entry's `click` handler was called. **Nobody looked at or clicked the native menu.** The plugin really started Chrome.

Program: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. A pass means that a local web server got exactly one request for the link, and that the link is in the history of the chosen profile and not in the other one's.

| Chosen entry's argument | Chrome before | Result |
|---|---|---|
| `--profile-directory=Profile 1` | not running | pass |
| `--profile-directory=Profile 1` | running, with `Default` open | pass |
| `--profile-directory=Default` | running, with both profiles open | pass |

`open` can't be used for this: with `-P` or `--profile-directory=Profile 1` after `-a <application>`, `/usr/bin/open` stops with an "invalid option" or "unrecognized option" error.

### Notes

- The script's simulated hover was unreliable: xterm sometimes reported no hovered link for the same mouse position, mostly after switching tabs, and the script retried. Whether this also happens with a hand-held mouse was not checked. The README describes the related limit ("A link that has only just appeared").
- A terminal tab that Tabby restored at start, and that had not been shown yet, had no `_core.linkifier`. A tab that is not shown can't be right-clicked, so this did not reach the plugin.
- After the run, the test entries were removed again through the settings page. The run left the plugin's section, empty, in Tabby's config, and the link to this checkout in Tabby's plugins folder.

## Windows, Tabby v1.0.238, 2026-12-16: 0.1.0 installed from npm

Reported by the maintainer, who did this by hand in the released Tabby app. The plugin was installed from **Settings → Plugins**, not linked from a checkout.

| Scenario | Result |
|---|---|
| Searching for the plugin in **Settings → Plugins** lists it | pass |
| Installing it from there | pass |
| Right-click on a link in a terminal: the menu lists the browsers | pass |
| Choosing a browser opens the link | pass |

How long it took to be listed: 0.1.0 was published at 08:06 UTC. A few minutes later npm's search did not list it yet. Within an hour it did, and the maintainer had installed it.

What was not recorded: the Windows version, which browsers were listed and chosen, and the line in `log.txt`.
