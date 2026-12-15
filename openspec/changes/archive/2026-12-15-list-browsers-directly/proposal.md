# Proposal

## Why

Opening a link in a chosen browser takes three steps today: right-click, **Open in ›**, the browser. Most machines have two to four browsers, so the submenu hides a list that would fit in the menu itself.

The order of the list is also not the user's to choose. Detected browsers come first, sorted by name, and the browsers the user added come after them. Once only some browsers are shown directly, that order decides which ones, so the user has to be able to set it.

## What Changes

- The browsers are listed directly in the terminal's right-click menu, as **Open in Edge**, **Open in Chrome** and so on, followed by **Copy link**. Together they form one group of the menu, with a separator above and below.
- With more than four browsers, the first two are listed directly, followed by **Open in ›**. That submenu holds every browser, including the first two, so each browser has one fixed place.
- With no browser to list, the group is **Open in default browser** and **Copy link**.
- **BREAKING** **Copy link** is always an entry of the right-click menu itself. It is no longer inside **Open in ›**.
- The settings page shows one list of browsers, detected and added together, and the user can move any of them up or down. That order is the order of the menu.
- Until the user changes the list, detected browsers are in it by name, as today. A browser the user adds on the settings page goes to the end, and so does a browser detected later, for example after it is installed.
- **BREAKING** For a config file that already holds added browsers, the order changes once: the added browsers come first, followed by the detected browsers by name. Today it is the other way round. The user can then move them.
- The order is stored in the config, in the existing `browserPicker.browsers` list.
- The position of the group in the menu does not change: right after **Copy** and **Paste**.

The plugin is not published, so the breaking changes affect only people running it from a checkout.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `open-link-in-browser`: which entries the right-click menu gets and how they are laid out, the order of the browsers, and how the settings page sets that order. Most other requirements name **Open in ›** in their text or scenarios and are reworded to match.

## Impact

- **Code:**
  - the menu builder (`src/menu.ts`) and the context menu provider (`src/contextMenu.ts`)
  - the settings (`src/settings.ts`): the stored list gets a second kind of entry
  - the settings page (`src/components/browserPickerSettingsTab.component.ts`)
  - the tests of all four
- **Config:** `browserPicker.browsers` can hold entries that place a detected browser, next to the added browsers it holds today. Existing config files stay valid.
- **Docs:** `README.md` (using it, the settings, the config file), `doc/TESTING.md`, and the rule in `AGENTS.md` about what goes in the config.
- **No change** to detection, to how browsers are started, to which links are accepted, or to what a click on a link does.
