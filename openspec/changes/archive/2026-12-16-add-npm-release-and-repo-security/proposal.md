# Proposal

## Why

The plugin can only be installed from a checkout: it is not on npm, so Tabby's plugin manager cannot list it. The repository also lacks the protections its two sibling plugins have (tabby-tomux and tabby-drop-n-paste): `main` and release tags are unprotected, nothing watches dependencies, and there is no private channel for vulnerability reports.

0.1.0 is to be released on 2026-12-15. npm has announced that publishing directly with an access token ends in January 2027, so the proven first-release route of the sibling plugins is only open for a few more weeks.

## What Changes

- **Release workflow** (`.github/workflows/release.yml`): pushing a tag `vX.Y.Z` checks the tagged commit, packs it, publishes that exact tarball to npm with provenance from the GitHub environment `npm`, and creates a GitHub Release. Same three jobs and hardening as the sibling plugins.
- **Bundle guard** in `webpack.config.mjs`: the build fails if an npm package would be bundled into `dist/index.js`.
- **`package.json`**: `homepage` (the project website), `bugs`, and a `prepublishOnly` script that checks and builds before a manual publish. The version stays 0.1.0.
- **Dependency updates** (`.github/dependabot.yml`): weekly for GitHub Actions, monthly for npm, 7-day cooldown, grouped. Packages Tabby provides at runtime are never bumped automatically.
- **`SECURITY.md`**: private reporting through GitHub, supported versions, and what is in scope for this plugin.
- **GitHub settings**, each changed only after the maintainer confirms the exact call:
  - Dependabot alerts and security updates, private vulnerability reporting, CodeQL default setup;
  - a ruleset on `main` (no deletion, no force-push, the three CI checks required);
  - a `Release tags` ruleset (`v*` tags cannot be moved or deleted);
  - the `npm` environment, usable only from `v*` tags;
  - delete branches on merge.
- **Docs**: new `doc/RELEASING.md`; README gets install steps from Settings → Plugins and a Security section; `AGENTS.md` gets the release pointer and loses the outdated sentence about `add-open-in-browser-menu`.
- **First release**: publish 0.1.0 with a short-lived npm token that is deleted and revoked right after, then record the install from Tabby's plugin manager in `doc/TESTING.md`.

Out of scope:
- The project website at `https://tabby-browser-picker.dariomarcelino.com/`. It is a separate change made the same day. This change only points `homepage` at it and checks that the URL answers before tagging.
- Trusted publishing itself. npm only allows setting it up for a package that exists, and the setup expires after 2 days without a publish. `doc/RELEASING.md` describes it as the step before 0.1.1.
- Any change to what the plugin does in Tabby.

## Capabilities

### New Capabilities
- `plugin-release`: how the plugin is checked, packaged and published to npm, so that Tabby's plugin manager can list and install it and every published version can be traced to its source commit.
- `repository-security`: how security problems are reported, how dependencies are kept up to date without breaking compatibility with Tabby, and what protects `main` and the release tags.

### Modified Capabilities

None. `open-link-in-browser` is unchanged.

## Impact

- **New files:** `.github/workflows/release.yml`, `.github/dependabot.yml`, `SECURITY.md`, `doc/RELEASING.md`.
- **Changed files:** `package.json`, `webpack.config.mjs`, `README.md`, `AGENTS.md`, `doc/TESTING.md`. `scripts/check-package.mjs` only gets its header comment updated.
- **Shipped package:** same four files as today (`package.json`, `README.md`, `LICENSE`, `dist/index.js`). `dist/index.js` is unchanged by the bundle guard.
- **GitHub:** repository settings, two rulesets, one environment, one temporary environment secret.
- **npm:** the public package `tabby-browser-picker` is created. A published version can never be reused or, in practice, removed.
- **Contributors:** changes reach `main` only with green CI on Linux, macOS and Windows; admins can bypass.
