# Pocket Arcade

Small browser games with a shared home page. Plain static files, no bundler and no server. Everything works offline once the site has been opened.

Live: https://pocket-arcadee.vercel.app (Vercel project `pocket-arcade`).

## Layout

```
index.html, styles.css, app.js   Home page: builds a tile for every game in games/registry.json
shared/arcade.js                 Saving for all games: scores, progress, settings (browser localStorage)
games/registry.json              The list of games (title, tags, tile art, files to keep offline)
games/sky-ace/                   Sky Ace: 3D flight game (flight model, terrain, jet, HUD, controls)
vendor/three.min.js              The parts of three.js the games use (built from vendor/three-entry.js)
games/<id>/                      One folder per game, opened at /games/<id>/
sw.js                            Service worker: saves the home page and every game for offline play
manifest.webmanifest, icons/     Lets people install the arcade as an app
vercel.json, build.sh            Vercel settings: build.sh copies the site into public/ (no packages)
```

## Add a game

1. Make a folder `games/<id>/` with an `index.html`. Use absolute paths for shared things (`/shared/arcade.js`, `/manifest.webmanifest`).
2. Save scores with the shared helper so the home page shows them:
   ```js
   import { store, scores, registerOffline } from '/shared/arcade.js';
   scores.submit('<id>', finalScore);          // keeps a top-10 list, returns { best, isBest, rank }
   const save = store('<id>');                 // anything else: save.get(key, fallback), save.set(key, value)
   registerOffline();
   ```
3. Add an entry to `games/registry.json`: `id`, `title`, `tagline`, `description`, `path`, `accent`, `tags`, and `files` (every file the game needs, so it can be saved for offline use). For the tile art, give either `cover` (a 16:9 image) or `preview` (a module exporting `drawPreview(canvas)` that paints a still frame with the game's own renderer, like `games/dino-dash/preview.js`).
4. In `sw.js`, change `VERSION`, so returning players pick up the new files.
5. Deploy. The new tile appears on the home page by itself.

## Deploy

From this folder: `npx vercel deploy --prod` (link it to the `pocket-arcade` project the first time). Or push the folder to a GitHub repository and connect it to the project in the Vercel dashboard, so every push deploys.

The PNG icons in `icons/` are made from `app-icon.svg` and `maskable.svg`.

## Dino Dash

`games/dino-dash/`: `config.js` (tuning, biomes, skins), `world.js` (simulation), `dino.js` and `render.js` (all art, drawn in code), `audio.js` (sounds made with Web Audio), `main.js` (loop, input, menus). Add `?boxes` to the URL to see the hit boxes.

## Saved data

Saved data stays in the player's browser under `arcade:v1:*` keys. Nothing is sent anywhere. Players can wipe it with "Reset my scores" on the home page.

## Sky Ace

A 3D fighter-jet game built on three.js. `flight.js` is the flight model (standard atmosphere, lift and drag curves, thrust with altitude and Mach, fly-by-wire G and AoA limits, stall, G-induced blackout) and has no drawing code, so it can be tested on its own. `land.js` is the one height function used both for the terrain and for collisions. `config.js` holds the aircraft numbers and the three realism levels (Arcade, Pilot, Ace).

Controls: tilt (the phone as a control stick; iPhone asks for motion access the first time), touch (stick on the left, throttle on the right), keyboard, or a game controller.

`vendor/three.min.js` is a minified bundle of only the three.js parts in use. To rebuild it after a game needs more of three.js, add the names to `vendor/three-entry.js`, then run, with three@0.188.0 and esbuild@0.25.12 installed:

    npx esbuild vendor/three-entry.js --bundle --minify --format=esm --legal-comments=eof --outfile=vendor/three.min.js

## Timber

A calm 3D wooden block puzzle: 9 x 9 board, three pieces at a time, free rotation, no timer.

- `config.js`: shapes and how often they appear, scoring, scenes and when they arrive, animals, wood sets.
- `game.js`: the rules, with no drawing, saved as plain JSON after every move.
- `wood.js`: wood grain, the carved board, table planks and bevelled blocks, all generated.
- `sculpt.js`: the modelling kit that merges coloured parts into one mesh.
- `worlds.js`: the four places behind the table (porch, lake, autumn forest, night) and the soft-focus backdrop.
- `critters.js`: the fifteen animals, how they wake, travel and settle, and the album portraits.
- `stage.js`: table, tray, lights, blocks, chips and the camera that fits any screen.
- `audio.js`: every sound, synthesized. `main.js`: flow, controls and menus.

## Peekaboo Safari

Animals come through a door in your room; you turn around and photograph them. It uses the live camera with 3D drawn over it and the phone's motion sensors, so it works in iPhone and Android browsers without WebXR. With no camera it plays in a meadow; with no motion sensors you swipe.

- `config.js`: animals, how each behaves, modes, scoring. `actors.js`: the behaviours, written as step-by-step scripts.
- `look.js`: camera, motion sensors, swiping, zoom, and matching the light of the room.
- `scenery.js`: the door you can see through, hiding places, sparkles, paw prints, the meadow.
- `photo.js`: judging, taking, keeping (IndexedDB) and sharing photos. Nothing is uploaded.
- `audio.js`: sounds placed around the player. Animals, scenes and wood come from `games/timber`.
- `vercel.json` must keep `camera=(self)` in Permissions-Policy, or browsers refuse the camera.

### Sky Ace graphics

- `sky.js`: Rayleigh and Mie light scattering, shared by sky, land, sea and clouds. `terrain.js`: rock, snow, woodland and sea materials, and long mountain shadows.
- `clouds.js`: ray-marched 3D clouds and their shadows. `forest.js`: streamed trees. `particles.js`: GPU sparks, fire, smoke, spray.
- `post.js`: clouds laid into the scene, bloom, motion blur, colour grade.
- Graphics setting: Auto steps down (full, lighter clouds, flat clouds with no film effects) when frames are slow; Best and Smooth fix it.

### Sky Ace: Drone Hunt

- `hunt.js`: the rules, with no graphics: waves, seeker lock, homing missiles (proportional navigation), decoy flares, chains, clock and medals. All numbers to tune are in `HUNT`.
- `targets.js`: balloons, unmanned target drones, missiles and smoke. There are no people in this mode.

### Loud Bird

A voice-controlled platformer. Microphone and camera are used on the device only; `vercel.json` allows both for this site.

- `config.js`: levels written as short strings, movement, unlockable colours. `course.js`: turns those strings, or a seed (daily, party, endless), into a course.
- `run.js`: the rules, driven by one number from 0 to 1. No graphics, so a script can play it. `voice.js`: microphone to that number, and the voice check.
- `bird.js`: Pip and his plumage. `world.js`: islands, sea, sky, hazards. `replay.js`: the replay film, kept in memory until saved. `sound.js`: effects, kept above the voice band while listening.

### Monsoon Drift

An arcade racer on one 2.1 km circuit. Everything, including the car, is modelled in code; there are no downloaded models or textures.

- `config.js`: car, difficulty, weather and paints. `track.js`: the circuit and the land around it. `race.js`: driving, rivals, laps and drift points, with no graphics, so a script can race it.
- `light.js`: sun, two shadow maps (near and far), live reflection cube, screen reflections, water ripples. `post.js`: motion blur that leaves cars sharp, god rays, heat haze, bloom.
- `car.js`: body, clearcoat flake paint, wheels. `world.js` and `build.js`: road with parallax cracks and puddles, town, crowd, water, tunnel, translucent leaves, rain. `fx.js`: smoke, spray, sparks, flames.
- `input.js`: thumb and tilt together, keys, gamepad; steering speeds are in `FEELS` in `config.js`. `sound.js`: engine and effects. `still.jpg`: the arcade tile, a picture from the game.
- Graphics setting: Auto steps down when frames are slow; Best and Smooth fix it.

### Air Strings

An instrument played in the air, with the front camera. The picture is looked at on the phone and never sent.

- `hands.js` and `finder.js`: MediaPipe hand landmarks (in `/vendor/hands/`, served from this site, version 0.10.21 because it has no usage logging), run in a worker, then steadied with a one-euro filter. The finder is fetched on first play and kept in its own cache.
- `strings.js`: the strings and gestures (pull, flick, bend, move), with no graphics or sound, so a script can play it. `config.js`: sounds, moods, tunes, unlockable lights.
- `synth.js`: every instrument computed partial by partial, with the moving overtones of a flat sitar bridge, and a room with sympathetic strings. `audio.js`: plays them, plus the tanpura.
- `stage.js`: strings, hands, petals, evening palace; Pip is Loud Bird's `bird.js`. `film.js`: the replay.
- Without a camera it plays by touch.
