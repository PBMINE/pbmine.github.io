# pbmine — PB System 7.0 Desktop

A no-dependency, System 7-inspired personal desktop built with HTML, CSS, and vanilla JavaScript.

## Run it

Open `index.html` in a modern browser, or serve this directory with any static web server.

## Finder and desktop

- PB, File, Edit, View, and Special menus.
- Macintosh HD Finder-style window with launchable items.
- Desktop icons select with one click and open with a double-click.
- Drag windows with a mouse, pen, or touch pointer.
- Close windows, zoom/unzoom them with the title-bar box, or double-click a title bar.
- Arrange desktop icons by name, hide/show icons, and close the front/all windows.
- A simulated Sleep screen with a Wake Up action.

## Included desk accessories and controls

- **SimpleText:** editable plain-text note saved in this browser's local storage. Notes are not uploaded to a server.
- **Calculator:** basic arithmetic, percent, sign toggle, decimal input, and keyboard support.
- **Control Panels:** four desktop colors/patterns, 12/24-hour clock preference, reduced-motion preference, and desktop icon visibility.
- **Date & Time:** live local clock and date.
- **Trash:** simulated empty Trash action. It never deletes files from the user's device.
- **About This System:** project information, annual AI capability test notice, and AI test lineage.

## Preferences and privacy

The desktop uses local storage for the SimpleText note and a few preferences (wallpaper, clock format, reduced motion, and icon visibility). These values remain in the browser profile on the current device. The page has no analytics, external libraries, remote fonts, or network-backed features.

## Configure the project link

In `script.js`, find `const projectUrl = "";` in the View Project handler and replace the empty string with the public URL for The Overgrown. The button will then open that URL in a new tab.

## Annual AI capability test

The About This System window explains that this page is part of a recurring AI capability test, intended to be conducted at least once every year to evaluate AI performance and track changes over time.

## AI test lineage

- **8 January 2026:** the original retro-styled page commit (`cc79162`), identified in the project's test history as the GPT-5.2-era predecessor. The commit added 837 lines in `ai-slop/main.html`.
- **14 December 2026:** GPT-6-era modernization of the original page into separate HTML, CSS, and JavaScript files.
- **At least annually:** future AI generations are intended to revisit the project and compare code quality, reasoning, reliability, and implementation.

The model labels are project-history annotations; GitHub commit metadata does not independently identify the exact model used.
