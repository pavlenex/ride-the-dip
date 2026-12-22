# Ride the Dip player guide

**Play locally** by following the [build steps](CONTRIBUTING.md#build-and-test) and opening `docs/offline.html` in a browser with WebGL 2. The HTML includes the game, portraits, fonts and a saved course. You can ride without an internet connection. Live refresh and posting a score to X require a connection.

## Ride

- The cyclist follows the chart automatically. The reduced motion setting on your device keeps it still. Move across the chart to inspect prices and nearby blocks. Choose Start Ride or press Space to see the chart become the course. Enter skips the preview.
- The menu beside the trophy contains distance, total descent, block count, controls, course data, sound, fullscreen and refresh. The trophy opens the scoreboard.
- The upper-right Controls panel opens at the countdown and folds away after 12 seconds. Tap Controls at any time to open or close it.
- On a phone, tap the left or right half of the screen to move one lane. Drag sideways anywhere to steer. Swipe up to jump and again early in the air to flip. You can also use Jump, Boost or Brake with a second finger while steering.
- Use A/D or left/right to steer. W or Up boosts. S or Down brakes.
- Jump with Space. Press X or tap Jump again early in the air for a backflip. A late flip can cause a wipeout. Land a flip over a mining block for a 400 point bonus and extra fuel, once per jump.
- Yellow Lightning strips trigger turbo. Wooden ramps launch you over blocks. Crashes cost time.
- Esc or P pauses. A three-second countdown gives you time to steer when you resume. R restarts. M toggles sound. F toggles fullscreen. Touch controls appear on small screens and touch devices.
- Finish a ride on the connected site to join the global leaderboard anonymously. The finish screen confirms the save and shows your rider ID. You can attach an optional public, unverified X handle. The next run prefills it for you to confirm. Share on X opens a separate draft for you to review.
- The trophy shows the top 50 rides under the current scoring rules for Today, 7 days or All-time. Faster times break ties. Unranked shows practice rides. Scores from older rules stay off the public boards.
- Your personal best is your highest score across rides in this browser. The server groups new rides by a private browser key. Clearing site data or switching devices starts a new personal record. The fastest times for the last 20 courses stay on this device.
- If a save fails, the game keeps up to ten pending rides and retries when you reconnect. After 24 hours a delayed score can still count toward your best in Unranked. The offline game and expired courses are practice rides.

## Cast

The default cast uses the four supplied photos. Christine Lagarde, Peter Schiff and Jamie Dimon cross the course as satirical characters. Dorian Nakamoto offers the energy drink once per ride. The site loads the portraits alongside the 3D game. The offline download includes all four.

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

The shared leaderboard uses one snapshot per five-minute update. The Worker fetches rolling BTC/USD candles at five-minute intervals from Coinbase Exchange, with Kraken as a fallback. It includes the current candle. Endpoints can be approximate by a few minutes. It pages through mempool.space block data and reuses matching cached blocks. Pool names follow mempool.space attribution. An unknown miner is labeled Unknown.

Every one of the 289 five-minute chart readings sets a point on the 3D elevation profile, including the start and finish. The map keeps those points at the chart's screen coordinates as the terrain appears. The game chooses one meters-per-dollar scale for the entire day, based on the day's range and total price movement. Each price difference then has the same vertical scale. A flat price makes a level stretch, a loss makes a descent and a gain makes a climb. A rising day can finish above its start.

Steeper price changes get more horizontal distance so the bike can ride the entire vertical change. Monotone interpolation connects adjacent elevations without rounding off peaks or filling in troughs. The horizontal bends use a separate smoothed series. The in-game BTC chart follows the original timestamps and shows the grade in degrees. Distance measures the 3D centerline, and total descent adds every downhill segment. Auto-pedaling keeps the rider moving on climbs.

Block heights set lane positions. Blocks appear in height order with enough space to dodge. The preview samples the obstacles. Course data lists all of them.

The game refreshes when opened and checks for new prices and mining blocks every five minutes in the visible menu and freezes a course when the ride starts. The chart shows whether the course is live or saved. A refresh must validate both feeds before replacing the previous snapshot. The menu shows the latest block height and the snapshot time in UTC. A saved course remains playable if the feeds fail.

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

For the source code, build steps and optional leaderboard, see [Contributing](CONTRIBUTING.md).
