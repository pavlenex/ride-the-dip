# Ride the Dip

Ride the last 24 hours of Bitcoin’s price chart on a downhill bike. Collect BTC, dodge the day’s mining blocks and beat the clock.

**Play locally** by opening [docs/index.html](docs/index.html) in a browser with WebGL 2. The HTML includes the game, portraits, fonts and a saved course. You can ride without an internet connection. Live refresh and posting a score to X require a connection.

## GitHub Pages

This repository ships a complete static site in [docs/](docs). No build step, server, API key or custom domain is needed on the host.

1. Push the repository to GitHub with `main` as the default branch.
2. Open **Settings → Pages → Build and deployment**.
3. Select **Deploy from a branch**, choose **main** and **/docs**, then save.
4. Visit the URL GitHub displays after publishing. Test a ride, then open the share draft and check that it contains your project path.

The publishing directory contains only `index.html` and `.nojekyll`. Keep the whole directory intact. The [GitHub Pages guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) covers source selection. Check the [release security review](security_best_practices_report.md) before publishing.

| Capability | GitHub Pages | Optional Node service |
| --- | --- | --- |
| Live BTC prices, pool names and saved terrain | Yes | Yes |
| Scores, custom photos and optional handles saved on this device | Yes | Yes |
| Editable X share draft | Yes | Yes |
| Shared leaderboard | Local rankings only | SQLite |
| Verified X handles | Self-reported handles only | With server credentials |

The three pedestrians and the spectator are satirical characters. This repository and its compiled game contain the four supplied images. Confirm that you can distribute them before making the site or repository public. Changing a portrait in a browser affects only that browser. To change the release, update the files in `faces/` and the geometry in `cast.js`, rebuild and test.

## Ride

- The cyclist follows the chart automatically. The reduced motion setting on your device keeps it still. Move across the chart to inspect prices and nearby blocks. Choose Start Ride or press Space to see the chart become the course. Enter skips the preview.
- The menu beside the trophy contains distance, total descent, block count, controls, course data, sound, fullscreen and refresh. The trophy opens the scoreboard.
- The upper-right Controls panel opens at the countdown and folds away after 12 seconds. Tap Controls at any time to open or close it.
- Use A/D or left/right to steer. W or Up boosts. S or Down brakes.
- Jump with Space. Press X or tap Jump again early in the air for a backflip. A late flip can cause a wipeout.
- Yellow Lightning strips trigger turbo. Wooden ramps launch you over blocks. Crashes cost time.
- Esc or P pauses. R restarts. M toggles sound. F toggles fullscreen. Touch controls appear on small screens and touch devices.
- Finish to save your score on this device. Add your X handle if desired. Share on X opens an editable draft. You decide whether to post.
- The scoreboard shows up to 50 runs across all courses, ranked by points with faster time as the tiebreaker. Each course also has a personal best time. Browser storage may be temporary or restricted for local files. Keep using the same file, browser and profile for your records.

## Character faces

The default cast uses the four supplied photos. Christine Lagarde, Peter Schiff and Jamie Dimon cross the course as satirical characters. Dorian Nakamoto offers the energy drink once per ride. The game loads all four photos from the standalone HTML, even offline.

Choose Character faces in the Ride menu to replace a portrait with a local JPG, PNG or WebP. Drag the image or use the arrow keys to position it, adjust the zoom and select Use Face. With a custom photo, the character’s role appears in place of the default name. Reset brings back the built-in photo and name. The browser keeps a 256 × 256 crop of each replacement where local storage is available. The game never sends these images to the scoreboard or X.

## Trail guide

| Encounter | What to do |
| --- | --- |
| Gold Bitcoin | Collect for 100 points and extra fuel. |
| Red ETH, SOL, XRP or LTC | Dodge or jump. Contact costs 100 points. |
| Christine Lagarde, Peter Schiff or Jamie Dimon | Check the crossing direction, steer around the pedestrian or jump. Contact costs 250 points. |
| Purple mining block | Pass for 50 points or hop directly over it for 200. A collision causes a wipeout. |
| Lightning bolts | Ride across the strip for a short turbo boost. |
| Dorian Nakamoto | Ride close to the outstretched can once per course. It fills the tank and gives up to five seconds of super boost. Braking overrides the boost and a wipeout ends it. |
| Quantum Hand | When the pink target locks, steer out of the circle or time a jump. Escape for 500 points. A catch slows you down. |

Altcoins and pedestrians only affect points. The total cannot fall below zero. The finish screen shows the actual points lost, and the scoreboard and X share use the net score.

The Quantum Hand appears once near the largest dollar drop from a previous high to a later low. It tracks the rider for 1.25 seconds, locks onto the lane, then grabs 1.4 seconds later. The warning starts early on dips close to the finish. A chart with no downward movement has no encounter.

## Data and movement

The game fetches rolling BTC/USD candles at five-minute intervals from Coinbase Exchange, with Kraken as a fallback. It includes the current candle. Endpoints can be approximate by a few minutes. It pages through mempool.space block data and reuses matching cached blocks. Pool names follow mempool.space attribution. An unknown miner is labeled Unknown.

Every one of the 289 five-minute chart readings sets a point on the 3D elevation profile, including the start and finish. The map keeps those points at the chart's screen coordinates as the terrain appears. The game chooses one meters-per-dollar scale for the entire day, based on the day's range and total price movement. Each price difference then has the same vertical scale. A flat price makes a level stretch, a loss makes a descent and a gain makes a climb. A rising day can finish above its start.

Steeper price changes get more horizontal distance so the bike can ride the entire vertical change. Monotone interpolation connects adjacent elevations without rounding off peaks or filling in troughs. The horizontal bends use a separate smoothed series. The in-game BTC chart follows the original timestamps and shows the grade in degrees. Distance measures the 3D centerline, and total descent adds every downhill segment. Auto-pedaling keeps the rider moving on climbs.

Block heights set lane positions. Blocks appear in height order with enough space to dodge. The preview samples the obstacles. Course data lists all of them.

The game refreshes at the menu and freezes a course when the ride starts. The chart shows whether the course is live or saved. A refresh must validate both feeds before replacing the previous snapshot. The menu shows the snapshot timestamp in UTC. A saved course remains playable if the feeds fail.

## Weather

The difference between the first and final prices on the 24-hour chart sets the weather for the entire run. The game uses the percentage change before rounding it for display. The start screen shows the conditions next to that percentage.

| BTC/USD over 24 hours | Trail conditions |
| --- | --- |
| Below −2% | Rain, damp dirt, puddles, tire spray and mist |
| −2% through 0%, inclusive | Dry and overcast |
| Above 0% | Sunshine, blue skies and stronger shadows |

Weather changes the scenery and lighting. Handling, scoring and obstacles stay the same. Rain uses a single instanced draw call, and its motion pauses with the game.

## Simulation

On level ground the target speeds are 32 m/s while cruising, 47 m/s on turbo and 64 m/s with the energy drink. The simulation runs at 120 Hz. Rendering interpolates between simulation steps. The crank spins up to 96 rpm, coasts during jumps, and a damped suspension absorbs landings.

The trail is built ahead of the rider in sections of 80 meters, starting during the preview. The game reuses geometry buffers and skips distant terrain based on the weather. The opening chart stays on a separate canvas while the rider pedals along it.

## Build and test

Use Node.js 24 and npm at the repository root. The browser test uses an installed Google Chrome. It exercises a simulated GitHub project URL and a local file without posting or sending scores.

    npm ci --ignore-scripts
    npm run build
    npm run check
    npm run test:browser
    npm audit --audit-level=high

Commit the regenerated `docs/index.html` with source changes. The read-only workflow in `.github/workflows/checks.yml` checks the committed page against a fresh build. It runs the game, release, server and browser tests. The workflow has no publishing credentials. Enable required checks on pull requests in the GitHub repository if you want to block merges on failures.

- `npm test` covers steering, jumps, cadence, weather, exact elevation, pickups, penalties and the Quantum Hand.
- `npm run test:release` checks the static artifact, hashes, share links, malformed data, price fallback and cached block history.
- `npm run test:server` uses in-memory databases on localhost ports 48812 and 48813. It tests guest registration, simulated X login, origin checks, payload limits and duplicate scores.
- `npm run test:browser` checks launch, offline fallback, desktop and touch controls, menu, scoreboard, graphics recovery when supported, and browser policy violations.
- `npm run check` verifies build reproducibility and runs all tests except the separate Chrome check.

For a rollback, revert the release commit including its generated page, run the checks and publish that revision. If changing the fallback snapshot, update the fixture expectations in the simulation and browser tests.

## Optional shared board

Run the following command, then open http://127.0.0.1:4173 in a browser. Restart the process after rebuilding because it holds the page in memory.

    npm start

The bundled server uses SQLite. The default mode accepts self-reported handles. Riders choose Register score to add an entry. The server sets an explicit marker on the HTML it serves to enable the shared board. The static game never probes the API.

To serve multiple players, put the Node service behind HTTPS at the root of your domain. Preserve the original Host header when proxying. Configure PUBLIC_ORIGIN with the HTTPS origin and no trailing slash. HOST and PORT default to 127.0.0.1 and 4173. Set SCORE_DB to a persistent writable SQLite path. Run a single server process. Sessions are held in memory. Request limits use the direct socket address. Configure client-specific limits at the reverse proxy and account for the shared upstream quota. Keep the database outside the published directory and set backups and retention for your deployment.

For X account verification, configure a confidential web app with OAuth 2.0 in the X developer console. Set its callback to PUBLIC_ORIGIN followed by /ride-api/callback. Supply X_CLIENT_ID and X_CLIENT_SECRET only in the server environment, then restart the service. Keep secrets out of the HTML and source archive.

The login uses authorization code flow with PKCE and the tweet.read and users.read scopes. The server reads the username from /2/users/me and discards the access token. The session lasts an hour. The rider explicitly registers after connecting. In this mode the board uses the returned handle and displays entries from signed-in accounts only. The local board still works independently.

Public entries include the handle, points, time and course timestamp. The server checks input ranges and rejects duplicate run IDs. Scores are reported by the browser. Treat results as casual rankings. A competitive event would need authoritative run validation. Review privacy, retention and rate limits before operating a public service.

- [X sign-in documentation](https://docs.x.com/fundamentals/authentication/oauth-2-0/user-access-token)
- [X Web Intents](https://docs.x.com/x-for-websites/web-intents/overview)

## Source

- main.js handles menus and transitions. profile.js draws the opening chart. scores.js handles local scores, sharing and server integration. score-data.js validates records and builds project links.
- feeds.js validates each snapshot. course.js and course.json load, cache and shape course data.
- preview.js builds the miniature. geo.js provides shared procedural meshes.
- world.js, rider.js and items.js render the course, bike, rider and obstacles.
- hazards.js controls placement, penalties and the Quantum Hand timer. hazard-art.js draws the pedestrians, altcoins, Lightning lanes and spectator. quantum.js animates the hand and its target.
- cast.js and faces/ supply the built-in portraits and their outlines. portraits.js handles local replacements, cropping and storage.
- physics.js runs the simulation. ride.js handles input, cameras and the HUD.
- audio.js generates sound in Web Audio. page.html and style.css define the interface.
- server.mjs is the optional score and sign-in service.

The standalone HTML includes license texts for Three.js, Anton, Archivo Black and Inter.
