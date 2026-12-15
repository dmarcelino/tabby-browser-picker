# Proposal

## Why

**Open in › Default browser** usually duplicates another entry. When the default browser is installed and detected, it is also in the list under its own name, so the two entries do the same thing. On a Windows machine with Chrome and Edge, where Edge is the default, **Default browser** and **Microsoft Edge** open the link in the same place. A plain click on the link opens the default browser as well.

The entry is only needed when the list would otherwise have no browser at all. Then it keeps the submenu from holding nothing but **Copy link**.

## What Changes

- **Open in ›** lists **Default browser** only when no other browser is listed, that is, when there is no detected browser that is shown and no added browser.
- When at least one browser is listed, the submenu holds those browsers and **Copy link**, without **Default browser**.
- Choosing **Default browser**, when it is listed, does what it does today.
- A normal click on a link is unchanged.
- The README describes the new rule, and says how to reach the default browser when it is not in the list: click the link, or for a selected URL, use **Copy link**.

This changes behaviour that `add-open-in-browser-menu` specifies. That change is implemented but not archived yet, and the plugin has not been published.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `open-link-in-browser`: when **Default browser** is listed. Five requirements name it in the menu: Menu contents, Open in default browser, Browser detection, Detection failure and Detected browser settings.

The capability is introduced by `add-open-in-browser-menu`, so it is not in `openspec/specs/` yet. This change's delta is written against that change's spec, and must be archived after it.

## Impact

- **Code:** the menu builder (`src/menu.ts`) and its tests, and the context menu provider's tests, which check the submenu's entries.
- **Docs:** `README.md` (the menu table, the detection section, the limits) and `doc/TESTING.md`.
- **Users who lose something:**
  - Someone whose default browser is not detected, or is hidden, and who has other browsers listed, can no longer open a *selected* URL in the default browser from the menu. They copy the link instead.
  - Someone who set Tabby to open links only with a modifier key held loses the menu route to the default browser when other browsers are listed. The default browser's own entry, if it is detected, still works.
- **No change** to detection, to the settings, to the stored config, or to how browsers are started.
