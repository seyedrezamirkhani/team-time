# Team Time product specification

## Purpose

Team Time is a live world clock for people who work across time zones. Keep it open in a separate browser window and glance at it to find a teammate's city and local time.

## Features

- The app opens on a world map with moving day and night shading. A highlighted pin marks each city in the roster.
- Every city has one live clock and can hold any number of teammates. Cities are grouped by their GeoNames ID, so two cities that share a time zone still get their own pins.
- Each city uses a matching colour on the map and its clock. Hovering over a pin or clock highlights both. Keyboard focus on a clock also highlights its pin.
- Names and the map appear by default. **Show names** and **Show map** are independent preferences. Turning off the map displays the compact city clocks without pin highlights.
- The reference clock starts in the browser’s local time zone. **Your time** and **UTC** change both the reference date and time, and the app remembers the selection.
- **Compare times** previews a date and time in the selected reference zone. Moving the slider or entering an exact time updates the map and city clocks together. The date control displays the browser’s preferred date format. City clocks indicate changes of calendar day. **Back to now** restores the live view.
- At comfortable window widths, labels sit near their pins. At narrow widths or when labels collide, the map stays visible and the city clocks and names appear in compact rows below it.
- **Edit team** supports adding, renaming, moving, and removing teammates. Search by city, region, or country. The search results include region and country to distinguish places with the same name.
- The first visit shows a labelled sample roster. Adding the first real teammate replaces the example. Removing all saved teammates displays a prompt to add someone.
- The app saves the roster and display preferences in the current browser. The first release is a personal dashboard with no account or backend.

## Technical design

| Area | Implementation |
| --- | --- |
| Interface | Preact, TypeScript, and CSS. Vite produces static files suitable for GitHub Pages. |
| Map | SVG drawn with `d3-geo` using the Natural Earth projection and World Atlas land outlines. The night shade is a hemisphere centred opposite the Sun's current position. |
| City data | A compact index derived from GeoNames `cities5000`, loaded when the editor opens and searched locally. The index covers cities in that dataset. |
| Data model | A teammate has an ID, display name, and selected city. Each selected city records its ID, name, country, region, coordinates, and IANA time-zone ID. |
| Time display | The map and city clocks use the same instant from the live clock or the comparison controls. `Intl.DateTimeFormat` formats the local hour and minute using each city's zone rules. The live clock refreshes at minute boundaries and when the window becomes visible or gains focus. |
| Persistence | Versioned `localStorage` keys for the roster and display settings. The roster stores selected city details so reopening it does not depend on loading the search index. |

## Release checks

1. Open in a fresh browser and verify that the sample shows three names sharing London's clock.
2. Build a roster with two people in one city and two cities in the same time zone. Verify that the map shows one pin for each distinct city.
3. Edit a name, move a teammate, remove a teammate, and reload. Verify that the saved roster survives.
4. Turn names off and reload. Turn names back on and verify their default on a fresh profile.
5. Open the editor with a keyboard, find and select a city, and close the editor with Escape.
6. Check a narrow window and a set of geographically close cities. Verify that each city clock and name remains legible.
7. Verify a half-hour time zone and a winter and summer timestamp. Check that the displayed minute refreshes after the tab returns to view.
8. Compare a date and time across time zones, including a clock change and a city on another date, then return to the live clock.
9. Build and serve under a repository subpath. Verify that the map and city search load there.
