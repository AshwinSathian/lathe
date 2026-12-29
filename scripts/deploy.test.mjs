import assert from "node:assert/strict";
import { test } from "node:test";
import { ciGreen, previousVersion, serves, ship, stampOf } from "./deploy.mjs";

const fail = () => { throw new Error("boom"); };
// A fake Cloudflare: each deploy adds a version with its message, and the newest one is live.
const cloud = () => {
  const messages = {}, list = [];
  const put = (id, message = messages[id]) => { messages[id] = message; list.push({ created_on: `2026-01-01T00:00:${String(list.length).padStart(2, "0")}Z`, versions: [{ version_id: id, percentage: 100 }] }); };
  put("old", "theirs");
  return { put, list, live: () => list.at(-1).versions[0].version_id, steps: { deploy: () => put("ours", "mark"), smoke: () => {}, previous: () => previousVersion(list, "mark", (id) => messages[id]), rollback: (id) => put(id) } };
};

test("a good deploy stays live", async () => {
  const c = cloud(); await ship(c.steps); assert.equal(c.live(), "ours");
});
test("a failed smoke test restores the version before ours and still fails", async () => {
  const c = cloud(); await assert.rejects(ship({ ...c.steps, smoke: fail }), /boom\nRolled back to old/); assert.equal(c.live(), "old");
});
test("a deploy that never went live is not rolled back", async () => {
  const c = cloud(); await assert.rejects(ship({ ...c.steps, deploy: fail }), /Not rolled back: live is old/); assert.equal(c.list.length, 1);
});
test("a deploy that went live and then errored is rolled back", async () => {
  const c = cloud(); await assert.rejects(ship({ ...c.steps, deploy: () => { c.put("ours", "mark"); fail(); } })); assert.equal(c.live(), "old");
});
test("race: someone else's deploy that replaced ours is left alone", async () => {
  const c = cloud(); await assert.rejects(ship({ ...c.steps, smoke: () => { c.put("newer", "theirs"); fail(); } }), /live is newer \(100%\), which this run did not deploy/); assert.equal(c.live(), "newer");
});
test("race: a rollback returns to a deploy that landed just before ours", async () => {
  const c = cloud(); await assert.rejects(ship({ ...c.steps, deploy: () => { c.put("between", "theirs"); c.put("ours", "mark"); }, smoke: fail })); assert.equal(c.live(), "between");
});
test("split traffic and a version without a message are never touched", () => {
  const split = [{ created_on: "2", versions: [{ version_id: "a", percentage: 50 }, { version_id: "b", percentage: 50 }] }];
  assert.throws(() => previousVersion(split, "mark", () => "mark"), /Not rolled back/);
  assert.throws(() => previousVersion(cloud().list, "mark", () => undefined), /Not rolled back/);
});
test("a failed rollback is reported with the first failure", async () => {
  await assert.rejects(ship({ ...cloud().steps, smoke: () => { throw new Error("smoke"); }, rollback: fail }), /smoke\nboom/);
});

const sw = (stamp) => new Response(`const CACHE = "${stamp}";`);
test("the smoke test waits for this build and refuses an older one", async () => {
  const replies = [() => sw("lathe-000000000000"), () => new Response("", { status: 500 }), fail, () => sw("lathe-abcdef012345")];
  await serves("lathe-abcdef012345", { get: async () => replies.shift()(), wait: 0 });
  await assert.rejects(serves("lathe-abcdef012345", { get: async () => sw("lathe-000000000000"), tries: 2, wait: 0 }), /serves lathe-000000000000/);
});
test("the stamp ignores the other cache names in sw.js", () => {
  assert.equal(stampOf('"lathe-models" "lathe-" "lathe-9a9468ad15f5"'), "lathe-9a9468ad15f5"); assert.equal(stampOf('"lathe-dev"'), undefined);
});
test("CI is waited for, and a failure names the job", async () => {
  const states = ["", { status: "in_progress" }, { status: "completed", conclusion: "success" }];
  await ciGreen("abc1234", { view: () => states.shift(), wait: 0 }); assert.equal(states.length, 0);
  const red = { status: "completed", conclusion: "failure", url: "u", jobs: [{ name: "check", conclusion: "failure" }, { name: "test", conclusion: "success" }] };
  await assert.rejects(ciGreen("abc1234", { view: () => red }), /failure: check \(failure\)\. Fix/);
});
