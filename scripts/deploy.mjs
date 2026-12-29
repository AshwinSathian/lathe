// The one way to put Lathe live. Run with `npm run deploy`; it takes about 20 minutes.
// It ships origin/main, whatever is checked out here: it waits for that commit's CI, then runs that commit's own copy of
// this script in a temporary worktree. There it checks, builds, tests and deploys, and proves the live site serves that
// build. If the proof fails and the live version is the one it deployed, it puts back the version before it.
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const SITE = "https://lathe.ashwinsathian.com";
const run = (cmd, args, env = {}) => execFileSync(cmd, args, { stdio: "inherit", env: { ...process.env, ...env } });
const read = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();

/** The service worker's cache name. stamp-sw.mjs derives it from every file in the build, so it identifies the build. */
export const stampOf = (sw) => sw.match(/"(lathe-[0-9a-f]{12})"/)?.[1];

const liveStamp = async (get = fetch) => {
  const res = await get(`${SITE}/sw.js?${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  return res.ok ? stampOf(await res.text()) ?? "an unstamped file" : `HTTP ${res.status}`;
};

/** Waits until the live site serves `stamp`. Propagation usually takes seconds. */
export async function serves(stamp, { get = fetch, tries = 20, wait = 3000 } = {}) {
  let last = "nothing";
  for (let i = 0; i < tries; i++) {
    if (i) await sleep(wait);
    try { last = await liveStamp(get); } catch (e) { last = e.message; }
    if (last === stamp) return;
  }
  throw new Error(`${SITE} serves ${last}, not ${stamp}.`);
}

/** The version to return to: the one live immediately before ours. Throws unless the live version is provably ours. */
export function previousVersion(deployments, mark, messageOf) {
  const [now, before] = [...deployments].sort((a, b) => b.created_on.localeCompare(a.created_on));
  const only = (d) => (d?.versions.length === 1 ? d.versions[0].version_id : undefined);
  const live = now ? now.versions.map((v) => `${v.version_id} (${v.percentage}%)`).join(", ") : "nothing";
  if (!only(now) || messageOf(only(now)) !== mark) throw new Error(`Not rolled back: live is ${live}, which this run did not deploy.`);
  if (!only(before)) throw new Error(`Not rolled back: live is ${live} from this run, and there is no single version before it.`);
  return only(before);
}

/** Deploys and smoke-tests. After a failure it restores what `previous` names, and always throws. */
export async function ship({ deploy, smoke, previous, rollback }) {
  try { await deploy(); await smoke(); } catch (e) {
    let outcome;
    try { const id = await previous(); await rollback(id); outcome = `Rolled back to ${id}.`; } catch (r) { outcome = r.message; }
    throw new Error(`The deploy failed: ${e.message}\n${outcome}`, { cause: e });
  }
}

/** Waits for the CI run of a commit. Throws with the names of the jobs that failed. */
export async function ciGreen(sha, { view, tries = 240, wait = 15_000 }) {
  for (let i = 0; i < tries; i++) {
    if (i) await sleep(wait);
    const ci = await view(sha);
    if (ci?.status !== "completed") { if (!i) console.log(`Waiting for CI on ${sha.slice(0, 7)}.`); continue; }
    if (ci.conclusion === "success") return;
    const failed = ci.jobs.filter((j) => !["success", "skipped"].includes(j.conclusion)).map((j) => `${j.name} (${j.conclusion})`);
    throw new Error(`CI on main ended in ${ci.conclusion}: ${failed.join(", ") || "no job ran"}. Fix it or rerun it, then deploy again. ${ci.url}`);
  }
  throw new Error(`CI on ${sha} did not finish in time.`);
}
const viewCi = (sha) => {
  const id = read("gh", ["run", "list", "--workflow", "ci.yml", "--branch", "main", "--commit", sha, "--limit", "1", "--json", "databaseId", "--jq", ".[0].databaseId // empty"]);
  return id && JSON.parse(read("gh", ["run", "view", id, "--json", "status,conclusion,jobs,url"]));
};

/** Runs a command in its own process group, so that stopping this script stops all of it before the clean-up. */
function runGroup(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, detached: true, stdio: ["ignore", "inherit", "inherit"] });
    const signals = ["SIGINT", "SIGTERM", "SIGHUP"], stop = (s) => { try { process.kill(-child.pid, s); } catch {} };
    const off = () => signals.forEach((s) => process.off(s, stop));
    signals.forEach((s) => process.on(s, stop));
    child.on("error", (e) => { off(); reject(e); });
    child.on("exit", (code, signal) => {
      off();
      if (code === 0) resolve();
      else reject(new Error(signal ? `Stopped by ${signal}. Check what is live: npx wrangler deployments status` : `${cmd} ${args.join(" ")} failed.`));
    });
  });
}

async function fromMain() {
  run("git", ["fetch", "--quiet", "origin", "main"]);
  const sha = read("git", ["rev-parse", "FETCH_HEAD"]);
  if (read("git", ["status", "--porcelain"])) console.log("Note: this checkout has uncommitted changes. They are not in this deploy.");
  const ahead = read("git", ["rev-list", "--count", `${sha}..HEAD`]);
  if (ahead !== "0") console.log(`Note: this checkout has ${ahead} commit(s) that are not on main. They are not in this deploy.`);
  await ciGreen(sha, { view: viewCi });
  const root = realpathSync(mkdtempSync(join(tmpdir(), "lathe-deploy-"))), tree = join(root, "lathe");
  try {
    run("git", ["worktree", "add", "--quiet", "--detach", tree, sha]);
    await runGroup("npm", ["ci", "--no-audit", "--no-fund"], tree);
    await runGroup("npx", ["playwright", "install"], tree);
    await runGroup("node", ["scripts/deploy.mjs", "--this-checkout"], tree);
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    run("git", ["worktree", "prune"]);
  }
}

async function thisCheckout() {
  const wrangler = (...args) => JSON.parse(read("npx", ["wrangler", ...args, "--json"]));
  wrangler("deployments", "status"); // Fails now, not after the tests, if wrangler is not signed in.
  console.log(`${SITE} serves ${await liveStamp()} now.`); // Fails now if the site cannot be reached from here to test it.
  run("npm", ["run", "check"]);
  run("npm", ["run", "check:docs"]);
  run("npm", ["audit", "--omit=dev", "--audit-level=high"]);
  run("npm", ["run", "build"]);
  run("npx", ["playwright", "test", "--retries=1"], { LATHE_URL: undefined, LATHE_FRESH: "1" });
  const stamp = stampOf(readFileSync("dist/sw.js", "utf8"));
  if (!stamp) throw new Error("dist/sw.js has no build stamp.");
  const mark = `${read("git", ["rev-parse", "--short", "HEAD"])} ${randomUUID()}`; // Proves later that a version is ours.
  await ship({
    deploy: () => run("npx", ["wrangler", "deploy", "--message", mark]),
    smoke: async () => { await serves(stamp); run("npm", ["run", "smoke:deploy"]); },
    previous: () => previousVersion(wrangler("deployments", "list"), mark, (id) => wrangler("versions", "view", id).annotations?.["workers/message"]),
    rollback: (id) => run("npx", ["wrangler", "rollback", id, "--message", `Smoke test failed for ${mark}`, "--yes"]),
  });
  console.log(`${SITE} serves ${stamp} (${mark}).`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  (process.argv.includes("--this-checkout") ? thisCheckout() : fromMain()).catch((e) => { console.error(e.message); process.exit(1); });
