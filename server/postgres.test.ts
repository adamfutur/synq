import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import type { SessionData } from "express-session";
import { PostgresStorage } from "./postgres-storage";
import { migrate } from "./migrate";
import { compatibilityScore } from "./compatibility";

test("compatibility is deterministic, symmetric and deduplicated", () => {
  const a = { interests: ["Music", "music", " Art "] };
  const b = { interests: ["art", "coding"] };
  assert.equal(compatibilityScore(a, b), 33);
  assert.equal(compatibilityScore(b, a), 33);
  assert.equal(compatibilityScore({ interests: [] }, { interests: [] }), 0);
});

const url = process.env.TEST_DATABASE_URL;
test("Postgres persists data and sessions, enforces uniqueness, and keeps counters consistent", { skip: !url && "Set TEST_DATABASE_URL to a disposable database" }, async () => {
  await migrate(url!);
  await migrate(url!);
  let store = new PostgresStorage(url!);
  const key = randomUUID();
  try {
    await store.checkReady();
    const a = await store.createUser({ username: key + "-a", email: key + "-a@example.test", name: "A", password: "test-only", interests: ["music"] });
    const b = await store.createUser({ username: key + "-b", email: key + "-b@example.test", name: "B", password: "test-only", interests: ["music"] });
    assert.equal(a.aiMatchingOptIn, false);
    await store.updateUser(a.id, { aiMatchingOptIn: true });
    await assert.rejects(store.createUser({ username: a.username, email: key + "-duplicate@example.test", name: "Duplicate", password: "test-only" }));
    const post = await store.createPost({ userId: a.id, content: "Persistent post" });
    await Promise.all([store.likePost(post.id, b.id), store.likePost(post.id, b.id)]);
    assert.equal((await store.getPost(post.id))?.likes, 1);
    await Promise.all([store.togglePostLike(post.id, b.id), store.togglePostLike(post.id, b.id)]);
    assert.equal((await store.getPost(post.id))?.likes, 1);
    await store.createComment({ postId: post.id, userId: b.id, content: "Persistent comment" });
    assert.equal((await store.getPost(post.id))?.comments, 1);
    await assert.rejects(store.sendConnectedMessage({ senderId: a.id, receiverId: b.id, content: "Not allowed" }));
    await Promise.all([store.changeConnection(a.id, b.id, "request"), store.changeConnection(a.id, b.id, "request")]);
    assert.equal(await store.getConnectionStatus(b.id, a.id), "incoming");
    await assert.rejects(store.changeConnection(a.id, b.id, "accept"));
    await store.changeConnection(b.id, a.id, "accept");
    await store.sendConnectedMessage({ senderId: a.id, receiverId: b.id, content: "Persistent message" });
    assert.equal(await store.readConnectedConversation(b.id, a.id), 1);
    const community = await store.createCommunity(key, "music");
    await Promise.all([store.joinCommunity(a.id, community.id), store.joinCommunity(a.id, community.id)]);
    assert.equal((await store.getUserCommunities(a.id))[0].memberCount, 1);
    const match = await store.createMatch(a.id, b.id, 100);
    assert.equal((await store.createMatch(a.id, b.id, 100)).id, match.id);
    const sessionId = key;
    const data = { cookie: { expires: new Date(Date.now() + 60000) }, passport: { user: a.id } } as unknown as SessionData;
    await new Promise<void>((resolve, reject) => store.sessionStore.set(sessionId, data, err => err ? reject(err) : resolve()));
    await store.close();
    store = new PostgresStorage(url!);
    assert.equal((await store.getUser(a.id))?.username, a.username);
    assert.equal((await store.getUser(a.id))?.aiMatchingOptIn, true);
    assert.equal(await store.getConnectionStatus(a.id, b.id), "accepted");
    assert.equal((await store.getConversation(a.id, b.id))[0].read, true);
    await store.changeConnection(b.id, a.id, "block");
    await assert.rejects(store.sendConnectedMessage({ senderId: a.id, receiverId: b.id, content: "Blocked" }));
    assert.equal((await store.getPost(post.id))?.content, "Persistent post");
    assert.equal((await store.getConversation(a.id, b.id))[0].content, "Persistent message");
    assert.equal((await store.getConversations(a.id))[0].user.id, b.id);
    assert.equal((await store.getMatches(a.id))[0].user.id, b.id);
    const saved = await new Promise<SessionData | null | undefined>((resolve, reject) =>
      store.sessionStore.get(sessionId, (err, value) => err ? reject(err) : resolve(value)));
    assert.equal((saved as unknown as { passport: { user: string } }).passport.user, a.id);
    assert.equal(await store.deletePost(post.id), true);
    assert.equal((await store.getCommentsByPost(post.id)).length, 0);
    assert.equal(await store.isPostLiked(post.id, b.id), false);
  } finally {
    await store.close();
  }
});
