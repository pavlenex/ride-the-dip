# Ride the Dip release security review

## Executive summary

The static game can run from the GitHub Pages project directory without a backend or credentials. This review covered the browser code, game data, local storage, release artifact, CI configuration and optional Node/SQLite service. The release includes fixes for unsafe cached data handling, unbounded feed reads and static hosting configuration. No unresolved critical or high-severity issue was identified in this review. A public shared scoreboard still relies on player-reported results.

The review used source inspection, a clean build, automated tests, a package advisory check and local Chrome checks. Live account authorization, deployment permissions, public hosting headers and load testing remain outside the verified scope. Line numbers below refer to this release.

## Medium severity

### 01 · JS-STORAGE-001 and JS-XSS-001 · Invalid cached course data · Fixed

The previous cache gate checked array lengths and the course ledger interpolated a cached block height into HTML. A malformed or modified cache could break startup or insert markup. This required influence over same-origin storage. The live API already checked numeric heights.

[course.js, lines 12–18](course.js#L12) now requires `validSnapshot(data)` before selecting a cached course. [feeds.js, lines 5–21](feeds.js#L5) bounds counts, validates timestamps, prices, hash format and pool names, and rejects out-of-order entries. [main.js, lines 155–160](main.js#L155) assigns dynamic ledger values through `textContent`. [score-data.js, lines 1–8](score-data.js#L1) excludes malformed scoreboard entries. Static markup templates still exist. Keep external text out of template strings.

### 02 · JS-CSP-001 · Missing browser policy in the static artifact · Fixed

[page.html, line 4](page.html#L4) places the content security policy before content. [pack.mjs, lines 16–25](pack.mjs#L16) hashes the exact script and stylesheet, sets `default-src 'none'` and allows connections only to the same origin and the three market and mining data providers. The page contains no remote scripts. An unexpected script or changed inline bundle will be blocked by a conforming browser. This assumes trusted control of the published HTML. Anyone who can modify both the page and policy can change the hashes.

The release test recalculates both hashes. The static build uses a meta policy. As described in [MDN’s frame-ancestors reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors), embedding restrictions require a response header. The optional service sends `frame-ancestors 'none'` and `X-Frame-Options: DENY` in [server.mjs, lines 39–46](server.mjs#L39). Verify actual hosting headers if framing protection is required.

### 03 · Resource limits · Feed and service load · Mitigated

The previous refresh read entire JSON responses and could keep making requests after one feed failed. [feeds.js, lines 23–44 and 85–94](feeds.js#L23) now imposes a 1 MiB limit per response, timeouts, a 24-second total budget and cancellation. Bad responses leave the prior course intact. Provider outages and rate limits can still prevent new courses.

[server.mjs, lines 27–36 and 52–67](server.mjs#L27) adds a ranking index, request limits and bounded in-memory login and rate-limit tables. The optional API enforces a 1,600-byte score payload and same-origin JSON submissions. Behind a reverse proxy, socket-based quotas group users together. Configure limits at the edge, monitoring, storage quotas and a score retention policy before operating a shared service at scale.

### 04 · Score integrity · Open for competitive use

[server.mjs, lines 98–115](server.mjs#L98) validates submitted ranges and rejects duplicate run IDs. The browser supplies the points and time. Anyone controlling a client could report an inaccurate result within those ranges. X sign-in authenticates the handle only. Keep the board recreational. For competitions with prizes, use server-verified gameplay before awarding results. GitHub Pages uses an on-device board.

## Low severity

### 05 · JS-URL-002 · Shared links and static API routing · Fixed

[scores.js, lines 10–21 and 36–42](scores.js#L10) requires an explicit server marker before making board requests. [score-data.js, lines 9–14](score-data.js#L9) keeps the public HTTPS project path while discarding credentials, query strings and fragments. Local file paths are excluded. X sharing opens an editable draft.

### 06 · JS-SUPPLY-001 · Build provenance · Mitigated

[package-lock.json](package-lock.json) locks the dependencies. [The checks workflow](.github/workflows/checks.yml) pins action revisions. The build uses read-only repository access and no application secrets. Pull requests run checks. Only a successful push or manual run on `main` can publish the tested site. A separate job receives Pages and identity token permissions and runs the deployment action without checking out the code. Protect the main branch and restrict the `github-pages` environment to `main`.

### 07 · Privacy and public assets · Operational

[portraits.js, lines 7–40](portraits.js#L7) keeps replacement crops in the browser. Storage keys include the project path on web hosts. This prevents accidental collisions, while other scripts on the same origin still share access to browser storage. Use a dedicated origin if you host unrelated, untrusted projects. The supplied default photos are embedded in the HTML and present in the source archive. Confirm distribution permissions before publishing. The optional server stores submitted handles and scores and keeps session cookies HTTP-only. Keep its credentials and database outside the published directory.
