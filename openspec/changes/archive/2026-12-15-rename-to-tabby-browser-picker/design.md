# Design

## Context

See `proposal.md` for the motivation. What shapes the approach:

- The previous name appears in tracked files in five spellings: kebab-case with and without the `tabby-` prefix, camelCase, PascalCase, upper snake case and title case with a space. Outside `package-lock.json` and the OpenSpec archive there are 114 lines in 19 files. Two source files carry it in their file name.
- The request is that no reference to the previous name stays. That rules out anything that has to name it, such as config migration code or a "formerly" note in the README.
- The plugin is at 0.1.0 and the README says it is not published to npm. There are no git tags.
- `npm run check:package` fails unless the package holds exactly `package.json`, `README.md`, `LICENSE` and `dist/index.js`.
- `package.json` has no `repository` field today.
- `doc/TESTING.md` records manual test runs, including the log line the plugin wrote at the time. `AGENTS.md` says never to claim more than is true.

## Goals / Non-Goals

**Goals:**

- One search over the tracked files finds no spelling of the previous name.
- The four checks in `AGENTS.md` ("Done means") pass, with no new build warnings.
- The screenshot shows on GitHub, and on npm once the package is published.

**Non-Goals:**

- Reading or migrating settings stored under the previous config section.
- Any change to menu, detection or launch behaviour.
- A version bump or an npm release.
- Renaming the GitHub repository or the local folder as part of the tracked tasks.

## Decisions

### 1. One mapping for every spelling

Each spelling of the previous name maps to the same spelling of the new one:

| Spelling | New value | Where it is used |
|---|---|---|
| kebab-case, with prefix | `tabby-browser-picker` | package name, plugins folder link, docs |
| kebab-case | `browser-picker` | log name, settings tab id |
| camelCase | `browserPicker` | config section, variables, the component's file name |
| PascalCase | `BrowserPicker` | classes and types, e.g. `BrowserPickerSettings` |
| upper snake case | `BROWSER_PICKER` | `__BROWSER_PICKER_VERSION__`, `BROWSER_PICKER_VERSION` |
| title case | `Browser Picker` | settings page title, README |

The files are found with `git grep -n -i -E 'browser[-_ ]?s[e]lect'` and `git ls-files | grep -i 'browsers[e]lect'`. The `[e]` keeps the pattern from matching itself, so it can be written down in this change without becoming a reference.

*Alternative considered:* rename only what users see (package, settings title, config section) and leave internal identifiers. Rejected: the request is that no reference stays, and a half-renamed code base is harder to read.

### 2. No config migration

The config section becomes `browserPicker`, and `currentSettings()` reads only that. A section left under the previous name stays in the user's config file, unread. The README does not describe it.

*Alternative considered:* read the previous section once and copy it over. Rejected: the code would have to name the previous section, and the plugin was never published, so the people affected are those running a checkout. They are told what to do in the follow-up notes of `tasks.md`, which do not name the previous section either.

### 3. The archive is rewritten too

The 18 lines in `openspec/changes/archive/` that carry the name are updated with the same mapping. These files then name a package that did not exist when they were written. That is accepted: the request covers the whole repo, and the mentions are names, not decisions.

*Alternative considered:* leave the archive as history. Rejected: it would leave references in tracked files.

### 4. This change's own files never name the previous name

`proposal.md`, `design.md` and `tasks.md` say "the previous name" and use the self-excluding pattern from Decision 1. So archiving this change adds no reference, and no clean-up step after archiving is needed. Commit messages and the PR title follow the same rule, e.g. `refactor: rename the plugin to tabby-browser-picker`.

### 5. Test records are reworded, not rewritten

Two rows in `doc/TESTING.md` quote the log line the plugin wrote during a past run. Replacing the name there would record something that was not observed. The rows are reworded so that they no longer quote the name, e.g. "`log.txt` has the plugin's `plugin loaded v0.1.0` line". The line about how the checkout was linked is reworded the same way ("linked into `plugins/node_modules` under the package name").

A new check under the new name is recorded as its own entry, with date, OS and Tabby version, if it is run.

### 6. The screenshot lives in `doc/images/` and is linked by relative path

- The file is `doc/images/context-menu.png` (868 × 360, 16 kB). A copy of the pasted image is kept at `assets/context-menu.png` in this change's folder until the apply phase moves it.
- The README shows it right after the introduction paragraph and before the feature list: `![The terminal context menu with an entry for each browser](doc/images/context-menu.png)`.
- `files` in `package.json` is unchanged, so the image is not packed and `check:package` keeps passing.

*Alternative considered:* an absolute `raw.githubusercontent.com` URL. Rejected: it pins a branch name and breaks when the repository is renamed.

*Alternative considered:* ship the image in the package. Rejected: it grows the package for a file Tabby never reads, and `check:package` would have to allow it.

### 7. A `repository` field in `package.json`

npm resolves a relative image path in a README only when the package has a `repository` field. The field is added with the new repository URL: `git+https://github.com/dmarcelino/tabby-browser-picker.git`. Until the GitHub repository is renamed, this URL does not resolve. GitHub redirects the other way round only, so the rename has to happen before a release.

## Risks / Trade-offs

- [A spelling is missed, or a replace hits a word it should not] → The search in Decision 1 is run again as the last task and must return nothing. Typecheck and tests catch a broken identifier.
- [A user's settings seem to be gone after the update] → Accepted, see Decision 2. Only checkout installs exist.
- [The archive no longer matches what was true when it was written] → Accepted, see Decision 3. Git history keeps the original text.
- [The `repository` URL points to a repository that does not exist yet] → Listed as follow-up in `tasks.md`. Nothing in the build or the tests reads the field.
- [The screenshot shows a prompt and a host name] → The image was supplied for this purpose. The apply phase does not edit it.
- [The plugin stops loading under the new folder name] → Tabby finds plugins by the `tabby-` prefix and the `tabby-plugin` keyword, and both stay. A check in a running Tabby is a task of its own.

## Migration Plan

For someone running the plugin from a checkout:

1. Remove the link in Tabby's `plugins/node_modules` folder and create it again as `tabby-browser-picker`.
2. In Tabby's config file, rename the plugin's section to `browserPicker`, or set the options again on the settings page.
3. Restart Tabby.

Rollback is a revert of the commit. Settings stored under `browserPicker` would then be unread in turn.
