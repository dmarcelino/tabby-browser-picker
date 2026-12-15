# Proposal

## Why

The plugin gets a new name, `tabby-browser-picker`, before its first release to npm. Nothing is published yet, so the name can change now without leaving a deprecated package behind. The README also has no picture of what the plugin does, and a screenshot of the menu explains it faster than the text.

## What Changes

- **BREAKING** The package is named `tabby-browser-picker`. A checkout linked into Tabby's plugins folder has to be linked again under the new name.
- **BREAKING** The plugin's section in Tabby's config file is named `browserPicker`. Settings stored under the previous section name are not read and not migrated. The user moves them by hand, or sets them again on the settings page.
- The settings page is titled **Browser Picker**, and its tab id is `browser-picker`.
- The plugin's lines in Tabby's `log.txt` carry the name `browser-picker`, including `browser-picker plugin loaded v<version>`.
- Every identifier, file name and build constant in the source that carries the previous name gets the new one. Behaviour does not change.
- `README.md`, `AGENTS.md`, `doc/TESTING.md`, `package-lock.json` and the archived OpenSpec changes no longer mention the previous name, in any spelling.
- `README.md` shows a screenshot of the context menu right under the introduction. The image is stored in the repo and is not part of the npm package.
- `package.json` gets a `repository` field, so that npm can resolve the README's relative image path.

Not part of the tracked work, because they happen outside the repo's files: renaming the GitHub repository, the local checkout folder and the `origin` remote. They are listed as follow-up in `tasks.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. `openspec/specs/open-link-in-browser/spec.md` names neither the package, the config section, the settings page title nor the log name, so no requirement changes. The change sets `skip_specs: true`.

## Impact

- **Package metadata**: `package.json` (name, new `repository` field), `package-lock.json` (name, twice).
- **Source**: `src/index.ts`, `src/settings.ts`, `src/settingsTab.ts`, `src/menu.ts`, `src/contextMenu.ts`, `src/version.ts`, `src/detect/service.ts`, the settings tab component and its file name, and the spec files next to them.
- **Build**: the version constant defined in `webpack.config.mjs` and `vitest.config.mjs`.
- **Docs**: `README.md`, `AGENTS.md` (`CLAUDE.md` is a link to it), `doc/TESTING.md`, and a new image under `doc/images/`.
- **OpenSpec history**: 18 lines in six files of the archived changes `add-open-in-browser-menu` and `list-browsers-directly`.
- **Users**: only people who run the plugin from a checkout, since it is not on npm. They link it again under the new name and move their settings.
- **Dependencies**: none added or changed.
