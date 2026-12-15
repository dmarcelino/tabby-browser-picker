# Tasks

## 1. Menu

- [x] 1.1 In `buildOpenInItems()` (`src/menu.ts`), add the **Default browser** item only when the launcher list is empty (design Decision 1). Keep the separator and keep "Default browser" a reserved label (Decisions 2 and 3). Update the function's comment.

  Verify: in `src/menu.spec.ts`, unit tests cover:
  - detected and added browsers: no **Default browser**, the order is detected by name, added in order, separator, **Copy link**
  - nothing detected or added: **Default browser**, separator, **Copy link**, and choosing it calls `openDefault` with the captured URL
  - only an added browser
  - every detected browser hidden, nothing added
  - detection off with detected browsers and nothing added
  - a browser named "Default browser" is still listed as **Default browser (2)** when the real entry is not shown
- [x] 1.2 Update the tests that read entries by position or expect **Default browser** next to other browsers: the remaining cases in `src/menu.spec.ts` and `src/contextMenu.spec.ts`. Add a provider test for a terminal tab with a link when nothing is detected or added.

  Verify: `npm test` passes, and no test expects **Default browser** together with another browser.
- [x] 1.3 Update `README.md`:
  - the "Using it" table and the text around it: **Default browser** is listed only when no other browser is
  - "Detected browsers": what the menu lists before detection has finished, and when detection is off
  - "Limits": with other browsers listed, the default browser is reached by clicking the link, or by its own entry; for a selected URL, use **Copy link**

  Verify: every place in the README that names **Default browser** matches the spec delta.

## 2. Check

- [x] 2.1 Run `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package`.

  Verify: all four pass and the build shows no new warnings.
- [x] 2.2 In Tabby v1.0.238 on macOS, with the built plugin, check the menu for a hovered link in these states: browsers detected; every detected browser hidden and none added; detection off with one added browser; detection off with none added. Choose **Default browser** once when it is listed. Record the results in `doc/TESTING.md`, and correct the rows there that describe the old menu.

  Verify: `doc/TESTING.md` lists each state with a pass or fail, or says which could not be checked.

## Workflow follow-up

- Archive `add-open-in-browser-menu` first. This change's delta modifies requirements that only exist in the main specs after that.
- Then archive this change.
