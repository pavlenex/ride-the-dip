# Shared leaderboard

GitHub Pages hosts the game. The Worker publishes one rolling 24-hour course every five minutes. D1 retains snapshots for about 25 hours to support delayed submissions. The public reads are `/ride-api/course` and `/ride-api/scores`. Filters use `?period=today`, `week` (last seven UTC dates), or `all`. The `unranked` filter lists older submissions and practice rides saved separately from the competitive standings.

Each ranked start requests a signed ticket for a recent snapshot. D1 holds the signing key. Finishing sends the ticket and a breakdown of points. The Worker checks the course, elapsed wall time, block count and scoring arithmetic. A run can add an unverified handle once. Repeated requests leave one row. The browser retains up to ten pending submissions, prioritizing higher scores if full. After 24 hours a delayed submission can still save as unranked. A random private rider key in browser storage lets D1 find the highest visible score across ranked and unranked runs. This key is independent of the public run ID and optional handle. Clearing site data removes the link to that browser. The Worker caches public listings per isolate for up to 30 seconds and invalidates its own cache after a write.

## Upgrade an existing board

Deploy the Worker and migrations with `npm run deploy:board` before publishing the new site. Wait for the scheduled snapshot to appear at `/ride-api/course` using the configured Origin header. Migration `0003_personal_bests.sql` adds the optional rider key and indexes. Tabs running the original game can retry their seven-field submission while the Finish screen is still open. These runs lack a rider key and a signed start, so D1 saves them individually in Unranked (rules version 0). The original game cannot display this new tab. Open the updated site to view it. Old rows keep their original scores and appear only in All-time. The migration has no reliable submission dates for them.

To hide an entry, use its public run ID from the scores API in the Cloudflare D1 console. Change 1 to 0 to restore it. Keep the receipt and board key private.

```sql
UPDATE runs SET hidden=1 WHERE id='PUBLIC_RUN_ID';
```

The default checks cannot prove a player took a specific path. To verify every run by replay, set `REPLAY` to `required` in wrangler.json, test the CPU budget and redeploy. This mode replays control changes at 120 Hz and compares the final statistics. It rejects missing inputs and traces over 10,000 changes. Traces are not retained in D1. Enable only with sufficient [Worker CPU time](https://developers.cloudflare.com/workers/platform/limits/). Replay does not detect automation. Keep a single rules version active for the duration of a competition.

## Publish

1. In the repository root, run `npx wrangler@4.176.2 login` and select the Cloudflare account that will own the leaderboard.
2. Run `npm run deploy:board`. It creates or reuses the D1 database named `ride-the-dip-scores`, applies migrations and deploys the Worker. The account-specific configuration stays out of Git. Review the selected account and migration prompts.
3. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables**. Set `SCORE_API_ORIGIN` to the printed HTTPS Worker origin without a path or trailing slash. This is a public URL. Keep API tokens out of this variable.
4. Run **Actions → Game checks → Run workflow** on `main` with GitHub Actions selected as the Pages source. Open the game on the configured domain. Finish a run and check the scoreboard in another browser.

Repeat step 2 for Worker changes. The Worker accepts requests from the exact `SITE_ORIGIN` in [wrangler.json](wrangler.json). A fork needs its own origin and Cloudflare account or unique resource names. A workers.dev endpoint works independently of the game's DNS provider.

## Recover a delayed first course

When the Worker has no fresh course, `/ride-api/course` returns HTTP 503. Check the scheduled invocation status first. If the initial history download times out, run `node worker/seed.mjs --remote` from the deployed checkout. This fetches and validates a full day locally and only inserts a course if the database has none from the last ten minutes. It never updates an existing course or score. The next scheduled job can reuse matching block history. Check that its timestamp advances. Use `--local` with a local migrated database for testing.

## Local checks

Run `npm run test:worker` for an in-memory SQL test with no Cloudflare account. For a local Worker, run these from the repository root.

```sh
npx wrangler@4.176.2 d1 migrations apply DB --local --config worker/wrangler.json
npx wrangler@4.176.2 dev --local --config worker/wrangler.json --port 8787 --test-scheduled --var SITE_ORIGIN:http://127.0.0.1:8080
```

In a second terminal build and serve the game, then open http://127.0.0.1:8080/.

```sh
curl 'http://127.0.0.1:8787/__scheduled'
SCORE_API_ORIGIN=http://127.0.0.1:8787 npm run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

The Worker limits request rates and validates fields. Scores are client-reported. Use the board for casual play. D1 keeps runs until the operator deletes them. Review storage, moderation and retention before launch. See [Cloudflare D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) and [Workers rate limits](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).
