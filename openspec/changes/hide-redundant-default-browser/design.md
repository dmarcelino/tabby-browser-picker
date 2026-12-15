# Design

## Context

See `proposal.md` for the motivation. The current behaviour comes from `add-open-in-browser-menu`.

- `buildOpenInItems()` in `src/menu.ts` builds the submenu: **Default browser** first, then the launchers (detected browsers that are shown, then added browsers), a separator, **Copy link**.
- The launcher list is already computed in one place, before the items are built. Detected browsers are left out when detection is off or when their ID is hidden. Added browsers without a program never reach the menu, because `currentSettings()` drops them.
- The plugin does not know which installed browser is the system default.
- Labels are made unique with `uniqueLabels()`, with **Default browser** and **Copy link** reserved. Tabby master turns each label into a command ID.

## Goals / Non-Goals

**Goals:**
- One rule, decided where the menu is built, that needs no new information.
- The submenu never holds only **Copy link**.

**Non-Goals:**
- Finding out which browser is the default, to mark it or to remove only a true duplicate.
- A setting to show or hide **Default browser**.
- Changing what **Default browser** does when it is listed.
- Changing the selection fallback, or what a click does.

## Decisions

### 1. Show Default browser only when the launcher list is empty
In `buildOpenInItems()`, add the **Default browser** item only when there are no launchers. "Listed" therefore means exactly what the menu shows: a detected browser that is not hidden while detection is on, or an added browser with a program.

Alternatives considered:
- **Remove the entry when the default browser is in the list.** This is the exact fix for the duplicate, but the plugin would have to find the default browser on each OS (the Windows `UserChoice` registry key, Launch Services on macOS, `xdg-settings` on Linux) and match it to a detected entry. That is a lot of platform code for one menu line.
- **Remove the entry always.** With nothing detected and nothing added, the submenu would hold only **Copy link**, and a first-time user would see a browser menu without a browser.
- **A setting.** More to explain than the entry is worth.

### 2. The separator stays
The submenu is the browsers, a separator, **Copy link**. With **Default browser** as the only browser entry, the layout is the same as today's "nothing detected or added" case.

### 3. "Default browser" stays a reserved label
A detected or added browser that is itself named "Default browser" keeps getting ` (2)`, also when the real **Default browser** entry is not shown. Its label, and on Tabby master its command ID, then do not change when the list becomes empty or fills up.

### 4. No change to detection or timing
The menu still reads whatever detection has found so far. With no added browsers, a right-click before the first detection finishes shows **Default browser**, and a right-click after it shows the detected browsers instead. The spec delta states both cases.

## Risks / Trade-offs

- [The default browser is not detected, or is hidden, while other browsers are listed] → The menu no longer reaches it. A click on the link still does. For a selected URL the user copies the link. The README says so.
- [Tabby is set to open links only with a modifier key] → Same as above: the modifier click, or the default browser's own entry when it is detected.
- [The first entry of the submenu changes while Tabby runs: **Default browser** before detection finishes, a browser name after] → Detection normally finishes well before the first right-click. Accepted.
- [Users of the unpublished plugin expect the entry] → The plugin is not published, so nobody depends on it.

## Migration Plan

Nothing to migrate: no stored setting changes. To roll back, restore the unconditional item in `buildOpenInItems()` and the README text.
