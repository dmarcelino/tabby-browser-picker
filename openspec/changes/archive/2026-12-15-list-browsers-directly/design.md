# Design

## Context

See `proposal.md` for the motivation.

How the menu is built today:

- `OpenInContextMenu.getItems()` in `src/contextMenu.ts` returns one item, **Open in**, whose submenu comes from `buildOpenInItems()` in `src/menu.ts`. Its weight is `-9`, right after Tabby's **Copy** and **Paste** (`-10`).
- `buildOpenInItems()` lists the detected browsers that are shown, sorted by name, then the added browsers in stored order, a separator, and **Copy link**. With no browser it lists **Default browser**.
- The config holds `browserPicker.detection.enabled`, `browserPicker.detection.hidden` (IDs) and `browserPicker.browsers` (added browsers, each `name`, `program`, `args`). Added browsers have no ID of their own. `currentSettings()` in `src/settings.ts` is the only place that handles missing or invalid values.
- The settings page has two sections: the detected browsers, each with a switch, and **Your browsers**, each a card with arrow buttons.

How Tabby puts a provider's items in the terminal's right-click menu. File references for master are to the Tabby repo at `4f0654da`.

- **v1.0.238:** `buildContextMenu()` in tabby-terminal's `baseTerminalTab.component` appends each provider's items in weight order and puts a separator after each provider's items. A provider's items are therefore already a group of their own.
- **master:** `Command.fromMenuItem()` (`tabby-core/src/api/commands.ts`) turns each item into a command.
  - Separator items are dropped.
  - A top-level item gets the ID `legacy:<slug of its label>`. The IDs are shared by all providers, and only the first item with a given ID is kept (`tabby-core/src/services/commands.service.ts`).
  - A submenu item's ID starts with its parent's ID, so it can't clash with a top-level item.
  - All items of one provider get the same group, and `buildContextMenu()` puts a separator before each group.

## Goals / Non-Goals

**Goals:**
- The same entries, in the same order, in v1.0.238 and on master, without code that asks which version runs.
- One order, stored once, used by the menu and by the settings page.
- Config files written before this change stay valid, without a migration step.

**Non-Goals:**
- A setting for how many browsers are listed directly. The numbers are fixed: up to four directly, and two next to the submenu.
- Ordering by use, such as most recently used first. The entries must stay where they are, so the user can find them without reading.
- Moving the group to another place in the menu. See Open Questions.
- A modifier-click or a hotkey that opens the list. Both were considered before this change and set aside.
- Drag and drop on the settings page. The arrow buttons stay.

## Decisions

### 1. Return the entries flat, and let Tabby draw the separators
`getItems()` returns the entries themselves: the direct browser entries, **Open in** with its submenu when there are more than four browsers, and **Copy link**. It returns no separator items.

Tabby already separates one provider's items from the next in both versions, so the group needs no separator of its own. A separator inside the group, before **Copy link**, would show in v1.0.238 and be dropped on master. Leaving it out keeps the two the same.

Alternative considered: a second provider for **Copy link**, to get a separator before it in both versions. The entries belong together, and two providers could be pulled apart by another plugin's weight.

### 2. Fixed layout rule in `buildOpenInItems()`
With `n` browsers to list:

| `n` | Entries |
|---|---|
| 0 | **Open in default browser**, **Copy link** |
| 1 to 4 | **Open in _name_** for each, **Copy link** |
| 5 or more | **Open in _name_** for the first two, **Open in** (submenu with all `n`, by name), **Copy link** |

The group is never longer than five entries. The two numbers are constants in `src/menu.ts`.

The submenu holds every browser, not only the ones without a direct entry. A browser then has one fixed place in the submenu, whatever the order of the first two is.

**Copy link** is not in the submenu. It is a top-level entry in every layout, so it does not move when a fifth browser appears.

### 3. Labels
- A direct entry is labelled `Open in <name>`, and a submenu entry `<name>`, where `<name>` is the browser's unique name from `uniqueLabels()`. The failure notification keeps using that name.
- Names only have to be unique among the browsers. **Default browser** and **Copy link** are no longer reserved names:
  - **Copy link** is not in the submenu, and `Open in Copy link` does not clash with it.
  - **Open in default browser** is listed only when there is no browser, so it never appears next to a browser of that name.
- The submenu item keeps the label `Open in`. No browser has an empty name (`currentSettings()` falls back to the program's file name), so a direct entry can't have the same label.

On master, top-level labels now share their IDs with every other provider's items. `Open in <name>` is unlikely to be used by anyone else. `Copy link` could be: see Risks.

### 4. Store the order in `browserPicker.browsers`
The stored list gets a second kind of entry. An entry with a non-empty string `detected` places the detected browser with that ID. Every other entry is an added browser, as today.

```yaml
browserPicker:
  browsers:
    - detected: 'win:Microsoft Edge'
    - name: Firefox (work)
      program: 'C:\Program Files\Mozilla Firefox\firefox.exe'
      args: ['-P', 'work']
    - detected: 'win:Google Chrome'
```

The list is the order. `detection.hidden` stays as it is.

Alternatives considered:
- **A separate `order` list of IDs.** Added browsers have no ID. Their launcher ID is their index, which changes when an entry is removed or moved. They would need a stored ID that the user must also write when editing the config by hand.
- **A weight per browser.** Harder to edit by hand than a list, and two browsers can have the same weight.
- **Hiding as a field of the placement entry**, replacing `detection.hidden`. It would change a stored setting for no gain, and a hidden browser would have to be placed first.

### 5. One function gives the order
A pure function takes the stored list, the detected browsers and whether detection is on, and returns the rows in order:

1. The stored list, in order. An added browser is a row. A placement is a row when a browser with that ID is detected. Otherwise it is skipped. If an ID is placed twice, the first placement counts.
2. Then the detected browsers that have no placement, by name and then by ID, as they are sorted today.

With detection off there are no detected rows.

The menu takes these rows and leaves out hidden browsers and added browsers without a program. The settings page shows them all. Both use the same function, so the page always shows the order the menu uses.

A placement whose browser is not detected stays in the config. This keeps a browser's place when it is uninstalled and installed again, when detection is off, and when the same config file is used on another machine, where the IDs are different.

Unplaced detected browsers come last, in every case. A single rule is easier to explain than "first until you place one, last afterwards". Its cost is the one-time change of order named in the proposal.

`currentSettings()` stays the only place that handles invalid stored values. It returns the stored list as typed entries, with added browsers cleaned up as today.

### 6. The settings page writes placements when the list changes
The page shows one list, **Browsers**, under the detection switch and **Detect again**:
- A detected browser is a row with its name, where it was found, the show or hide switch, and the arrow buttons.
- An added browser is the card it is today, with its arrow buttons and **Remove**.
- **Add browser** stays below the list.

Before the page moves a row or adds a browser, it places every detected browser that is shown and has no placement, by appending the placements in the order shown. This does not change the order, because those browsers were already shown last in that order. After that:
- **Move up** and **Move down** swap the row with the row shown next to it. In the stored list, the two entries swap positions. Entries that are not shown stay where they are.
- **Add browser** appends the new entry, so it appears last, next to the button.

Hiding, showing, editing a field and removing an added browser don't place anything.

When detection is off or still running, there are fewer detected rows, and the same rules apply to the rows that are shown. A browser added then is last among the rows shown, and the detected browsers that appear afterwards have no placement, so they come after it. The page does not place browsers it does not show: with detection off since Tabby started, or not finished yet, there is no result to place.

### 7. The weight stays `-9`
The group stays right after **Copy** and **Paste**. It only appears for a link, **Copy** and **Paste** don't move, and it is the shortest way from the pointer to a browser.

## Risks / Trade-offs

- [The group changes shape when a fifth browser is detected: four direct entries become two and a submenu] → Hiding a browser brings the direct list back. The README says so.
- [On a link, Tabby's entries below **Paste** sit up to five rows lower than without a link] → The group has at most five entries. Accepted.
- [On master, another plugin's top-level item labelled **Copy link** would share its ID with ours, and only the first is kept] → Accepted for now. If it happens, the fix is a more specific label. Not checked against other plugins.
- [For a config that already holds added browsers, the order changes once] → The plugin is not published. The README describes the new order.
- [A browser added while detection is off or has not finished is listed before the detected browsers that appear afterwards, although they were installed all along] → It follows from the rule for unplaced browsers. The spec has a scenario for each case and the README says so. The user can move the browser.
- [A config edited by hand can place an ID that is never detected, or place one twice] → Both are ignored and left in the file.
- [An older build of the plugin reading a config with placements] → It treats a placement as an added browser without a program: not in the menu, and shown on its settings page as an empty card.
- [The layout on master is derived from reading its source, not from running it] → The tasks say which Tabby versions and systems were checked in a running Tabby, and `doc/TESTING.md` records it.

## Migration Plan

Nothing to migrate. A config without placements is valid and gives the order of Decision 5.

To roll back, restore the single **Open in** item, the old order and the two sections of the settings page. Placements left in a config are then entries without a program, and can be deleted on the settings page.

## Open Questions

- Whether the group should sit lower in the menu. It is one number, the provider's weight, and no requirement depends on it. A weight between `10` and `99` puts the group directly above **Close**. A weight above `99` puts it last, after **Split**.
