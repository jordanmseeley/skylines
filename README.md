# Skylines

**[Open the interactive atlas](https://jordanmseeley.github.io/skylines/)** · [Denver Union Station](https://jordanmseeley.github.io/skylines/?city=den&view=den1) · [Shibuya Crossing](https://jordanmseeley.github.io/skylines/?city=tyo&view=tyo1) · [Prague](https://jordanmseeley.github.io/skylines/?city=prg)

[![Denver Union Station after dark](assets/views/den1/src-0-88a0a210ace5.webp)](https://jordanmseeley.github.io/skylines/)

A window into 37 cities through 83 illustrated viewpoints. Start in Denver, open the city name and pick Tokyo on the globe. The flight follows a great-circle route across the current day and night boundary. On arrival, the clock follows Tokyo.

## Explore

- Press **V** to choose a camera or set a rotation interval. Each city remembers the last camera you used during the session.
- Press **L** to reveal mapped landmarks. Click one for its story or use the bracket keys to browse.
- Switch between live local conditions and manual light, month and weather controls. Explore Denver’s history from its original skyline.
- Open the atlas to start a Live tour. Choose **Instant** to skip flights.

## How the viewer works

The clock, solar position and local weather drive a simulated scene. The artwork is AI-generated, and the views, landmark boundaries and historical scenes are illustrative. This is not a webcam feed. Weather comes from [Open-Meteo](https://open-meteo.com/) and can be unavailable offline. Local clock and manual controls work independently.

The original viewer embedded over 225 MiB in one file. This version separates the browser code and scene data from 444 images. Denver’s four base frames total about 2.7 MiB. Seasonal overlays, precipitation, thumbnails and the globe load as needed. Choosing another city starts loading its frames during the flight.

| Component | Responsibility |
| --- | --- |
| [Scene](src/scene.js) and [viewpoints](src/viewpoints.js) | Image decoding, lighting, camera drift, interactive windows |
| [Atlas](src/atlas.js) and [geometry](src/geometry.js) | Sunlit globe, route interpolation and tours |
| [Live](src/live.js), [weather](src/weather.js) and [seasons](src/seasons.js) | Local time, weather cache, climate effects and seasonal color |
| [Explorer](src/explorer.js) and [history](src/history.js) | Landmark profiles and Denver reconstructions |
| [Data](data) and [assets](assets) | City metadata, camera definitions and fingerprinted artwork |

## Run locally

Use Node.js 22 or newer. The build uses only Node’s standard library.

```sh
npm test
npm start
```

Open [localhost:4173](http://localhost:4173/). Run `npm run build` to generate the static site in `dist/`. Run `npm run standalone` to generate `release/Skylines.html` for offline viewing. Both targets share one source tree. Scripts are bundled in dependency order inside a shared closure by [the build script](scripts/build.mjs).

## Deploy

GitHub Actions checks the scene catalog, image hashes, size budgets, links and route math. Successful builds on main deploy to GitHub Pages. Forks can use any static host with the same build command and output folder. All paths are relative.

## Credits and license

Created by Jordan Seeley with AI-assisted development and artwork. Distributed under the [MIT License](LICENSE). Weather data by [Open-Meteo](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The viewer translates forecast fields into visual effects. If hosting a copy, review the provider’s [API terms](https://open-meteo.com/en/terms).
