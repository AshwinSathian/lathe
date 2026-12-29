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

Pushing `main` runs CI only. The site is deployed by hand, following `docs/releasing.md`: `npx wrangler deploy` publishes whatever is in `dist/`, so build first. Pushing a `vX.Y.Z` tag publishes a GitHub release and does not deploy.
