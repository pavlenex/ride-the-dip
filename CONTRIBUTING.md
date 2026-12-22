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

Commit your source changes. Git ignores the generated site in `docs/`. Keep the tracked social card and hosting files. Open `docs/offline.html` to play without a server. To preview the split build, serve `docs/` over HTTP. Run `npm run build` again after edits.

The Pages build loads the menu first, then requests the 3D modules. Content hashes let browsers reuse unchanged scripts, fonts and portraits between releases. The self-contained [offline download](https://ridethedip.com/offline.html) includes all game assets and disables public score submissions.

- `npm test` covers steering, jumps, cadence, weather, exact elevation, pickups, penalties and the Quantum Hand.
- `npm run test:release` checks the static artifact, hashes, share links, malformed data, price fallback and cached block history.
- `npm run test:server` uses in-memory databases on localhost ports 48812 and 48813. It tests guest registration, simulated X login, origin checks, payload limits and duplicate scores.
- `npm run test:worker` exercises the leaderboard SQL, retries and request validation locally.
- `npm run test:browser` checks cross-browser score persistence, launch, offline fallback, desktop and touch controls, menu, scoreboard, graphics recovery when supported, and browser policy violations.
- `npm run check` verifies build reproducibility and runs all tests except the separate Chrome check.

If changing the fallback snapshot, update the fixture expectations in the simulation and browser tests.

## GitHub Pages

In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the [publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Set the [custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) there if needed. Forks can use their default Pages URL. GitHub ignores repository CNAME files for this publishing method.

[Game checks](.github/workflows/checks.yml) builds and tests every pull request, including Dependabot updates. A push to `main` repeats the checks, uploads the tested `docs/` folder and deploys it with a separate job. Only this job has permission to publish. To redeploy, choose **Actions → Game checks → Run workflow** on `main`. To roll back, revert the change on `main` and let the same checks run.

Follow the [Worker and D1 setup](worker/README.md) to connect the shared leaderboard. The site stays playable without a score server and clearly marks the leaderboard unavailable. Review the [asset credits](CREDITS.md) before redistributing the build. Use the [security policy](SECURITY.md) for private reports.

## Optional self-hosted Node server

Run the following command, then open http://127.0.0.1:4173 in a browser. Restart the process after rebuilding because it holds the page in memory.

    npm start

The bundled server uses SQLite. The default mode accepts self-reported handles. Riders choose Register score to add an entry. The server sets an explicit marker on the HTML it serves to enable the shared board. The Pages build uses the configured Worker origin. This Node service provides a separate self-hosting option.

To serve multiple players, put the Node service behind HTTPS at the root of your domain. Preserve the original Host header when proxying. Configure PUBLIC_ORIGIN with the HTTPS origin and no trailing slash. HOST and PORT default to 127.0.0.1 and 4173. Set SCORE_DB to a persistent writable SQLite path. Run a single server process. Sessions are held in memory. Request limits use the direct socket address. Configure client-specific limits at the reverse proxy and account for the shared upstream quota. Keep the database outside the published directory and set backups and retention for your deployment.

For X account verification, configure a confidential web app with OAuth 2.0 in the X developer console. Set its callback to PUBLIC_ORIGIN followed by /ride-api/callback. Supply X_CLIENT_ID and X_CLIENT_SECRET only in the server environment, then restart the service. Keep secrets out of the HTML and source archive.

The login uses authorization code flow with PKCE and the tweet.read and users.read scopes. The server reads the username from /2/users/me and discards the access token. The session lasts an hour. The rider explicitly registers after connecting. In this mode the board uses the returned handle and displays entries from signed-in accounts only. The local board still works independently.

Public entries include the handle, points, time and course timestamp. The server uses the same score arithmetic and age limits as the Worker. The self-hosted server accepts locally generated courses and omits the Worker's signed start and optional replay. Scores are reported by the browser. Treat results as casual rankings. A competitive event would need authoritative run validation. Review privacy, retention and rate limits before operating a public service.

- [X sign-in documentation](https://docs.x.com/fundamentals/authentication/oauth-2-0/user-access-token)
- [X Web Intents](https://docs.x.com/x-for-websites/web-intents/overview)

## Source

- main.js handles menus and transitions. profile.js draws the opening chart. scores.js handles automatic submissions, public rankings and X sharing. score-data.js validates records and builds project links.
- feeds.js validates each snapshot. course.js and course.json load, cache and shape course data.
- preview.js builds the miniature. geo.js provides shared procedural meshes.
- world.js, rider.js and items.js render the course, bike, rider and obstacles.
- hazards.js controls placement, penalties and the Quantum Hand timer. hazard-art.js draws the pedestrians, altcoins, Lightning lanes and spectator. quantum.js animates the hand and its target.
- cast.js and faces/ supply the built-in portraits and their outlines. portraits.js prepares the bundled photos for rendering.
- physics.js runs the simulation. ride.js handles input, cameras and the HUD.
- audio.js generates sound in Web Audio. page.html and style.css define the interface.
- worker/index.js serves the global leaderboard. server.mjs is the alternative Node service with optional X sign-in.

The standalone HTML includes license texts for Three.js, Anton, Archivo Black and Inter.
