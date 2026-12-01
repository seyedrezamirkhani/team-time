# Team Time

Team Time is a world clock for your teammates. Keep the map open beside your work to see who's in each city and what time it is there.

[Try Team Time](https://seyedrezamirkhani.github.io/team-time/)

![Team Time comparing 09:00 in San Francisco across five sample cities, with Sydney marked as the next day](docs/team-time.png)

Open **Edit team**, enter a name, and choose a city. Adding your first teammate replaces the sample team. Teammates in the same city share a pin and a clock. **Show names** and **Show map** are on by default. Turn off **Show map** for a compact clock-only view. The reference clock shows your local date and time by default. Choose **UTC** to switch the reference. With the map visible, hover over a clock or its pin to highlight both. Your roster and display choices are saved in your browser.

Choose **Compare times** to preview another moment. Pick a date, enter an exact time, or move the slider. The city clocks and day–night shading update together, and city clocks show when the date differs from the reference. Select **Back to now** to resume the live clock.

[Product specification](SPEC.md)

## Run locally

Install Node.js 22.12+ or 24 LTS, then run:

```sh
npm ci
npm run dev
```

Use the URL Vite prints. To check TypeScript and build the production site:

```sh
npm run build
npm run preview
```

The build output is in `dist/`.

## Publish on GitHub Pages

1. Push the project to the `main` branch of a public GitHub repository.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions → Deploy to GitHub Pages** and run the workflow if the initial push preceded the Pages setup. Future pushes to `main` deploy automatically.

The deployment job reports the live URL. For a project repository, it will normally be `https://<owner>.github.io/<repo>/`.

## Privacy

Team Time saves teammate names, cities, and display preferences in your browser. City searches run in your browser using a bundled dataset. Clearing this site's data from your browser removes the saved roster and preferences.

GitHub Pages logs visitors' IP addresses for security. [GitHub Pages data collection](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection)

## Data and licensing

The app code is available under the [MIT License](LICENSE). [GeoNames](https://www.geonames.org/) provides the city data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled `public/cities.json` is a modified extract of `cities5000`, `countryInfo.txt`, and `admin1CodesASCII.txt`. The generation script keeps the fields needed by the picker and rounds coordinates to four decimal places. To regenerate it using Python 3, run `npm run data:cities`.

The land outline comes from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) via [World Atlas](https://github.com/topojson/world-atlas). DM Sans and IBM Plex Mono are distributed under the SIL Open Font License. Their notices ship under `licenses/`.
