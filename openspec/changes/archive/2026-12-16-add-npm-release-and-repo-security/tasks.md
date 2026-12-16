# Tasks

Steps marked *(after confirmation)* change something outside this checkout: a GitHub setting, a push, a tag or a pull request. Claude shows the exact command and waits for a yes, each time. Steps marked *(maintainer)* are done by the maintainer, because they involve the npm account, a credential or a running Tabby.

The references are `tabby-tomux` and `tabby-drop-n-paste`, checked out next to this repo.

## 1. Build and package

- [x] 1.1 Record `shasum -a 256 dist/index.js` after `npm run build` on the unchanged tree. Add the bundle guard to `webpack.config.mjs` (design D2), rebuild and compare. Verify: the build has no warnings and the hash is the same.
- [x] 1.2 Check that the guard works: temporarily remove `/^rxjs($|\/)/` from `externals` and build. Verify: the build fails with an error naming `rxjs`. Restore the line and verify `git diff webpack.config.mjs` shows only the guard.
- [x] 1.3 In `package.json`, add `homepage`, `bugs.url` and `scripts.prepublishOnly` (design D3). Verify:
  - `npm pkg get homepage bugs.url scripts.prepublishOnly version` prints the three values and `0.1.0`;
  - `npm run check:package` still lists exactly 4 files;
  - `package-lock.json` is unchanged.
- [x] 1.4 Update `AGENTS.md`: the rule about bundled dependencies says the build fails until the package is in `externals` or bundled deliberately with its licence notice; remove the sentence about `add-open-in-browser-menu` and the "exist once its group 1 tasks are done" note. Verify: `CLAUDE.md` is still a link to `AGENTS.md` and shows the change.

## 2. Release workflow and guide

- [x] 2.1 Add `.github/workflows/release.yml` from tomux's file (design D1), with this package's name and without the SPDX header and the `tabby-ssh` comment. Verify:
  - `diff` against tomux's file shows only those differences;
  - each pinned SHA matches its version tag (`gh api repos/actions/<action>/git/ref/tags/<tag>`, following an annotated tag to its commit);
  - `zizmor --offline .github/` reports no findings, or, if zizmor is not installed, say so in this task and check by hand: top-level `permissions: {}`, no `${{ }}` inside `run:`, `persist-credentials: false`.
- [x] 2.2 Rehearse the `verify` job's steps locally: the tag check with `TAG=v0.1.0`, the npm version check, then `npm pack --json --pack-destination <scratch>/pkg > <scratch>/pack.json` and `node scripts/check-package.mjs < <scratch>/pack.json`. Verify: each step exits 0, the tarball lists exactly 4 files, and the tag check exits 1 with `TAG=v0.2.0`.
- [x] 2.3 Update the header comment of `scripts/check-package.mjs`: it is also used by the release workflow on the tarball it publishes. Verify: `npm run check:package` passes.
- [x] 2.4 Write `doc/RELEASING.md` from tomux's guide with the differences in design D8. Verify:
  - `grep -n -i tomux doc/RELEASING.md` finds nothing;
  - every `gh` and `npm` command names `dmarcelino/tabby-browser-picker` or `tabby-browser-picker`;
  - the first-release steps match group 6 of this file, and the links to npm's docs load.
  - Note: commands that take a repository or package name this one. Commands that take neither (`gh run watch`, `npm login`, `npm version`) are run in a checkout, and the guide says so.
- [x] 2.5 Update `README.md` (design D8): the Install section, the changed "Installing from source" text, and the CI and release sentence under Development. Verify: no "not published to npm yet" is left, and the anchors linked from the new text exist.
- [x] 2.6 Add the release line to `AGENTS.md` under Commands, pointing to `doc/RELEASING.md`. Verify: the line names the tag form `vX.Y.Z` and the workflow file.

## 3. Repository security files

- [x] 3.1 Add `.github/dependabot.yml` (design D4), with a one-line reason on each ignore entry. Verify:
  - the file parses as YAML and its keys are checked against GitHub's dependabot options reference (say in this task whether a schema validator was run);
  - every dev dependency in `package.json` is either ignored, in a group, or deliberately left to get its own pull request, and the task lists which.
  - Note: no schema validator was run. The file parses as YAML, zizmor reports no findings, and the keys (`schedule`, `cooldown.default-days`, `ignore`, `update-types`, `groups.patterns`) were checked by hand against GitHub's options reference.
  - Note: ignored entirely: `@angular/*` (6 packages), `@ng-bootstrap/ng-bootstrap`, `@ngtools/webpack`, `rxjs`, `tabby-core`, `tabby-settings`, `tabby-terminal`. Group `build-tooling`: `webpack`, `webpack-cli`, `typescript` (patches only), `@types/node` (no majors). Group `test-tooling`: `vitest`. Own pull request: `@xterm/xterm` (no majors).
- [x] 3.2 Add `SECURITY.md` (design D5). Verify: it has no email address, hostname or personal detail, and its links point to `dmarcelino/tabby-browser-picker`.
- [x] 3.3 Add the Security section to `README.md`, linking to `SECURITY.md`. Verify: the link resolves in the checkout.
  - Note: `README.md` already had a Security section about untrusted links, so the pointer to `SECURITY.md` was added to it.

## 4. Pull request

- [x] 4.1 Run `npm run typecheck`, `npm test`, `npm run build`, `npm run check:package` and `openspec validate add-npm-release-and-repo-security --strict`. Verify: all pass and the build shows no warnings.
- [x] 4.2 *(after confirmation)* Commit with Conventional Commits messages (for example `ci: publish to npm from version tags` and `chore: add dependabot updates and a security policy`), push the branch and open the pull request. Its description lists the settings that group 5 will change and says the change was not tested in a running Tabby, because `dist/index.js` is byte-identical (task 1.1). Verify: the three `Check (...)` jobs pass on the pull request.
  - Note: pull request #3. The three `Check (...)` jobs passed.
- [x] 4.3 *(maintainer)* Merge the pull request. Verify: `ci.yml` passes on `main` at the merge commit.
  - Note: merged on 2026-12-15 as `18f2f77`. `ci.yml` passed on it.

## 5. GitHub settings

Each task shows the `gh api` call first and runs it only after a yes. The calls are in design D6.

- [x] 5.1 *(after confirmation)* Turn on Dependabot alerts and private vulnerability reporting. Verify: `GET vulnerability-alerts` returns 204 and `private-vulnerability-reporting` reports `enabled: true`.
  - Note: 2026-12-16: read back from GitHub, both are on.
- [x] 5.2 *(after confirmation)* Turn on CodeQL default setup with the languages `actions` and `javascript-typescript` and the `default` suite. Verify: `code-scanning/default-setup` reports `configured`, and the first CodeQL run completes. Show any finding to the maintainer before group 6.
  - Note: 2026-12-16: read back from GitHub, configured with both languages and the default suite. The analyses of `main` have no findings.
- [x] 5.3 *(after confirmation)* Create the ruleset `main`. Verify: `gh api repos/dmarcelino/tabby-browser-picker/rules/branches/main` lists `deletion`, `non_fast_forward` and `required_status_checks` with the three `Check (...)` contexts, and the ruleset shows enforcement `active` with the admin bypass.
  - Note: 2026-12-16: read back from GitHub, active, with the three rules, the three required checks and the admin bypass.
- [x] 5.4 *(after confirmation)* Create the ruleset `Release tags`. Verify: `gh api repos/dmarcelino/tabby-browser-picker/rulesets` lists it with target `tag` and enforcement `active`, and its conditions include `refs/tags/v*`.
  - Note: 2026-12-16: read back from GitHub, active for `refs/tags/v*`, with the rules `update` and `deletion`.
- [x] 5.5 *(after confirmation)* Create the environment `npm` and its tag policy. Verify: `gh api repos/dmarcelino/tabby-browser-picker/environments/npm/deployment-branch-policies` lists one policy, `v*` of type `tag`, and the environment has no reviewers and no secrets.
  - Note: 2026-12-16: read back from GitHub, one policy, `v*` of type `tag`, no reviewers, and no secrets after task 6.4.
- [x] 5.6 *(after confirmation)* Turn on delete branch on merge. Verify: the repo reports `delete_branch_on_merge: true`.
  - Note: 2026-12-16: read back from GitHub, on.
- [x] 5.7 *(after confirmation)* Only after task 4.3: turn on Dependabot security updates. Verify:
  - `.github/dependabot.yml` is on `main` (`gh api repos/dmarcelino/tabby-browser-picker/contents/.github/dependabot.yml`) before the call;
  - `automated-security-fixes` reports `enabled: true`;
  - no pull request bumps an ignored package. If one appears, close it with `@dependabot ignore this dependency` after the maintainer agrees, and note it here.
  - Note: 2026-12-16: read back from GitHub, on, and `.github/dependabot.yml` is on `main`. The only pull request from Dependabot so far bumps `actions/setup-node`, which is not ignored.
- [x] 5.8 Compare the settings with tabby-tomux: run the same read-only `gh api` calls on both repos (repo `security_and_analysis`, rulesets with their rules, environments, `actions/permissions/workflow`, `code-scanning/default-setup`). Verify: they differ only in names and ids; list any other difference in this task.
  - Note: 2026-12-16: the same calls on both repos, plus `automated-security-fixes` and the merge settings, show no difference.

## 6. First release: 0.1.0

- [x] 6.1 Run the gate, immediately before tagging. Verify, all on the `main` commit to be tagged:
  - `ci.yml` passed on it;
  - `package.json` has version `0.1.0`, and `npm view tabby-browser-picker` still returns 404;
  - `curl -sSI` on the `homepage` URL answers `200` over https. If it doesn't, stop and ask the maintainer: wait for the website, or change `homepage` to `https://github.com/dmarcelino/tabby-browser-picker#readme` through a pull request first;
  - the `Release tags` ruleset is active and the `npm` environment allows only `v*` tags (tasks 5.4, 5.5).
  - Note: 2026-12-16: all passed on `a305a09`, immediately before tagging.
- [x] 6.2 *(maintainer)* Create the bootstrap token on npmjs.com as in `doc/RELEASING.md` and store it with `gh secret set NPM_TOKEN --env npm`, pasting it at the prompt. Verify: `gh secret list --env npm` lists `NPM_TOKEN`. The token is never pasted into the conversation.
  - Note: 2026-12-16: done by the maintainer. The secret was listed before tagging.
- [x] 6.3 *(after confirmation)* Tag the gated commit and push the tag: `git tag v0.1.0 <commit>`, `git push origin v0.1.0`. Verify: the Release run starts, and `verify` and `publish` pass (`gh run watch`). If one fails, follow "When something fails" in `doc/RELEASING.md` and don't re-run `publish` after it succeeded.
  - Note: 2026-12-16: `v0.1.0` tagged on `a305a09`. `verify`, `publish` and `github-release` passed.
- [x] 6.4 *(maintainer)* As soon as `publish` has passed: `gh secret delete NPM_TOKEN --env npm`, then revoke the token on npmjs.com. Verify: `gh secret list --env npm` lists nothing, and the maintainer confirms the token is gone from npmjs.com's list.
  - Note: 2026-12-16: the environment has no secrets. The maintainer confirmed that the token was deleted on npmjs.com.
- [x] 6.5 Check the release. Verify:
  - `npm view tabby-browser-picker version` prints `0.1.0` (it can show `0.0.0-stage` for a few minutes);
  - `npm view tabby-browser-picker@0.1.0 dist.attestations.provenance` shows a provenance statement, and the version's npmjs.com page points to `dmarcelino/tabby-browser-picker`, `release.yml` and the tagged commit;
  - `gh release view v0.1.0` shows the GitHub Release with generated notes;
  - pushing a moved tag is refused: `gh api repos/dmarcelino/tabby-browser-picker/rules/tags/v0.1.0` (URL-encoded as needed) lists `update` and `deletion`. Don't test it by actually moving the tag.
  - Note: 2026-12-16: version, provenance (repo, `release.yml`, `v0.1.0`, `a305a09`) and GitHub Release are as expected. The `rules/tags` call answers 404, so the `Release tags` ruleset itself was read instead: active for `refs/tags/v*`, with `update` and `deletion`.
- [x] 6.6 *(maintainer)* In Tabby, Settings → Plugins: search `tabby-browser-picker`, install it, restart, and check `log.txt` for `browser-picker plugin loaded v0.1.0` and that a right-click on a link lists the browsers. Remove a linked development copy first. Then record in `doc/TESTING.md`: date, OS, Tabby version, the result, and how long it took until the plugin was listed, marked as reported by the maintainer. Verify: the entry exists. If the plugin isn't listed yet, record that instead and check again later.
  - Note: 2026-12-16: reported by the maintainer and recorded in `doc/TESTING.md`. `log.txt` was not looked at; the browsers in the menu show that the plugin loaded.

## Workflow follow-up

- The website change (`https://tabby-browser-picker.dariomarcelino.com/`) is separate. It must be deployed before task 6.1, or 6.1's fallback applies.
- Triage the first Dependabot alerts in a separate pass. Alerts for packages pinned to the Tabby release are dev-only.
- Before 0.1.1: set up trusted publishing with `npm trust` at most 2 days before tagging, then choose "Require two-factor authentication and disallow tokens" for the package, as in `doc/RELEASING.md`. From January 2027 a token can no longer publish, so this step can't be skipped.
- Archive this change once 0.1.0 is installed from Tabby and the maintainer agrees. This creates `openspec/specs/plugin-release/spec.md` and `openspec/specs/repository-security/spec.md`.
