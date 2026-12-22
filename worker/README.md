# Shared leaderboard

GitHub Pages hosts the game. A Cloudflare Worker serves the top 50 runs from D1. A finish sends a random run receipt, course timestamp, elapsed time, block counts and points. A player can add a public, unverified X handle once. The receipt stays private. An identical retry returns the existing score.

## Publish

1. In the repository root, run `npx wrangler@4.176.2 login` and select the Cloudflare account that will own the leaderboard.
2. Run `npm run deploy:board`. It creates or reuses the D1 database named `ride-the-dip-scores`, applies migrations and deploys the Worker. The account-specific configuration stays out of Git. Review the selected account and migration prompts.
3. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables**. Set `SCORE_API_ORIGIN` to the printed HTTPS Worker origin without a path or trailing slash. This is a public URL. Keep API tokens out of this variable.
4. Run **Actions → Game checks → Run workflow** on `main` with GitHub Actions selected as the Pages source. Open the game on the configured domain. Finish a run and check the scoreboard in another browser.

Repeat step 2 for Worker changes. The Worker accepts requests from the exact `SITE_ORIGIN` in [wrangler.json](wrangler.json). A fork needs its own origin and Cloudflare account or unique resource names. A workers.dev endpoint works independently of the game's DNS provider.

## Local checks

Run `npm run test:worker` for an in-memory SQL test with no Cloudflare account. For a local Worker, run these from the repository root.

```sh
npx wrangler@4.176.2 d1 migrations apply DB --local --config worker/wrangler.json
npx wrangler@4.176.2 dev --local --config worker/wrangler.json --port 8787 --var SITE_ORIGIN:http://127.0.0.1:8080
```

In a second terminal build and serve the game, then open http://127.0.0.1:8080/.

```sh
SCORE_API_ORIGIN=http://127.0.0.1:8787 npm run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

The Worker limits request rates and validates fields. Scores are client-reported. Use the board for casual play. D1 keeps runs until the operator deletes them. Review storage, moderation and retention before launch. See [Cloudflare D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) and [Workers rate limits](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).
