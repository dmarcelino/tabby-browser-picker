# Tasks

"The search" below is `git grep -n -i -E 'browser[-_ ]?s[e]lect'`. The mapping from each spelling to its new value is in `design.md`, Decision 1. Commit messages must not name the previous name either.

## 1. Package metadata

- [x] 1.1 In `package.json`, set `name` to `tabby-browser-picker` and add `"repository": { "type": "git", "url": "git+https://github.com/dmarcelino/tabby-browser-picker.git" }`. Keep the `tabby-plugin` keyword, `author`, `version` and `files` as they are. Verify with `node -p "require('./package.json').name"`.
- [x] 1.2 Update the two `name` fields in `package-lock.json` and nothing else in that file. Verify that `npm ci --ignore-scripts` succeeds and that `git diff --stat package-lock.json` shows two changed lines.

## 2. Source and build

- [x] 2.1 Rename the build constant to `__BROWSER_PICKER_VERSION__` in `webpack.config.mjs`, `vitest.config.mjs` and `src/version.ts`, and the exported constant to `BROWSER_PICKER_VERSION` in `src/version.ts` and `src/index.ts`. Verify with `npm run typecheck`.
- [x] 2.2 Rename the settings tab component's two files with `git mv` to `src/components/browserPickerSettingsTab.component.ts` and `.spec.ts`, rename the class to `BrowserPickerSettingsTabComponent`, set its heading to `Browser Picker`, and update the imports in `src/index.ts` and `src/settingsTab.ts`. Verify with `npm run typecheck`.
- [x] 2.3 In `src/settings.ts`, rename the config section to `browserPicker` (defaults, `currentSettings()`, `storedList`, comments), and rename `BrowserPickerConfigProvider` and `BrowserPickerSettings`. Update every use in `src/menu.ts`, `src/index.ts`, `src/detect/service.ts` and the settings tab component. Add no code that reads the previous section. Verify with `npm run typecheck`.
- [x] 2.4 In `src/settingsTab.ts`, rename the provider to `BrowserPickerSettingsTabProvider`, set `id` to `browser-picker` and `title` to `Browser Picker`. In `src/index.ts`, rename the module to `BrowserPickerModule`. Verify with `npm run typecheck`.
- [x] 2.5 Change the log name to `browser-picker` in `src/index.ts`, `src/contextMenu.ts` and `src/detect/service.ts`, so the load line reads `browser-picker plugin loaded v<version>`. Verify by reading the three `create(...)` calls.
- [x] 2.6 Update the unit tests to the new names: `src/settings.spec.ts`, `src/menu.spec.ts`, `src/contextMenu.spec.ts`, `src/detect/service.spec.ts` and the settings tab component's spec. Change names only, no assertions. Verify that `npm test` passes with the same number of tests as before the change.
- [x] 2.7 Verify that the search returns nothing under `src/`, `webpack.config.mjs` and `vitest.config.mjs`, and that `npm run build` finishes with no new warnings.

## 3. Screenshot

- [x] 3.1 Move the image with `git mv openspec/changes/rename-to-tabby-browser-picker/assets/context-menu.png doc/images/context-menu.png` (add it first if it is untracked) and remove the empty `assets` folder. Do not edit the image. Verify that `doc/images/context-menu.png` is an 868 × 360 PNG.
- [x] 3.2 In `README.md`, add `![The terminal context menu with an entry for each browser](doc/images/context-menu.png)` on its own line between the introduction paragraph and the feature list. Verify that the path in the README matches the file, including case.
- [x] 3.3 Run `npm run build` and `npm run check:package`. Verify that the package still holds exactly four files and that the image is not one of them.

## 4. Documentation

- [x] 4.1 Update `README.md`: the heading, the three **Settings → Browser Picker** paths, the `browserPicker` config section in the text and in the YAML example, the link name and the three link commands under "Installing from source", and the log line. Verify that the search returns nothing in `README.md`.
- [x] 4.2 Update `AGENTS.md`: the repo name, the plugins folder link, the log line, the `browserPicker` config section, `__BROWSER_PICKER_VERSION__`, and the rule that keeps the package name. Verify that the search returns nothing in `AGENTS.md`.
- [x] 4.3 Reword the three lines in `doc/TESTING.md` that carry the previous name (how the checkout was linked, and the two "Plugin loads" rows) so that they no longer quote it, as in `design.md`, Decision 5. Reword the `log.txt` rows without changing their result. In the note about what the run left in Tabby's config, say "the plugin's section" instead of naming it. Verify that the search returns nothing in `doc/TESTING.md` and that no result cell changed (`git diff doc/TESTING.md`).
- [x] 4.4 Update the 18 lines in `openspec/changes/archive/` that carry the previous name (`2026-12-15-add-open-in-browser-menu` and `2026-12-15-list-browsers-directly`: `proposal.md`, `design.md`, `tasks.md`) using the mapping. Change nothing else in those files. Verify that the search returns nothing under `openspec/` and that `openspec validate --all` passes.

## 5. Integration checks

- [x] 5.1 Run the search over the whole repo and `git ls-files | grep -i 'browsers[e]lect'`. Verify that both return nothing.
- [x] 5.2 Run `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package`. Verify that all four pass, that the build shows no new warnings, and that `check:package` reports `tabby-browser-picker@0.1.0`.
- [x] 5.3 On macOS with Tabby v1.0.238, ask the user before changing anything in Tabby's plugins folder. Then link the checkout as `plugins/node_modules/tabby-browser-picker`, remove the link under the previous name, restart Tabby, and check: `log.txt` has `browser-picker plugin loaded v0.1.0`, the settings page is titled **Browser Picker**, and a right-clicked link lists the browsers. Record the result in `doc/TESTING.md` as a new dated entry. If it cannot be run, say so in the summary and in `doc/TESTING.md`, and leave Windows, Linux and Tabby master marked as not tested for this change.

## Workflow follow-up

These happen outside the repo's files and are for the maintainer. None of them is tracked above.

- Rename the GitHub repository to `tabby-browser-picker`, then point the remote at it: `git remote set-url origin git@github.com:dmarcelino/tabby-browser-picker.git`. The `repository` field in `package.json` and the README image on npm depend on this.
- Rename the local checkout folder, and create the link in Tabby's plugins folder again if it pointed at the old path.
- On each machine that ran the plugin from a checkout: rename the plugin's section in Tabby's config file to `browserPicker`, or set the options again on the settings page.
- Archive the change after review. Its files do not name the previous name, so the archive needs no clean-up.
