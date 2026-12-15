# Security policy

## Supported versions

Only the latest release of `tabby-browser-picker` on npm gets security fixes.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: open the [Security tab](https://github.com/dmarcelino/tabby-browser-picker/security) and choose **Report a vulnerability**, or go straight to [the advisory form](https://github.com/dmarcelino/tabby-browser-picker/security/advisories/new). Please don't open a public issue for a security problem.

Include the plugin and Tabby versions, your OS, the browser involved, and steps to reproduce.

## Scope

This policy covers the plugin's own code in this repository and the package published to npm. The plugin takes links from terminal output, which can come from a remote machine, and starts programs on the computer where Tabby runs. Reports about any of these are especially welcome:

- a link from terminal output that starts a program other than the chosen browser, or that reaches the browser as more than one argument
- a link that is not `http:` or `https:` being opened
- browser detection running or trusting something it should not, for example through registry values, `.desktop` files or an application's `Info.plist`
- the settings of an added browser leading to a command other than the one configured

Report problems in Tabby itself, in xterm.js, in the browsers, or in Angular, RxJS or other packages that Tabby provides, to those projects.

## What to expect

This is a small project maintained in spare time. Reports are handled on a best-effort basis, without a guaranteed response time. You'll hear back on the advisory, and confirmed issues are fixed in a new release and disclosed in a GitHub security advisory.
