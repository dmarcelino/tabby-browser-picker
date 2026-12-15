# Spec Delta

## MODIFIED Requirements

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
