# Ride the Dip release security review

## Executive summary

The static game can run from the GitHub Pages project directory without a backend or credentials. This review covered the browser code, game data, local storage, release artifact, CI configuration and optional Node/SQLite service. The release includes fixes for unsafe cached data handling, unbounded feed reads and static hosting configuration. No unresolved critical or high-severity issue was identified in this review. A public shared scoreboard still relies on player-reported results.

The review used source inspection, a clean build, automated tests, a package advisory check and local Chrome checks. Live account authorization, deployment permissions, public hosting headers and load testing remain outside the verified scope. Line numbers below refer to this release.

## Medium severity

### 01 · JS-STORAGE-001 and JS-XSS-001 · Invalid cached course data · Fixed

The previous cache gate checked array lengths and the course ledger interpolated a cached block height into HTML. A malformed or modified cache could break startup or insert markup. This required influence over same-origin storage. The live API already checked numeric heights.

[course.js, lines 12–18](course.js#L12) now requires `validSnapshot(data)` before selecting a cached course. [feeds.js, lines 5–21](feeds.js#L5) bounds counts, validates timestamps, prices, hash format and pool names, and rejects out-of-order entries. [main.js, lines 155–160](main.js#L155) assigns dynamic ledger values through `textContent`. [score-data.js, lines 1–8](score-data.js#L1) excludes malformed scoreboard entries. Static markup templates still exist. Keep external text out of template strings.

### 02 · JS-CSP-001 · Missing browser policy in the static artifact · Fixed

[page.html](page.html) puts the content security policy ahead of scripts. [pack.mjs](pack.mjs) sets `default-src 'none'` and hashes the stylesheet. The Pages entry uses subresource integrity, a hash-authorized import map with module integrity values and same-origin script files. Older browsers may ignore import map integrity. The offline HTML pins the inline bundle by hash. Both assume trusted hosting of the HTML.

The release test recalculates the hashes. The static build uses a meta policy. As described in [MDN’s frame-ancestors reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors), embedding restrictions require a response header. The optional service sends `frame-ancestors 'none'` and `X-Frame-Options: DENY` in [server.mjs, lines 39–46](server.mjs#L39). Verify actual hosting headers if framing protection is required.

### 03 · Resource limits · Feed and service load · Mitigated

The previous refresh read entire JSON responses and could keep making requests after one feed failed. [feeds.js, lines 23–44 and 85–94](feeds.js#L23) now imposes a 1 MiB limit per response, timeouts, a 24-second total budget and cancellation. Bad responses leave the prior course intact. Provider outages and rate limits can still prevent new courses.

[server.mjs, lines 27–36 and 52–67](server.mjs#L27) adds a ranking index, request limits and bounded in-memory login and rate-limit tables. The optional API enforces a 1,600-byte score payload and same-origin JSON submissions. Behind a reverse proxy, socket-based quotas group users together. Configure limits at the edge, monitoring, storage quotas and a score retention policy before operating a shared service at scale.

### 04 · Score integrity · Open for competitive use

[rules.js](rules.js) checks score arithmetic and time bounds for both servers. [The Worker](worker/courses.js) also verifies a signed start against a recent shared snapshot and checks the elapsed wall time. In the default mode a modified client can still invent a consistent breakdown. [Replay](replay.js) verifies control changes if explicitly enabled within an appropriate CPU budget. It cannot distinguish a bot from a human. X handles on the Pages board are unverified text. The self-hosted Node service optionally authenticates names via X.

[Pending submissions](local-runs.js) use browser storage for up to ten short-lived signed runs. The receipt can submit a single ride and add one public name. Same-origin script access or a shared browser can expose pending receipts and prefilled names. The client discards pending submissions after acknowledgement, expiry or permanent rejection. Avoid third-party scripts. Protect the D1 signing key and exclude it and receipts from public responses and logs.

[Scheduled snapshots and list caching](worker/index.js) reduce repeated queries. [Rate limits are approximate and local](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/). Signed starts and validation increase the work required to post spam without guaranteeing a quota ceiling. Monitor [D1 row consumption](https://developers.cloudflare.com/d1/platform/pricing/), including indexes and rank counts.

## Low severity

### 05 · JS-URL-002 · Shared links and static API routing · Fixed

[scores.js](scores.js) uses a build-time Worker origin or the explicit self-hosted server marker. Worker requests omit cookies. [score-data.js, lines 9–14](score-data.js#L9) keeps the public HTTPS project path while discarding credentials, query strings and fragments. Local file paths are excluded. X sharing opens an editable draft.

### 06 · JS-SUPPLY-001 · Build provenance · Mitigated

[package-lock.json](package-lock.json) locks the dependencies. [The checks workflow](.github/workflows/checks.yml) pins action revisions. The build uses read-only repository access and no application secrets. Pull requests run checks. Only a successful push or manual run on `main` can publish the tested site. A separate job receives Pages and identity token permissions and runs the deployment action without checking out the code. Protect the main branch and restrict the `github-pages` environment to `main`.

### 07 · Privacy and public assets · Operational

[portraits.js](portraits.js) only reads the bundled cast. The photos ship in the web assets, offline HTML and source archive. Confirm distribution permissions before publishing. The optional server stores submitted handles and scores and keeps session cookies HTTP-only. Keep its credentials and database outside the published directory.
