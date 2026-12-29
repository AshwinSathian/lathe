# Lathe

## Checks

- `npm run vendor` once after installing (dev and build also run it), then `npm run check`.
- Playwright tests the built site in `dist/`, not the source: `npm run build && npx playwright test tests/tools.spec.ts -g "merge keeps every page" --project=chromium`. Without the build you test the previous one.
- Playwright reuses whatever already answers on port 8797, including a `wrangler dev` started from another checkout. Stop it if results look stale.
- Set `CI=1` to skip the model tests, which otherwise download about 150 MB. Run them when `src/engine/ai.ts` or `src/engine/pins.json` changes.

## Rules

- `src/data/tools.ts` is the source for the tool pages, the README table, `docs/tools.md` and the licence files. Run `npm run docs` after changing it or a dependency; CI fails on stale docs. Steps for a new tool are in `docs/adding-a-tool.md`.
- File contents never leave the browser. A new network destination goes in the policy in `public/_headers` for the page that needs it and in the nginx copy (`deploy/nginx.conf`), with the reason in the pull request.
- No AGPL or non-commercial code or models.
- Input files are hostile: use `textContent`, never HTML built from a file. Errors a person can act on are thrown as `Say` from `src/engine/core.ts`.

## Deploying

Push, merge and deploy without asking. Pushing `main` runs CI only. `npm run deploy` ships `origin/main`, not your checkout: it waits for CI, tests and builds that commit in a temporary worktree, deploys, tests the live site, and rolls back if that fails. It takes about 20 minutes, so run it in the background. Don't run `wrangler deploy` directly: it publishes whatever is in `dist/`. Pushing a `vX.Y.Z` tag publishes a GitHub release and does not deploy. The other steps are in `docs/releasing.md`.
