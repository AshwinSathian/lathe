# Releasing and rolling back

Lathe deploys as static assets to Cloudflare Workers. A release is a commit on `main`, a green CI run, a deployment and a tag. Every step is a command, and none of them waits for a person.

## Ship gates

Run these before every push:

```bash
npm run check
npm run check:docs
npm audit --omit=dev --audit-level=high
npm run build
npx playwright test
gitleaks git --staged --no-banner --redact
```

Run `LATHE_GPU=1 npx playwright test tests/webgpu.spec.ts --project=chromium` when AI code changes.

## Release

1. Update `CHANGELOG.md`, `package.json` and `CITATION.cff`.
2. Commit to `main` and push.
3. Run `npm run deploy`. It waits for CI.
4. Run `npm run build && npm run indexnow` to tell Bing and the other IndexNow engines that pages changed.
5. Run `git tag -a vX.Y.Z -m "..." && git push origin vX.Y.Z`. The Release workflow checks that the tag matches `package.json` and is on `main`, runs the Chromium tests, then publishes the site archive, SBOM and signed provenance.

`npm run deploy` is the only way the site goes live. `wrangler deploy` on its own would publish whatever is in `dist/`, however old. The script (`scripts/deploy.mjs`) takes about 20 minutes and:

1. fetches `origin/main` and waits for that commit's CI, stopping with the name of the job if one failed;
2. checks that commit out in a temporary worktree, so uncommitted or unmerged work here is never deployed;
3. runs the types, docs, audit, build and full test suite there, and stops at the first failure;
4. deploys that build and waits until the live service worker carries its stamp;
5. runs the header, page and tool specs against the live site;
6. if step 4 or 5 fails, puts back the version that was live just before it and exits with an error. If someone else has deployed since, it changes nothing and says what is live.

`npm run smoke` runs a longer set of specs against the live site in all three browsers.

## Roll back by choice

A deploy that fails its own checks rolls itself back. For a problem found later:

```bash
npx wrangler deployments list
npx wrangler rollback <version-id> -m "reason"
curl -s https://lathe.ashwinsathian.com/sw.js | grep CACHE
LATHE_URL=https://lathe.ashwinsathian.com npx playwright test tests/live.spec.ts tests/production.spec.ts --project=chromium
```

Each build names its service worker cache after its contents, so a rollback changes the cache name and returning visitors replace the newer engines on their next visit. Keep the previous release's version ID in the release notes.

If a release exposed user data, roll back first, then follow [the security policy](../SECURITY.md).

## Updating a pinned download

`src/engine/pins.json` records the hashes of the Hugging Face model files, the ONNX runtime and the OCR data. The build fails if the installed ONNX runtime no longer matches. After a dependency update, recompute the hash, update the file and run the model tests.

## Monitoring

The Production check workflow runs the header, page and hook-free specs against the live site every day. CodeQL, Scorecard and dependency review run on GitHub.
