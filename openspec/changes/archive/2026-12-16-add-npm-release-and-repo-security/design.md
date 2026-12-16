# Design

## Context

See proposal.md (Why) for the motivation. Current state, checked on 2026-12-15:

- **Repo files:**
  - `.github/workflows/ci.yml` is tabby-tomux's: Linux, macOS and Windows, actions pinned by SHA, `npm ci --ignore-scripts`, typecheck, test, build, `check:package`. The job name is `Check (<os>)`.
  - `scripts/check-package.mjs` requires exactly `LICENSE`, `README.md`, `dist/index.js`, `package.json`.
  - There is no `release.yml`, `dependabot.yml`, `SECURITY.md` or `doc/RELEASING.md`.
- **`package.json`:** name, `tabby-plugin` keyword, `author`, `main`, `repository` (`git+https://github.com/dmarcelino/tabby-browser-picker.git`), `files` and version `0.1.0` are in place. `homepage`, `bugs` and `prepublishOnly` are missing.
- **Build:** `webpack.config.mjs` already builds in production mode without a source map, cleans `dist/`, and passes the version as `__BROWSER_PICKER_VERSION__`. `src/index.ts` logs `browser-picker plugin loaded v<version>`. Nothing fails the build if an npm package gets bundled.
- **GitHub settings** (`gh api`):
  - on: secret scanning, push protection, read-only default workflow token;
  - off: Dependabot alerts and security updates, private vulnerability reporting, CodeQL, delete branch on merge;
  - none: rulesets, environments, tags, releases.
- **npm:** `npm view tabby-browser-picker` returns 404, so the name is free.
- **References:** tabby-tomux and tabby-drop-n-paste both published 0.1.0 with this pipeline, with provenance, and both were installed from Tabby's plugin list. Their GitHub settings are what this change copies.
- **npm rules** (npm docs and npm's post of 2026-09-17):
  - direct publishing with a bypass-2FA token "ends in January 2027", no day given;
  - trusted publishing can only be set up for a package that exists, needs npm 11.5.1 to publish and 11.15.0 for `npm trust`, and a new setup expires unless it publishes within 2 days;
  - staged publishing (`npm stage publish`, then approval with 2FA) works for new packages.

## Goals / Non-Goals

**Goals:**
- Release the same way as the two sibling plugins, so one guide and one set of habits covers all three.
- The job that can reach npm publishes only the bytes `verify` checked, and runs no repo code and no dev dependency.
- Reach the references' repository settings without repeating the mistake found there (D6).
- 0.1.0 on npm today, with provenance and no credential left behind.

**Non-Goals:**
- Scripting the GitHub or npm settings. They are one-time steps, documented in `doc/RELEASING.md` and done by hand or by confirmed `gh api` calls.
- Pre-release channels. Every release goes to `latest`.
- Requiring pull request reviews or signed commits on `main`. The references don't, and there is one maintainer.
- Immutable GitHub Releases. Neither reference uses them; the tag ruleset covers the tag.
- SPDX headers. This repo's files don't carry them.

## Decisions

### D1. Copy tabby-tomux's release workflow

`release.yml` triggers on a push of a `v*.*.*` tag and has three jobs:

1. **`verify`** (`contents: read`, no secrets, no cache):
   - the tag equals `v` + the `package.json` version;
   - npm is 11.5.1 or newer;
   - `npm ci --ignore-scripts`, then typecheck, test and build;
   - `npm pack --json --pack-destination "$RUNNER_TEMP/pkg"`, then `scripts/check-package.mjs` on its output;
   - upload the single `.tgz`.
2. **`publish`** (`needs: verify`, `environment: npm`, `id-token: write`):
   - no checkout and no `npm ci`;
   - download the tarball and run `npm publish "<absolute path>.tgz" --provenance --access public`, with `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}`;
   - once the secret is deleted the value is empty, and npm uses trusted publishing.
3. **`github-release`** (`needs: publish`, `contents: write`): `gh release create "$TAG" --verify-tag --generate-notes --title "$TAG"`, skipped if the release exists.

Hardening, as in the reference:
- actions pinned to the SHAs the references use (checkout v7.0.1 and setup-node v7.1.0 as in this repo's `ci.yml`, upload-artifact v7.0.2, download-artifact v8.0.2). Each SHA is checked against its tag with `gh api` when the file is written;
- top-level `permissions: {}`, `persist-credentials: false`, `package-manager-cache: false`;
- context values passed through `env:`, never `${{ }}` inside `run:`;
- `concurrency: release-${{ github.ref }}` without cancelling, and `defaults.run.shell: bash`.

The environment URL is `https://www.npmjs.com/package/tabby-browser-picker`.

*Why not something new:* the workflow has published two packages end to end. Its reasoning (least privilege, publish the checked bytes, a release step that can be re-run) applies unchanged.

*Alternative:* one job that builds and publishes. Then the job holding the npm identity would run `npm ci` and every dev dependency's code.

### D2. Bundle guard

Add tomux's small webpack plugin to `webpack.config.mjs`. After each compilation it walks all modules, including concatenated ones. For each module whose path is inside `node_modules` it adds a compilation error that names the package. An error, not a warning, so `npm run build`, CI and the release all fail.

The plugin bundles no npm package today, so the guard changes nothing in `dist/index.js`. A task checks that the file is byte-identical before and after.

*Why:* `AGENTS.md` already says a bundled dependency needs a permissive licence and its notice shipped. Today nothing enforces it: an import of a package missing from `externals` would be bundled silently, and `check:package` would still pass because the file list is the same.

*Alternative:* drop-n-paste's generated `THIRD-PARTY-LICENSES.txt`. It would be empty here.

### D3. `package.json`

- `homepage`: `https://tabby-browser-picker.dariomarcelino.com/` (see D7 for the fallback).
- `bugs.url`: `https://github.com/dmarcelino/tabby-browser-picker/issues`.
- `scripts.prepublishOnly`: `npm run typecheck && npm test && npm run build`. It only matters for a manual `npm publish` from a checkout; the workflow publishes a tarball.
- `repository.url` stays as it is. npm provenance compares it with the GitHub repository, case-sensitively, and it already matches.
- `version` stays `0.1.0`. `keywords` stays `["tabby-plugin"]`.

### D4. Dependabot

`.github/dependabot.yml`, modelled on tomux's:

- **`github-actions`:** weekly, 7-day cooldown, one group for all actions.
- **`npm`:** monthly, 7-day cooldown.
  - Ignored entirely, each with a one-line reason: `@angular/*`, `@ng-bootstrap/*`, `rxjs`, `tabby-*`, `@ngtools/webpack`.
  - `typescript`: major and minor updates ignored (Angular 15 needs 4.9).
  - `@types/node`: major updates ignored.
  - `@xterm/xterm`: major updates ignored. The dev dependency follows the xterm of the Tabby release we target.
  - Group `build-tooling`: `webpack*`, `typescript`, `@types/node`.
  - Group `test-tooling`: `vitest`.

`electron`, `@electron/*` and `windows-native-registry` are externals but not dev dependencies, so they need no entry.

The 7-day cooldown keeps a freshly published, possibly compromised release out of the update pull requests for a week.

### D5. `SECURITY.md`

Same shape as tomux's: supported versions (only the latest on npm), private reporting through GitHub with links to the Security tab and the advisory form, scope, and what to expect. No email address.

Scope written for this plugin. Reports are especially welcome about:
- a link from terminal output that starts a program other than the chosen browser, or reaches it as more than one argument;
- a link that is not `http:` or `https:` being opened;
- browser detection running or trusting something it should not (registry values, `.desktop` files, `Info.plist`);
- an added browser's settings leading to a command other than the one configured.

Problems in Tabby, xterm, the browsers themselves, or packages Tabby provides go to those projects.

### D6. GitHub settings and their order

Each call is shown and confirmed before it runs. The settings and the calls are the references':

| Setting | Call | When |
|---|---|---|
| Dependabot alerts | `PUT vulnerability-alerts` | any time |
| Private vulnerability reporting | `PUT private-vulnerability-reporting` | any time |
| CodeQL default setup, languages `actions` and `javascript-typescript`, suite `default` | `PATCH code-scanning/default-setup` | any time |
| Delete branch on merge | `PATCH` repo, `delete_branch_on_merge=true` | any time |
| Ruleset `main`: `deletion`, `non_fast_forward`, required checks `Check (ubuntu-latest)`, `Check (macos-latest)`, `Check (windows-latest)`; admin bypass | `POST rulesets` | any time: `ci.yml` has already run on `main` |
| Ruleset `Release tags`: `refs/tags/v*`, `update` and `deletion`; admin bypass | `POST rulesets` | before the first tag |
| Environment `npm`: no reviewers, deployments only from tags `v*` | `PUT environments/npm`, `POST …/deployment-branch-policies` | before the first tag |
| Dependabot security updates | `PUT automated-security-fixes` | **only after `dependabot.yml` is on `main`** |

*Why that last order:* in tomux, security updates were turned on first. Dependabot ran without the ignore list and opened a pull request moving `@angular/common` from 15 to 20.

*Why admin bypass on both rulesets:* the references have it, and the release guide's recovery path for a failed `verify` needs it. GitHub records each bypass.

*Why no reviewers on the environment:* with one maintainer, pushing the tag is the approval. The tag restriction is what keeps branch and pull request runs away from the publishing identity.

### D7. First release: token bootstrap, gated on the website

- **Token:** a granular npm token, bypass 2FA on, read and write, shortest expiry, no organisation access. It can't be limited to the package, because the package doesn't exist yet. It is stored with `gh secret set NPM_TOKEN --env npm`, pasted at the prompt by the maintainer. Claude never sees or handles it.
- **After `publish` passes:** the maintainer deletes the secret and revokes the token on npmjs.com, even if `github-release` failed.
- **Website gate:** `package.json` and `README.md` are frozen in the tarball. Before tagging, `curl -sSI https://tabby-browser-picker.dariomarcelino.com/` must answer `200` over https. If the site isn't up and the release should not wait, `homepage` is changed to `https://github.com/dmarcelino/tabby-browser-picker#readme` through a pull request before tagging. The maintainer decides which.
- **Tag:** `v0.1.0` on the `main` commit that holds this change (and the website change, if it touched `README.md`). No `npm version` step: the version is already 0.1.0.

*Alternative:* staged publishing with a stage-only token. It is the route npm keeps after January 2027, but neither reference has run it and the workflow would differ from theirs. `doc/RELEASING.md` names it as the fallback if tokens stop publishing before 0.1.0 is out.

*Alternative:* a manual `npm publish` with 2FA from a laptop. That 0.1.0 would have no provenance.

### D8. Documentation

- **`doc/RELEASING.md`:** tomux's guide with the names changed, and these differences:
  - the package holds four files, no `NOTICE`;
  - the log line is `browser-picker plugin loaded v<version>`;
  - the tag ruleset section says this change created it;
  - the "Each release" section says that `main` requires the CI checks, so the version commit goes through a pull request (or an admin bypass), and the tag is put on its merge commit;
  - the first-release section names staged publishing as the fallback after npm's token change;
  - the after-release list checks that the homepage still loads. It has no website-maintenance paragraph: that belongs to the website change.
- **`README.md`:**
  - a new **Install** section: Settings → Plugins, search `tabby-browser-picker` (listed as `browser-picker`), Install, restart; a note that a new release can take a while to appear;
  - "Installing from source" loses "not published to npm yet" and says to uninstall a plugin-manager copy first, because both use the same folder;
  - Development names CI and links to `doc/RELEASING.md`;
  - a **Security** section pointing to `SECURITY.md`.
- **`AGENTS.md`:** a release line under Commands; the bundle guard in the rule about bundled dependencies; the sentence about `add-open-in-browser-menu` removed.

## Risks / Trade-offs

- **[Risk] The website is not up when the release is ready.** → D7's gate: wait, or switch `homepage` to the README before tagging. Never tag with a homepage that doesn't answer.
- **[Risk] npm rejects the name, or the publish fails on authentication.** → Nothing is published. `doc/RELEASING.md` has the recovery steps; the token's short expiry is the clock to watch.
- **[Risk] The first `publish` fails for a reason the references didn't hit**, since the workflow can't be tried without publishing. → It is their file with names changed, and `verify` exercises everything except the npm call. A failed publish leaves nothing on npm.
- **[Risk] The tag is pushed before the tag ruleset or the `npm` environment exists.** → Without the environment the `publish` job would create an unrestricted one. A task checks both with `gh api` immediately before tagging.
- **[Risk] CodeQL or Dependabot report findings on day one.** → They are triaged, not silently dismissed. A finding in the plugin's own code is shown to the maintainer before the release; alerts for host-pinned dev dependencies are handled in a later pass.
- **[Risk] The `main` ruleset gets in the way of the release-day pull requests.** → It only requires the checks that already run on every pull request. Admin bypass exists for emergencies.
- **[Trade-off] The bootstrap token can publish any package of the account for its lifetime.** → Shortest expiry, stored only as an environment secret readable by `v*` tag runs, deleted and revoked within minutes.
- **[Trade-off] Tabby's listing can't be checked in CI.** It depends on npm's search index. It is checked by hand after the release and recorded in `doc/TESTING.md`.
- **[Trade-off] 0.1.0 leaves trusted publishing for later**, and tokens stop publishing in January 2027. → The next release must do the `npm trust` step first; `doc/RELEASING.md` says so at the top of that section.

## Migration Plan

1. Merge this change's pull request. CI runs on it and on `main`.
2. Apply the GitHub settings in D6's order.
3. The website change is deployed (separate change).
4. Run the gate in D7, then store the token, tag `v0.1.0` and push the tag.
5. Delete and revoke the token. Check npm, provenance and the GitHub Release.
6. The maintainer installs from Tabby's plugin list; the result goes into `doc/TESTING.md`.
7. Before 0.1.1: `npm trust`, then disallow tokens for the package.

Rollback: disable or delete `release.yml` to stop releases, and delete the rulesets or the environment to undo the settings. A published version stays on npm: fix forward and `npm deprecate` a bad version.
