# project-website Specification

## Purpose
Defines the plugin's public website: its pages, where their statements come from, how it looks, the checks its build runs, and when and where it is deployed.

## Requirements

### Requirement: Landing page
The site SHALL have a landing page at `/` that says what the plugin does, shows its context menu, and gives the install steps. A link to the install steps SHALL come before the screenshot.

#### Scenario: Visitor opens the landing page
- **WHEN** a visitor opens `/`
- **THEN** the page says that a right-click on a link in Tabby lists the browsers that can open it, shows the menu screenshot with a text alternative, and has the install steps

#### Scenario: Visitor on Windows
- **WHEN** a visitor reads the install steps
- **THEN** they include setting **Settings → Terminal → Right click** to **Context menu** on Windows, and why

### Requirement: Browser profile page
The site SHALL have a how-to page at `/open-terminal-links-browser-profile/` about opening a terminal link in a specific browser profile. Its first paragraph SHALL answer the question, and the page SHALL link to the install steps on `/`.

#### Scenario: Visitor arrives from a search about profiles
- **WHEN** a visitor opens `/open-terminal-links-browser-profile/`
- **THEN** the first paragraph says that the plugin can list a browser with a chosen profile as its own menu entry, and the steps show the program and arguments to enter

### Requirement: Profile commands were tried
The profile page SHALL give a program and arguments only for combinations of browser and system that were tried with the plugin and recorded in `doc/TESTING.md`. It SHALL name the combinations that were tried.

#### Scenario: Combination that was not tried
- **WHEN** a browser's profile arguments were not tried on a system
- **THEN** the page gives no command for that browser on that system

### Requirement: Page metadata
Each page SHALL have exactly one `h1`, its own title and meta description, and a canonical URL under `https://tabby-browser-picker.dariomarcelino.com/`. The site SHALL have a 404 page that search engines are told not to index.

#### Scenario: Unknown address
- **WHEN** a visitor opens an address the site doesn't have
- **THEN** they get the site's 404 page, with links to both pages

### Requirement: Navigation
The header of every page SHALL link to both pages, the source and the npm package, and SHALL mark the current page. A **Tabby Plugins** menu SHALL link to the sites of the maintainer's other Tabby plugins, and SHALL work with the keyboard.

#### Scenario: Opening the menu with the keyboard
- **WHEN** a visitor moves the focus to **Tabby Plugins** and presses Enter
- **THEN** the menu opens and its links can be reached with Tab

### Requirement: Statements match the documentation
The site's statements about the plugin SHALL match `README.md`, and SHALL NOT claim more testing than `doc/TESTING.md` records. A change to user-visible behaviour SHALL update the site in the same change.

#### Scenario: Supported systems
- **WHEN** the landing page names the systems the plugin works on
- **THEN** it names the same systems as the README, and makes no statement about testing

#### Scenario: Label on the site
- **WHEN** the site names a menu entry or a setting
- **THEN** the README names it with the same words

### Requirement: No plugin version on the site
The site SHALL NOT state the plugin's version number, because the version is written only in `package.json`.

#### Scenario: New release
- **WHEN** a new version of the plugin is published
- **THEN** no page of the site is out of date because of the version number

### Requirement: Look and scripts
The site SHALL use the layout, fonts, colours and header style of dariomarcelino.com, and SHALL follow the visitor's light or dark setting. Pages SHALL NOT run JavaScript. JSON-LD blocks are data and are allowed.

#### Scenario: No scripts
- **WHEN** a built page is inspected
- **THEN** its only `<script>` elements have `type="application/ld+json"`, and it has no inline event handlers

#### Scenario: Phone-width screen
- **WHEN** a page is opened on a screen 360 CSS pixels wide
- **THEN** the page does not scroll sideways. Only code blocks and tables may

### Requirement: Structured data matches the page
The landing page SHALL carry `SoftwareApplication` JSON-LD for the plugin. Each page with a FAQ SHALL carry `FAQPage` JSON-LD with the questions and answers the page shows.

#### Scenario: FAQ data
- **WHEN** a page with a FAQ is built
- **THEN** its `FAQPage` JSON-LD lists the same questions, in the same order, as the visible FAQ

### Requirement: Build fails on a broken page
The site build SHALL fail, naming the page and the problem, if a page links to a file or `#fragment` the site doesn't have, or has an empty or repeated `id`. It SHALL then leave no output behind.

#### Scenario: Link to a missing page
- **WHEN** a page links to `/missing/`
- **THEN** the build exits with an error naming that page and `/missing/`, and the output folder does not exist

#### Scenario: Output folder with other files
- **WHEN** the build is pointed at a folder that holds something other than an earlier build
- **THEN** it exits with an error and leaves the folder as it was

### Requirement: Search engine files
The build SHALL write a `sitemap.xml` with the canonical URL of every page except the 404 page, and a `robots.txt` that allows crawling and names the sitemap.

#### Scenario: Sitemap
- **WHEN** the site is built
- **THEN** `sitemap.xml` lists the landing page and the browser profile page, and nothing else

### Requirement: Own domain over HTTPS
The site SHALL be served at `https://tabby-browser-picker.dariomarcelino.com/` with HTTPS enforced.

#### Scenario: Plain HTTP request
- **WHEN** a visitor opens `http://tabby-browser-picker.dariomarcelino.com/`
- **THEN** they are redirected to the `https://` address, and the page loads

### Requirement: Deployed from main
A push to `main` that changes the site, its screenshot or its workflow SHALL build and deploy the site, and the maintainer SHALL be able to deploy by hand. Pull requests SHALL NOT deploy it. Their CI checks SHALL build it on Linux, macOS and Windows.

#### Scenario: Pull request breaks a link
- **WHEN** a pull request makes a page link to a file the site doesn't have
- **THEN** the CI checks on that pull request fail, and nothing is deployed
