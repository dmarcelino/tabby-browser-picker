# Proposal

## Why

Tabby always opens a clicked link in the operating system's default browser, through Electron's `shell.openExternal`. It has no setting for which browser to use, and no published plugin adds one. People who keep work and personal browsers, or test in several browsers, have to copy the link and paste it into the right browser by hand.

The obvious shortcut, right-click → **Copy**, does not help either: Copy only copies the current selection. Right-click selects the word under the pointer only on macOS, so on Windows and Linux it copies nothing or older text, and a URL containing brackets or quotes is cut short even on macOS.

## What Changes

- New Tabby plugin `tabby-browser-picker`, built from an empty repo.
- When the pointer is over a link in a terminal and the user right-clicks, the terminal context menu gets an **Open in ›** submenu. It lists:
  - the system default browser,
  - the browsers installed on the machine, detected automatically,
  - each browser the user has added,
  - **Copy link**.
- The link is the one under the pointer at right-click time, the same link Tabby underlines on hover. Nothing has to be selected first. For links that programs embed in their output (OSC 8 hyperlinks), this is the link's real address, not its visible text.
- If no link is under the pointer but the selection is exactly one http(s) URL, the menu uses the selection instead.
- Only `http:` and `https:` links get the submenu. File paths, IP addresses and other schemes keep Tabby's normal behaviour.
- Automatic detection of installed browsers, using each operating system's own list of web browsers:
  - **Windows:** the browsers registered with Windows.
  - **macOS:** applications that declare they open web links.
  - **Linux:** desktop entries that handle web links.

  Detection runs in the background and never delays the menu.
- A settings page where users:
  - hide detected browsers,
  - turn detection off or run it again,
  - add their own browsers, each with a name, the program to run, and its arguments.
- The plugin does not change what a normal click on a link does.

## Capabilities

### New Capabilities
- `open-link-in-browser`: the terminal context menu entries that open the link under the pointer in a browser the user picks, how that link is found, how installed browsers are detected, and the user's own browser list.

### Modified Capabilities
None. The repo has no specs yet.

## Impact

- **New repo contents**: `package.json`, webpack and TypeScript config, `src/`, unit tests, `README.md`, `LICENSE`, CI. The repo currently holds only OpenSpec scaffolding.
- **Tabby APIs used**:
  - `TabContextMenuItemProvider` (tabby-core). It works in the current release (v1.0.238), and on master through the bridge that converts it to commands.
  - `ConfigProvider` and `SettingsTabProvider`.
  - `PlatformService.openExternal` and `setClipboard`.
  - The terminal's `frontend.xterm`.
- **Private API**: two things the plugin relies on are not part of Tabby's plugin API. Both are feature-detected and kept in one adapter file.
  - The link under the pointer is read from xterm's internal link detector (`_core.linkifier.currentLink`). It's the same in xterm 5.5 (Tabby v1.0.238) and xterm 6.0 (Tabby master). If it ever goes away, the menu falls back to the selection.
  - On Windows, the registry is read through `windows-native-registry`, a module Tabby ships and makes loadable by plugins. If it can't be loaded, no browsers are detected on Windows, and added browsers still work.
- **Local machine**: detection reads the registry (Windows), application bundles via the built-in `plutil` tool (macOS) and desktop entry files (Linux). The plugin starts the chosen browser. All of this happens on the machine where Tabby runs, even when the link appears in an SSH session.
- **No change to Tabby itself.**
