# open-link-in-browser Specification

## Purpose

Lets users open a link shown in a Tabby terminal in a browser of their choice, from the terminal's right-click menu, instead of always in the system default browser.

## Requirements

### Requirement: Link under the pointer
When the terminal context menu is built, the plugin SHALL use the link under the mouse pointer, as Tabby's link detection reports it. This is the link Tabby underlines on hover. The user SHALL NOT have to select the link first.

#### Scenario: Plain URL on Windows without a selection
- **GIVEN** Tabby runs on Windows, the right-click setting is "Context menu", and nothing is selected
- **WHEN** the user right-clicks `https://github.com/Eugeny/tabby/blob/master/tabby-linkifier/src/decorator.ts` in the terminal output
- **THEN** the context menu contains **Open in ›** for that whole URL

#### Scenario: Same link as a click
- **WHEN** the user right-clicks `https://en.wikipedia.org/wiki/Tabby_(cat)`, which Tabby's URL pattern ends at the bracket
- **THEN** **Open in ›** uses `https://en.wikipedia.org/wiki/Tabby_`, the same link a click would open

#### Scenario: Link that a program embeds in its output
- **GIVEN** a program prints an OSC 8 hyperlink with the visible text `docs` and the address `https://example.com/docs`
- **WHEN** the user right-clicks `docs`
- **THEN** **Open in ›** uses `https://example.com/docs`

#### Scenario: Link in a remote session
- **GIVEN** the terminal shows an SSH session to another machine
- **WHEN** the user right-clicks a link in that session's output
- **THEN** the browser opens on the machine where Tabby runs

### Requirement: Selection fallback
When no link is under the pointer, the plugin SHALL use the current terminal selection, but only if that selection, trimmed of surrounding whitespace, is exactly one http(s) URL.

#### Scenario: Selected URL, pointer elsewhere
- **GIVEN** the selection is `https://example.com/a`
- **WHEN** the user right-clicks blank space in the terminal
- **THEN** the context menu contains **Open in ›** for `https://example.com/a`

#### Scenario: Selection is not a single URL
- **GIVEN** the selection is `see https://example.com/a`
- **WHEN** the user right-clicks blank space in the terminal
- **THEN** the context menu contains no **Open in ›**

### Requirement: Web links only
The plugin SHALL offer **Open in ›** only for links whose scheme is `http` or `https`. It SHALL NOT change how Tabby handles any other link.

#### Scenario: File path
- **WHEN** the user right-clicks a file path that Tabby underlines, such as `/var/log/syslog`
- **THEN** the context menu contains no **Open in ›**

#### Scenario: Other scheme
- **WHEN** the user right-clicks an OSC 8 hyperlink whose address is `ssh://host`
- **THEN** the context menu contains no **Open in ›**

### Requirement: Menu contents
**Open in ›** SHALL list, in this order: the detected browsers that are not hidden, sorted by name; the browsers the user added, in the order the user set; then **Copy link**. When neither list has an entry, it SHALL list **Default browser** before **Copy link**. When at least one browser is listed, it SHALL NOT list **Default browser**.

#### Scenario: Detected and added browsers
- **GIVEN** Firefox and Chrome are detected, and the user added "Firefox Dev" and then "Brave Nightly"
- **WHEN** the user right-clicks a link
- **THEN** **Open in ›** lists **Chrome**, **Firefox**, **Firefox Dev**, **Brave Nightly**, **Copy link**

#### Scenario: No browsers detected or added
- **GIVEN** detection found no browsers and the user added none
- **WHEN** the user right-clicks a link
- **THEN** **Open in ›** lists **Default browser** and **Copy link**

#### Scenario: Two entries with the same name
- **GIVEN** a detected browser and an added browser are both named "Firefox"
- **WHEN** the user right-clicks a link
- **THEN** **Open in ›** lists them as **Firefox** and **Firefox (2)**

#### Scenario: Only an added browser
- **GIVEN** detection found no browsers and the user added "Firefox Dev"
- **WHEN** the user right-clicks a link
- **THEN** **Open in ›** lists **Firefox Dev** and **Copy link**

#### Scenario: Every detected browser is hidden
- **GIVEN** Edge is the only detected browser, the user hid it, and the user added no browsers
- **WHEN** the user right-clicks a link
- **THEN** **Open in ›** lists **Default browser** and **Copy link**

#### Scenario: Added browser without a program
- **GIVEN** no browsers are detected, and the only added browser has an empty program
- **WHEN** the user right-clicks a link
- **THEN** **Open in ›** lists **Default browser** and **Copy link**

### Requirement: Open in default browser
When **Default browser** is listed, choosing it SHALL open the link the same way a normal click on a link does in Tabby.

#### Scenario: Default browser chosen
- **GIVEN** no browser is detected or added, so **Open in ›** lists **Default browser**
- **WHEN** the user chooses **Open in › Default browser**
- **THEN** the link opens in the operating system's default browser

### Requirement: Open in an added browser
Choosing a browser the user added SHALL start its program with its arguments, with each `%u` in the arguments replaced by the link, or the link added as the last argument if no argument contains `%u`. The plugin SHALL NOT run the program through a shell, and SHALL pass the link as one argument.

#### Scenario: Program with a placeholder
- **GIVEN** an added browser with program `open` and arguments `-a`, `Firefox`, `%u`
- **WHEN** the user chooses it for `https://example.com/a`
- **THEN** the plugin starts `open` with the arguments `-a`, `Firefox`, `https://example.com/a`

#### Scenario: Program without a placeholder
- **GIVEN** an added browser with program `C:\Program Files\Mozilla Firefox\firefox.exe` and no arguments
- **WHEN** the user chooses it for `https://example.com/a`
- **THEN** the plugin starts that program with the single argument `https://example.com/a`

#### Scenario: Link containing shell characters
- **WHEN** the user opens an OSC 8 hyperlink whose address is `https://example.com/?a=1&b=$(id)` in a detected or added browser
- **THEN** the browser receives the whole URL as one argument, and no shell interprets `&`, `$` or `(`

### Requirement: Open in a detected browser
Choosing a detected browser SHALL start it the way its operating system registered it, with the link as one argument and without a shell: on Windows its registered program with the link as the only argument, on macOS `open -a` with the application and the link, on Linux the command of its desktop entry with the link in place of the entry's URL or file placeholder.

#### Scenario: Windows
- **GIVEN** Firefox is detected on Windows with the registered program `C:\Program Files\Mozilla Firefox\firefox.exe`
- **WHEN** the user chooses **Open in › Firefox** for `https://example.com/a`
- **THEN** the plugin starts `C:\Program Files\Mozilla Firefox\firefox.exe` with the single argument `https://example.com/a`

#### Scenario: macOS
- **GIVEN** Firefox is detected at `/Applications/Firefox.app`
- **WHEN** the user chooses **Open in › Firefox** for `https://example.com/a`
- **THEN** the plugin starts `/usr/bin/open` with the arguments `-a`, `/Applications/Firefox.app`, `https://example.com/a`

#### Scenario: Linux
- **GIVEN** Firefox is detected from a desktop entry whose command is `/usr/lib/firefox/firefox %u`
- **WHEN** the user chooses **Open in › Firefox** for `https://example.com/a`
- **THEN** the plugin starts `/usr/lib/firefox/firefox` with the single argument `https://example.com/a`

#### Scenario: Linux entry with other placeholders
- **GIVEN** a desktop entry whose command is `chromium --class=Chromium %U %i`
- **WHEN** the user opens `https://example.com/a` in it
- **THEN** the plugin starts `chromium` with the arguments `--class=Chromium`, `https://example.com/a`, dropping the `%i` placeholder

### Requirement: Link as received by the browser
The plugin SHALL pass the link in its normalized URL form, with characters that are not allowed in a URL percent-encoded. It SHALL NOT pass a link that does not parse as an http(s) URL.

#### Scenario: Space in an OSC 8 address
- **WHEN** the user opens an OSC 8 hyperlink whose address is `https://example.com/a b`
- **THEN** the browser receives `https://example.com/a%20b`

### Requirement: Browser failure
When a detected or added browser cannot be started, the plugin SHALL show a notification that names the browser, and the terminal SHALL keep working.

#### Scenario: Program missing
- **GIVEN** an added browser whose program does not exist, or a detected browser that was uninstalled after detection
- **WHEN** the user chooses it
- **THEN** a notification says that browser could not be started, and the terminal stays usable

### Requirement: Copy link
Choosing **Copy link** SHALL put the link on the clipboard, in the same form a browser would receive.

#### Scenario: Copy chosen
- **WHEN** the user chooses **Open in › Copy link** for `https://example.com/a`
- **THEN** the clipboard contains `https://example.com/a`

### Requirement: Added browser settings
The plugin SHALL provide a settings page where the user adds, edits, removes and reorders browsers, each with a name, a program and a list of arguments. Changes SHALL apply to the next context menu without restarting Tabby.

#### Scenario: Browser added
- **WHEN** the user adds a browser named "Edge Beta" on the settings page
- **THEN** the next right-click on a link lists **Edge Beta** in **Open in ›**

#### Scenario: Entry without a program
- **WHEN** an added browser has an empty program
- **THEN** **Open in ›** does not list it

### Requirement: Browser detection
The plugin SHALL detect the browsers installed on the machine running Tabby, in the background after it loads. Detection SHALL NOT delay Tabby's start or the context menu: until it finishes, **Open in ›** lists the browsers already known.

#### Scenario: Right-click before detection finishes
- **GIVEN** detection has not finished, and the user added a browser
- **WHEN** the user right-clicks a link
- **THEN** the menu opens without waiting and lists the added browsers and **Copy link**

#### Scenario: Right-click before detection finishes, nothing added
- **GIVEN** detection has not finished, and the user added no browsers
- **WHEN** the user right-clicks a link
- **THEN** the menu opens without waiting and lists **Default browser** and **Copy link**

#### Scenario: Remote session
- **GIVEN** Tabby runs on Windows and the terminal shows an SSH session to a Mac
- **WHEN** detection runs
- **THEN** it lists the browsers installed on the Windows machine

### Requirement: Windows detection
On Windows, the detected browsers SHALL be those registered as browsers for the current user or for the machine (the `Clients\StartMenuInternet` registry keys), named by their registered name.

#### Scenario: Registered browsers
- **GIVEN** Firefox and Edge are installed and registered as browsers
- **WHEN** detection runs
- **THEN** the detected browsers include Firefox and Edge, under the names they registered

#### Scenario: Registered for both user and machine
- **GIVEN** a browser is registered both for the current user and for the machine
- **WHEN** detection runs
- **THEN** it is listed once, using the current user's registration

### Requirement: macOS detection
On macOS, the detected browsers SHALL be the applications in `/Applications`, its direct subfolders and `~/Applications` that declare they open `http` or `https` URLs, named as Finder shows the application bundle (its folder name without `.app`).

#### Scenario: Browsers in Applications
- **GIVEN** Safari, Firefox and Google Chrome are in `/Applications`
- **WHEN** detection runs
- **THEN** the detected browsers include Safari, Firefox and Google Chrome

#### Scenario: Application that does not open web links
- **GIVEN** an application in `/Applications` that does not declare `http` or `https` URLs
- **WHEN** detection runs
- **THEN** it is not listed

### Requirement: Linux detection
On Linux, the detected browsers SHALL be the desktop entries in the XDG application directories whose MIME types include `x-scheme-handler/http` or `x-scheme-handler/https`, named by the entry's name. Entries marked hidden or not for display, entries that run in a terminal, and entries whose `TryExec` program does not exist, SHALL be left out.

#### Scenario: User entry overrides system entry
- **GIVEN** `firefox.desktop` exists both in `~/.local/share/applications` and in `/usr/share/applications`
- **WHEN** detection runs
- **THEN** Firefox is listed once, from the entry in `~/.local/share/applications`

#### Scenario: Hidden entry
- **GIVEN** a desktop entry that handles `x-scheme-handler/https` and has `NoDisplay=true`
- **WHEN** detection runs
- **THEN** it is not listed

#### Scenario: Browser that runs in a terminal
- **GIVEN** a desktop entry for a text-mode browser that handles `x-scheme-handler/http` and has `Terminal=true`
- **WHEN** detection runs
- **THEN** it is not listed

### Requirement: Detection failure
If detection fails, or one of its sources cannot be read, the plugin SHALL leave out the browsers it could not detect, write one line to Tabby's log, and SHALL NOT show an error. Added browsers SHALL keep working.

#### Scenario: Registry module unavailable
- **GIVEN** Tabby on Windows without the module the plugin uses to read the registry, and the user added "Firefox Dev"
- **WHEN** detection runs
- **THEN** no browsers are detected, the log has one line about it, and **Open in ›** lists **Firefox Dev** and **Copy link**

#### Scenario: Registry module unavailable, nothing added
- **GIVEN** Tabby on Windows without the module the plugin uses to read the registry, and the user added no browsers
- **WHEN** the user right-clicks a link
- **THEN** **Open in ›** lists **Default browser** and **Copy link**

### Requirement: Detected browser settings
The settings page SHALL list the detected browsers, let the user hide or show each one, turn detection off, and run detection again. A hidden browser SHALL stay hidden after detection runs again and after Tabby restarts.

#### Scenario: Browser hidden
- **GIVEN** Edge is detected
- **WHEN** the user hides Edge on the settings page
- **THEN** **Open in ›** no longer lists Edge, also after Tabby restarts

#### Scenario: Detection turned off
- **GIVEN** the user added "Firefox Dev"
- **WHEN** the user turns detection off
- **THEN** **Open in ›** lists only **Firefox Dev** and **Copy link**, and the plugin stops detecting browsers

#### Scenario: Detection turned off, nothing added
- **GIVEN** the user added no browsers
- **WHEN** the user turns detection off
- **THEN** **Open in ›** lists only **Default browser** and **Copy link**, and the plugin stops detecting browsers

#### Scenario: Browser installed while Tabby runs
- **GIVEN** a browser is installed after Tabby started
- **WHEN** the user chooses to detect again on the settings page
- **THEN** the next right-click on a link lists the new browser

### Requirement: Normal clicks unchanged
The plugin SHALL NOT change what happens when the user clicks a link, with or without Tabby's configured modifier key.

#### Scenario: Plain click
- **WHEN** the user clicks a link the way Tabby is configured to open links
- **THEN** Tabby opens it in the default browser, as it does without the plugin

### Requirement: Graceful degradation
If the plugin cannot read the link under the pointer in the running Tabby version, it SHALL fall back to the selection, write one line to Tabby's log, and SHALL NOT show an error or break the context menu.

#### Scenario: Link detection unavailable
- **GIVEN** a Tabby version whose terminal does not expose the link under the pointer
- **WHEN** the user right-clicks a selected URL
- **THEN** **Open in ›** is offered for the selection, and the rest of the context menu works as usual

### Requirement: Supported platforms
The plugin SHALL work on every operating system Tabby runs on: Windows, macOS and Linux.

#### Scenario: Each platform
- **WHEN** the plugin runs on Windows, macOS or Linux
- **THEN** **Open in ›** appears for a right-clicked link and opens the chosen browser
