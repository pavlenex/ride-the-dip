# Contributing to Ride the Dip

Bring your AI agent or ride solo. Pick one improvement, test it on the trail and open a pull request. Tell us what changed and how to try it. A short clip helps with physics or graphics changes.

Good places to start include smoother landings, clearer obstacle warnings and faster mobile rendering. The [player guide](GUIDE.md) covers controls, scoring and terrain. Keep the chart and course elevations in sync. The static game should still work offline.

## Build and test

Use Node.js 24 and npm at the repository root. The browser test uses an installed Google Chrome. It exercises a simulated custom domain, a GitHub project URL and a local file without posting or sending scores.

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

## Hosting a fork

Open [docs/index.html](docs/index.html) to play locally. To host a fork on GitHub Pages, remove the upstream [docs/CNAME](docs/CNAME) or replace its contents with a domain you control before enabling Pages. Publish from `main` and `/docs`. Keep `.nojekyll` in place. See [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

The static version saves scores on the device and opens an editable X share draft. Review the [asset credits](CREDITS.md) before redistributing the build. Use the [security policy](SECURITY.md) for private reports.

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
