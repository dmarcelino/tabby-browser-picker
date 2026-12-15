# Tasks

## 1. Stored list and browser order

- [x] 1.1 In `src/settings.ts`, read `browserPicker.browsers` as a list of two kinds of entry: an added browser, or a placement of a detected browser (an entry with a non-empty string `detected`), as in design Decision 4. `currentSettings()` returns the list as typed entries and stays the only place that handles invalid values. Keep a way for the settings page to read the list as stored, including added browsers without a program.

  Verify: unit tests in `src/settings.spec.ts` cover:
  - a list with added browsers only reads as before
  - a placement entry is read as a placement, and an added browser next to it is unchanged
  - an entry with an empty or non-string `detected` is an added browser
  - a missing or invalid `browsers` value gives an empty list
- [x] 1.2 Add the pure function of design Decision 5 that returns the rows in order from the stored list, the detected browsers and whether detection is on.

  Verify: unit tests cover:
  - nothing stored: detected browsers by name, then by ID
  - placements and added browsers in stored order
  - detected browsers without a placement come last, by name
  - a placement whose browser is not detected is skipped
  - an ID placed twice counts once, at its first place
  - detection off: added browsers only, in stored order
  - added browsers only in the stored list: they come before the detected browsers
- [x] 1.3 In `AGENTS.md`, add the order of the browsers to the rule that names what goes in the config.

  Verify: the rule lists detection on or off, hidden browser IDs, added browsers and the order.

## 2. Menu

- [x] 2.1 Change `buildOpenInItems()` in `src/menu.ts` to return the plugin's entries as in design Decisions 2 and 3: the layout by number of browsers, the labels, names unique among the browsers only, no separator items, and **Copy link** last. It takes the browsers from the function of task 1.2, leaving out hidden browsers and added browsers without a program. Update the function's comment.

  Verify: unit tests in `src/menu.spec.ts` cover:
  - no browser: **Open in default browser**, **Copy link**, and choosing the first calls `openDefault` with the captured URL
  - one browser, and four browsers: direct entries in order, **Copy link**, no submenu
  - five browsers: two direct entries, **Open in** with all five by name, **Copy link**
  - choosing a direct entry and choosing a submenu entry both call `launch` with that browser and the captured URL
  - five detected browsers with one hidden: four direct entries
  - two browsers with the same name: **Open in Firefox** and **Open in Firefox (2)**, and **Firefox** and **Firefox (2)** in the submenu
  - a browser named "Copy link" or "Default browser" keeps its name
  - no item of type `separator` is returned
- [x] 2.2 Change `OpenInContextMenu.getItems()` in `src/contextMenu.ts` to return those entries directly. Keep the weight, and keep returning no items when there is no link or something fails.

  Verify: unit tests in `src/contextMenu.spec.ts` cover a terminal tab with a link (the entries are top-level), no link, a tab header, a tab that is not a terminal, and a failure while building.
- [x] 2.3 Update `README.md` for the menu: the introduction, "Using it" (the entries, the layout with more than four browsers, that hiding a browser brings the direct list back), "Which link is used", "Limits" and "Detected browsers", wherever they name **Open in ›**, **Default browser** or the submenu.

  Verify: no text in the README describes **Copy link** or **Default browser** as entries of a submenu, and every menu described there matches the spec delta.

## 3. Settings page

- [x] 3.1 Change `src/components/browserPickerSettingsTab.component.ts` to show one list, **Browsers**, as in design Decision 6: detected browsers as rows with their switch, added browsers as cards, each with **Move up** and **Move down**. Moving or adding first places the detected browsers that are shown and have no placement. Update the page's introduction text, which names **Open in**.

  Verify: unit tests in `src/components/browserPickerSettingsTab.component.spec.ts` cover:
  - the rows are in the order of the function of task 1.2
  - moving a detected browser up writes placements for all shown detected browsers and swaps the two entries
  - moving an added browser between two detected browsers
  - adding a browser puts it last, after the detected browsers
  - a placement whose browser is not detected keeps its position in the stored list when other rows are moved
  - hiding, showing, editing a field and removing an added browser write no placements
  - the first row can't move up and the last row can't move down
- [x] 3.2 Update `README.md` for the settings: one list and how to reorder it, where a new browser and a browser detected later go, the order for a config that holds added browsers only, and the `detected` entries in "In the config file".

  Verify: the config example in the README is read by `currentSettings()` as two placements and one added browser, checked by a unit test that uses the same values.

## 4. Check

- [x] 4.1 Run `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package`.

  Verify: all four pass and the build shows no new warnings.
- [x] 4.2 In Tabby v1.0.238 on macOS, with the built plugin, check for a hovered link:
  - the group with up to four browsers, and its separators above and below
  - the group with more than four browsers, and the full list in **Open in ›**
  - no browser listed: **Open in default browser** and **Copy link**
  - choosing a direct entry, a submenu entry and **Copy link**
  - on the settings page: moving a detected and an added browser, adding a browser, and the menu following the new order after a restart

  Record the results in `doc/TESTING.md` and correct the rows there that describe the old menu. Say there which systems and Tabby versions were not checked, master included.

  Verify: `doc/TESTING.md` lists each check with a pass or fail, or says it could not be checked.

## Workflow follow-up

- Decide the open question in `design.md` (the group's place in the menu) before or after implementation. It changes one number and the README sentence that says where the group is.
- Archive the change after review.
