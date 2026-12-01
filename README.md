# Travelator

A tool for creating travel montage videos.

Turn a trip into a vertical travel reel, right in the browser: **https://adarshnair.in/travelator/**

There are two ways to start:

**From your photos.** Press **From your photos** (or drop a whole trip's photos and videos on the page). Travelator reads the place and time your phone saved in each photo and video, groups them into stops in the order you took them, names each place, and puts up to four photos and clips on each stop. A single photo taken between two places becomes a photo on the way. Then review the trip:

- Files with no saved location wait in a strip at the top: drag them onto a stop, or tap one to choose where it goes.
- Tap any photo or clip to move it to another stop (a full stop swaps one back), show it on the way, use it as the stop's cover, or delete it.
- When a stop has more than four, **Swap** picks which four the reel uses.
- Change how you travelled between two stops from the chip between them, and add a place you missed with **Add a place in between**.

**Plan it yourself.** Search each place (suggestions appear as you type, favouring places near your latest stop) or tap it on the map, pick how you got there (flight, train, car, bike, bus or ferry), then drop photos and clips on each stop. Up to 30 stops, and up to three photos on the way for each leg.

Press **Make my reel** to watch it and pick a map style (Minimal, Black & white, Comic, Manga, Vintage atlas or Midnight), then save the video (MP4, or WebM where MP4 isn't supported). Clips play without sound for up to 4 seconds each.

## How it works

- **Editor:** React with Tailwind, Leaflet with OpenStreetMap tiles, Photon for suggestions while typing, and Nominatim for the full search and for naming clicked places (a click on a landmark is named after the landmark).
- **Routes:** car, bike and bus legs follow real roads from the public OSRM server; train legs follow the same corridor, smoothed into long sweeps. If routing fails, a curve that stays on land is drawn instead, or a path found over the land on the world map, so routes don't cross the sea. Ferry legs do the opposite: a gentle curve that stays on water, or a path found over the sea when the coast is in the way. Flights fly an arc.
- **Reel:** a [Remotion](https://www.remotion.dev) composition at 1080×1920, 30 fps. Roads wind, flights follow an arc, trains run on a track and ferries sail a sea lane, all drawn on a world map from `world-atlas`.
- **Export:** `@remotion/web-renderer` encodes the video in the browser; clips are drawn with `@remotion/media`.

| File | What it holds |
| --- | --- |
| `src/travel/TravelEditorPage.jsx` | The screens and moving between them (`#/`, `#/plan`, `#/reel`) |
| `src/travel/StartPage.jsx` | Start page with the two ways to begin |
| `src/travel/ReadingView.jsx` | Progress while a dropped trip is read |
| `src/travel/Planner.jsx` | Reviewing and planning stops, with the map |
| `src/travel/ReelView.jsx` | Player, map styles and export |
| `src/travel/useTrip.js` | The trip: stops, photos and clips, moving them, building a trip from files |
| `src/travel/media.js` | Reading photos and clips: size, stills, length |
| `src/travel/videoMeta.js` | Location and time from MP4/MOV files |
| `src/travel/TravelReel.jsx` | The video composition |
| `src/travel/geo.js` | Map camera, timeline and route curves |
| `src/travel/geocode.js` | Place search, suggestions while typing and reverse lookup |
| `src/travel/routes.js` | Routes for every leg but flights: over land, or over water for ferries |
| `src/travel/themes.js` | Map styles: map colours and textures, panel looks |
| `src/travel/photoTrip.js` | Photo location and time, and grouping photos and clips into stops |
| `src/travel/ui/` | Logo, steps, place search, vehicle icons, photo menu |
| `src/travel/world.js` | Loads the world map |

## Develop

```sh
npm install
npm run dev     # http://localhost:5173
npm run lint
npm run build
```

The app is built for the `/travelator/` folder (`base` in `vite.config.js`). It goes live through the travel blog: the blog's deploy workflow in [adarshnair01/travel](https://github.com/adarshnair01/travel) checks out this repo, builds it and publishes it at adarshnair.in/travelator/. The blog rebuilds every day at 00:15 UTC, so a push here is live by the next day; run the blog's "Deploy site" workflow to publish sooner.

Pushes and pull requests here run lint and build (`.github/workflows/check.yml`).

Map data © OpenStreetMap contributors. Country shapes from Natural Earth.
