import assert from "node:assert/strict";
import { test } from "node:test";
import type { User } from "@shared/schema";
import { compareInterests, rankMatches } from "./matching";
import { createSemanticMatchingService, cosineSimilarity } from "./semantic-matching";

const user = (id: string, interests: string[]): User => ({
  id, username: id, name: id, email: id + "@example.test", password: "private",
  bio: "private bio", avatar: null, interests, synqScore: 0, createdAt: new Date(), aiMatchingOptIn: true,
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

test("local NLP handles related phrases and word forms without a model", () => {
  const a = user("a", ["mobile app development"]);
  const b = user("b", ["building mobile apps"]);
  assert.ok(compareInterests(a, b).compatibility > 0);
  assert.ok(rankMatches(a, [b]).length);
});

test("real embedding ranking can find different wording, and requires consent for both users", async () => {
  const a = user("a", ["building mobile apps"]);
  const b = user("b", ["software engineering"]);
  const c = user("c", ["baking cakes"]);
  const hidden = { ...user("hidden", ["private interest not to be sent"]), aiMatchingOptIn: false };
  let calls = 0;
  const service = createSemanticMatchingService(async texts => {
    calls++;
    assert.ok(!texts.join(" ").includes("private"));
    assert.ok(!texts.join(" ").includes("@example.test"));
    return texts.map(text => text.includes("cake") ? [0, 1] : [1, 0]);
  });
  assert.equal((await service.find(a, [b, c, hidden])).length, 0);
  assert.equal(calls, 0);
  assert.equal((await service.find({ ...a, aiMatchingOptIn: false }, [b], true)).length, 0);
  assert.equal(calls, 0);
  const [first, second] = await Promise.all([service.find(a, [b,c,hidden], true), service.find(a, [b,c,hidden], true)]);
  assert.equal(calls, 1);
  assert.equal(first[0].user.id, "b");
  assert.equal(first[0].method, "embedding");
  assert.equal(first[0].semanticScore, 100);
  assert.deepEqual(first, second);
  assert.equal((await service.find(a, [{ ...b, aiMatchingOptIn: false }], true)).length, 0);
  await service.find(a, [b,c], true);
  assert.equal(calls, 1);
});

test("invalid or unavailable embeddings fall back and provider work is capped", async () => {
  let calls = 0, time = 0;
  const service = createSemanticMatchingService(async texts => {
    calls++;
    assert.ok(texts.length <= 31);
    if (calls === 1) throw Error("offline");
    return texts.map(() => [0, 0]);
  }, () => time);
  const a = user("a", ["coding"]), b = user("b", ["coding"]);
  const candidates = [b, ...Array.from({length: 100}, (_, i) => user("x"+i, ["interest "+i]))];
  assert.equal((await service.find(a, candidates, true))[0].method, "local");
  await service.find(a, candidates, true);
  assert.equal(calls, 1);
  time += 60_001;
  assert.equal((await service.find(a, candidates, true))[0].method, "local");
  assert.equal(calls, 2);
  assert.equal(cosineSimilarity([1,0], [0,1]), 0);
  assert.equal(cosineSimilarity([2,0], [4,0]), 1);
  assert.equal(cosineSimilarity([1,0], [-1,0]), -1);
  assert.equal(cosineSimilarity([0,0], [1,0]), 0);
});
