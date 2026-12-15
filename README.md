# tabby-browser-select

A plugin for [Tabby](https://github.com/Eugeny/tabby), the terminal. Right-click a link in a terminal and **Open in ›** lets you choose which browser opens it, instead of always the system default.

- Installed browsers are detected automatically.
- You can add your own browsers, for example one with a specific profile.
- **Copy link** copies the whole link, without selecting it first.
- A normal click on a link works exactly as before.

It works with Tabby on Windows, macOS and Linux.

## Using it

1. Point at a link in a terminal. Tabby underlines it.
2. Right-click. The context menu has an **Open in** entry, right after **Copy** and **Paste**.
3. Choose where the link goes:

| Entry | What it does |
|---|---|
| A detected browser | Starts that browser with the link. Detected browsers are listed by name. |
| One of your browsers | Starts the program you configured, with your arguments. They are listed in the order you set. |
| **Default browser** | Opens the link in the system default browser, the same way a click does. It is listed only when no other browser is. |
| **Copy link** | Puts the link on the clipboard, in the same form a browser would get. |

**Default browser** is left out as soon as the menu lists a browser, because it would repeat one of the other entries, or a plain click on the link. It appears when nothing was detected (or every detected browser is hidden, or detection is off) and you added no browser of your own.

If two entries have the same name, the second one is shown as **Firefox (2)**, the third as **Firefox (3)**, and so on.

### On Windows: set right-click to "Context menu"

Tabby's default on Windows is "Paste if no selection, else copy", where a short right-click pastes or copies and only a long press (over a quarter of a second) opens the menu. To get the menu on a normal right-click, go to **Settings → Terminal → Right click** and choose **Context menu**.

## Which link is used

- **The link under the pointer.** This is the link Tabby underlines when you point at it, and the one a click would open. Nothing has to be selected.
- **Links that a program embeds in its output** (OSC 8 hyperlinks, as printed by `ls --hyperlink`, for example): the menu uses the link's real address, not the text you see.
- **Otherwise, the selection.** If the pointer is not over a link, but the selected text is exactly one `http://` or `https://` link (spaces around it are ignored), the menu uses the selection. A selection such as `see https://example.com/a` gets no menu.

The browser and the clipboard get the link in its normalized form. A space in the address of an embedded link, for example, arrives as `%20`.

## Limits

- **Only `http://` and `https://` links.** File paths, IP addresses and links with another scheme (`ssh://`, `file://`, …) get no **Open in** entry. Tabby handles them as before. Text without a scheme, such as `www.example.com`, is not a link for this plugin.
- **Where a link ends is decided by Tabby.** Tabby's link pattern stops at brackets and at some other characters such as `$`. For `https://en.wikipedia.org/wiki/Tabby_(cat)`, Tabby underlines `https://en.wikipedia.org/wiki/Tabby_`, and that is what a click and **Open in** both use. To open the full link, select it all and right-click somewhere that is not a link.
- **Programs that track the mouse** (vim, or tmux with mouse mode on) receive the right-click themselves, so Tabby shows no menu while they run.
- **A link that has only just appeared** may not be known to the terminal yet when you right-click it. If **Open in** is missing, right-click again.
- **Browsers run on the computer where Tabby runs.** That is also true for links in an SSH session: the browsers of the remote machine are neither detected nor started.
- **If a Tabby update changes how the terminal exposes its links,** the plugin can no longer read the link under the pointer. It then uses the selection only, writes one line to Tabby's log, and shows no error. Select the link and right-click to keep using **Open in**.
- **The default browser has no entry of its own when other browsers are listed.** If your default browser was detected, choose it by name. If it was not, or you hid it, click the link as usual. For a selected link that can't be clicked, use **Copy link** and paste it into the browser, or add the browser under **Your browsers**.
- **The plugin starts the browser and does not watch it afterwards.** If a browser's program starts but then fails by itself, no notification appears. The exception is a browser detected on macOS: those are started through `open`, and if `open` reports a failure, for example because the application was removed, you get the notification.

## Detected browsers

When Tabby starts, the plugin looks for installed browsers in the background. The menu never waits for this: until detection has finished, it lists your own browsers and **Copy link**, or **Default browser** and **Copy link** if you added none. The result is kept in memory only and is found again at every start.

| System | Where it looks | What it lists |
|---|---|---|
| **Windows** | The registry keys Windows uses for its list of browsers, in this order: `HKCU\SOFTWARE\Clients\StartMenuInternet`, `HKLM\SOFTWARE\Clients\StartMenuInternet`, `HKLM\SOFTWARE\WOW6432Node\Clients\StartMenuInternet` | Each registered browser, under the name it registered, started with its registered program. A browser registered both for you and for the computer is listed once, with your registration. |
| **macOS** | Applications in `/Applications`, in the folders directly inside it, and in `~/Applications` | Each application that declares it opens `http` or `https` links, under the name Finder shows. It is started with `/usr/bin/open -a <application> <link>`. |
| **Linux** | Desktop entries (`.desktop` files) in `$XDG_DATA_HOME/applications` (default `~/.local/share/applications`) and in `applications` under each folder in `$XDG_DATA_DIRS` (default `/usr/local/share` and `/usr/share`), including subfolders | Each entry of type `Application` whose `MimeType` includes `x-scheme-handler/http` or `x-scheme-handler/https`, under its `Name`. It is started with its `Exec` command. An entry in your own folder replaces a system entry with the same file name. |

Left out:

- **Windows:** browsers that did not register themselves (portable browsers, for example), and registered browsers whose program file no longer exists.
- **macOS:** applications anywhere else, including deeper subfolders.
- **Linux:** entries with `Hidden=true` or `NoDisplay=true`, browsers that run in a terminal (`Terminal=true`, such as Lynx), entries whose `TryExec` program is not found, and desktop entries outside the folders above. Flatpak and Snap browsers are found when their export folders are in `XDG_DATA_DIRS`, which their installers normally arrange.

Any of these can be added by hand under **Your browsers**.

Detection can also list something that is not really a browser, such as a browser-picker app. Hide it.

### Settings for detection

Open **Settings → Browser Select**.

- **Detect installed browsers** turns detection on or off. When it is off, the plugin does not look for browsers, and the menu lists only your own browsers and **Copy link**, or **Default browser** and **Copy link** if you added none.
- **Detect again** looks for browsers again, for example after installing one. It is not needed after a restart.
- Each detected browser is listed with its name, where it was found, and a switch. Turn the switch off to hide the browser from the menu. It stays hidden after detecting again, after a restart, and if the browser is reinstalled.

If something can't be read during detection, the browsers it would have provided are left out and Tabby's log gets one line about it. No error is shown. On Windows, the registry is read through a module that Tabby ships (`windows-native-registry`); if it can't be loaded, no browsers are detected there. In both cases your own browsers keep working.

## Your browsers

Under **Settings → Browser Select → Your browsers**, **Add browser** adds an entry. Changes apply to the next right-click; there is no need to restart Tabby.

| Field | Meaning |
|---|---|
| **Name** | The label in the menu. If you leave it empty, the program's file name is used. |
| **Program** | The program to start: a full path, or a name that is found on `PATH`. An entry without a program is not listed in the menu. |
| **Arguments** | The program's arguments, one per field, in order. Do not add quotes around an argument: each field is passed as one argument, also when it contains spaces. |

The arrow buttons change the order, and **Remove** deletes the entry.

**Where the link goes:** each `%u` in an argument is replaced by the link. If no argument contains `%u`, the link is added as the last argument.

**On Windows, the program must be an `.exe`.** The plugin starts programs directly, without a shell, and Windows does not start `.bat` or `.cmd` files that way. Point at the browser's own `.exe`.

### Examples

| System | Program | Arguments |
|---|---|---|
| Windows | `C:\Program Files\Mozilla Firefox\firefox.exe` | none |
| macOS | `open` | `-a`, `Firefox`, `%u` |
| Linux | `firefox` | none |

For a specific profile, add the browser's own profile arguments, each in its own field: for example `-P` and `work` for Firefox, or `--profile-directory=Profile 1` for Chrome.

### In the config file

The settings page writes to the `browserSelect` section of Tabby's config file. You can edit it by hand:

```yaml
browserSelect:
  detection:
    enabled: true
    hidden:
      - 'win:Microsoft Edge'
  browsers:
    - name: Firefox (work)
      program: 'C:\Program Files\Mozilla Firefox\firefox.exe'
      args: ['-P', 'work']
```

`hidden` holds the IDs of the detected browsers you hid: `win:` and the registry key name, `mac:` and the application's path, or `linux:` and the desktop file ID.

## If a browser does not start

When a browser's program can't be started, a notification says **Could not start _name_:** followed by the system's reason, and the terminal keeps working. For a browser detected on macOS that is no longer there, the reason is `/usr/bin/open exited with code 1`. Check the program path in **Your browsers**. For a detected browser that was uninstalled, **Detect again** removes it.

## Security

Links in a terminal can come from anywhere, including a remote machine, so the plugin treats them as untrusted:

- Only `http:` and `https:` links are accepted.
- The browser is started directly, never through a shell. Characters such as `&`, `$` or `(` in a link are not interpreted by anything.
- The link is always passed as exactly one argument.
- A link never decides which program runs. Only what was detected on your computer or what you configured is started.

## Installing from source

The plugin is not published to npm yet. To load it from a checkout:

1. Build it:

   ```sh
   npm ci --ignore-scripts
   npm run build
   ```

2. Link the checkout into Tabby's user plugins folder under the name `tabby-browser-select`. Remove any installed copy of the plugin first.

   | System | Plugins folder | Command, run in the checkout |
   |---|---|---|
   | macOS | `~/Library/Application Support/tabby/plugins/node_modules/` | `ln -s "$PWD" "$HOME/Library/Application Support/tabby/plugins/node_modules/tabby-browser-select"` |
   | Linux | `~/.config/tabby/plugins/node_modules/` | `ln -s "$PWD" "$HOME/.config/tabby/plugins/node_modules/tabby-browser-select"` |
   | Windows (PowerShell) | `%APPDATA%\tabby\plugins\node_modules\` | `New-Item -ItemType Junction -Path "$env:APPDATA\tabby\plugins\node_modules\tabby-browser-select" -Target $PWD` |

   Create the `plugins/node_modules` folder if it does not exist.

3. Restart Tabby, and again after each build.

To check that it loaded, look for `browser-select plugin loaded v<version>` in `log.txt` in Tabby's data folder (the parent of the `plugins` folder above).

To try it, print a link and right-click it:

```sh
echo https://example.com/
printf '\e]8;;https://example.com/docs\e\\docs\e]8;;\e\\\n'   # a link embedded in the word "docs"
```

## Development

```sh
npm run typecheck      # TypeScript
npm test               # unit tests (vitest)
npm run build          # dist/index.js
npm run check:package  # what npm would publish
npm run watch          # rebuild on change, with a source map
```

Manual test results in a running Tabby are in [doc/TESTING.md](doc/TESTING.md). Rules for contributors, human or AI, are in [AGENTS.md](AGENTS.md).

## Licence

[MIT](LICENSE)
