import assert from "node:assert/strict";
import { test } from "node:test";
import type { User } from "@shared/schema";
import { compareInterests, createMatchingService, rankMatches } from "./matching";

const user = (id: string, interests: string[]): User => ({
  id, username: id, name: id, email: id + "@example.test", password: "private",
  bio: "private bio", avatar: null, interests, synqScore: 0, createdAt: new Date(),
});

test("ranking is deterministic, excludes self and unrelated profiles, and caps the shortlist", () => {
  const a = user("a", ["Coding", "coding"]);
  const b = user("b", ["programming"]);
  const unrelated = user("unrelated", ["baking"]);
  assert.equal(compareInterests(a, a).compatibility, 100);
  assert.equal(compareInterests(a, b).compatibility, 30);
  assert.equal(compareInterests(b, a).compatibility, 30);
  assert.equal(compareInterests(a, unrelated).compatibility, 0);
  const candidates = [a, unrelated, b, ...Array.from({length: 50}, (_, i) => user("x" + i, ["coding"]))];
  const result = rankMatches(a, candidates);
  assert.equal(result.length, 10);
  assert.deepEqual(result.map(m => m.user.id), rankMatches(a, [...candidates].reverse()).map(m => m.user.id));
  assert.ok(result.every(m => m.user.id !== "a" && m.user.id !== "unrelated"));
  assert.equal(rankMatches(user("empty", []), candidates).length, 0);
});

test("default ranking makes no AI calls; explicit enrichment batches and coalesces requests", async () => {
  const a = user("a", ["coding"]), candidates = Array.from({length: 50}, (_, i) => user("b" + i, ["coding"]));
  let calls = 0;
  const service = createMatchingService(async batch => {
    calls++;
    assert.equal(batch.candidates.length, 10);
    assert.deepEqual(Object.keys(batch).sort(), ["candidates", "interests"]);
    assert.ok(batch.candidates.every(c => Object.keys(c).sort().join(",") === "candidate,interests"));
    assert.ok(!JSON.stringify(batch).includes("private"));
    return { entries: [{ candidate: 0, starters: ["What are you building?"] }] };
  });
  const local = await service.find(a, candidates);
  assert.equal(calls, 0);
  const [first, second] = await Promise.all([service.find(a, candidates, true), service.find(a, candidates, true)]);
  assert.equal(calls, 1);
  assert.equal(first[0].source, "ai");
  assert.equal(first[1].source, "local");
  assert.deepEqual(first, second);
  assert.deepEqual(first.map(m => m.compatibility), local.map(m => m.compatibility));
  await service.find(a, candidates, true);
  assert.equal(calls, 1);
});

test("provider failure and malformed output retain local suggestions; cooldown limits retries", async () => {
  let calls = 0, time = 0;
  const service = createMatchingService(async () => {
    calls++;
    if (calls === 1) throw Error("offline");
    return { entries: [{ candidate: 0, starters: [123] }] };
  }, () => time);
  const a = user("a", ["coding"]), b = user("b", ["coding"]);
  assert.equal((await service.find(a, [b], true))[0].source, "local");
  assert.equal((await service.find(a, [b], true))[0].source, "local");
  assert.equal(calls, 1);
  time += 60_001;
  assert.equal((await service.find(a, [b], true))[0].source, "local");
  assert.equal(calls, 2);
  assert.equal((await createMatchingService().find(a, [b], true))[0].source, "local");
});
