import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import { once } from "node:events";

test("API never exposes password hashes or other users' email addresses", async () => {
  process.env.SESSION_SECRET = "test-only-session-secret";
  process.env.GEMINI_API_KEY = "test-only-unused-key";
  process.env.SYNQ_STORAGE = "memory";
  process.env.NODE_ENV = "test";
  const { initializeStorage } = await import("./storage");
  await initializeStorage();
  const { registerRoutes } = await import("./routes");
  const app = express();
  app.set("env", "test");
  app.use(express.json());
  const server = registerRoutes(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const base = `http://127.0.0.1:${address.port}`;
    const request = (path: string, method = "GET", body?: unknown, cookie?: string) =>
      fetch(base + path, {
        method,
        headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    const register = async (username: string) => {
      const response = await request("/api/register", "POST", {
        username, email: `${username}@example.test`, name: username,
        password: "test-password-123", interests: ["regression-testing"],
        injected: "must not be stored",
        aiMatchingOptIn: true,
      });
      assert.equal(response.status, 201);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const user = await response.json();
      assert.equal("password" in user, false);
      assert.equal("injected" in user, false);
      assert.equal(user.aiMatchingOptIn, false);
      const cookie = response.headers.get("set-cookie")?.split(";")[0];
      assert.ok(cookie);
      return { user, cookie };
    };
    const invalid = await request("/api/register", "POST", { username: "invalid" });
    assert.equal(invalid.status, 400);
    const alice = await register("regression-alice");
    const bob = await register("regression-bob");
    const login = await request("/api/login", "POST", { username: "regression-alice", password: "test-password-123" });
    assert.equal(login.status, 200);
    assert.equal("password" in await login.json(), false);
    const own = await request("/api/user", "GET", undefined, alice.cookie);
    assert.equal(own.status, 200);
    const ownUser = await own.json();
    assert.equal("password" in ownUser, false);
    assert.equal(ownUser.email, "regression-alice@example.test");
    const assertPublic = (user: Record<string, unknown>) => {
      assert.equal("password" in user, false);
      assert.equal("email" in user, false);
      assert.equal("aiMatchingOptIn" in user, false);
    };
    assert.equal((await request("/api/ai/semantic-matches", "POST", {}, alice.cookie)).status, 403);
    const consent = await request("/api/profile", "PUT", { aiMatchingOptIn: true }, alice.cookie);
    assert.equal(consent.status, 200);
    assert.equal((await consent.json()).aiMatchingOptIn, true);
    const revoke = await request("/api/profile", "PUT", { aiMatchingOptIn: false }, alice.cookie);
    assert.equal((await revoke.json()).aiMatchingOptIn, false);
    const profile = await request(`/api/profile/${alice.user.id}`);
    assert.equal(profile.status, 200);
    assertPublic(await profile.json());
    const post = await request("/api/posts", "POST", { content: "Regression test post" }, alice.cookie);
    assert.equal(post.status, 201);
    const created = await post.json();
    assertPublic(created.user);
    const feed = await request("/api/posts");
    assertPublic((await feed.json()).find((p: { id: string }) => p.id === created.id).user);
    const comment = await request(`/api/posts/${created.id}/comments`, "POST", { content: "Test comment" }, bob.cookie);
    assert.equal(comment.status, 201);
    assertPublic((await comment.json()).user);
    const comments = await request(`/api/posts/${created.id}/comments`);
    assertPublic((await comments.json())[0].user);
    const matches = await request("/api/matches/suggestions", "GET", undefined, alice.cookie);
    assert.equal(matches.status, 200);
    const match = (await matches.json()).find((m: { user: { id: string } }) => m.user.id === bob.user.id);
    assert.ok(match);
    assertPublic(match.user);
    const messageBody = { receiverId: bob.user.id, content: "Hello" };
    assert.equal((await request("/api/messages", "POST", messageBody, alice.cookie)).status, 403);
    const requestPath = `/api/connections/${bob.user.id}`;
    const responsePath = `/api/connections/${alice.user.id}`;
    assert.equal((await request(requestPath, "POST", { action: "request" }, alice.cookie)).status, 200);
    assert.equal((await request(requestPath, "POST", { action: "accept" }, alice.cookie)).status, 409);
    assert.equal((await request(responsePath, "POST", { action: "accept" }, bob.cookie)).status, 200);
    const sent = await request("/api/messages", "POST", messageBody, alice.cookie);
    assert.equal(sent.status, 201);
    const conversations = await request("/api/conversations", "GET", undefined, alice.cookie);
    assertPublic((await conversations.json()).find((c: { user: { id: string } }) => c.user.id === bob.user.id).user);
    const read = await request(`/api/conversations/${alice.user.id}/read`, "POST", {}, bob.cookie);
    assert.equal(read.status, 200);
    assert.equal((await read.json()).count, 1);
    assert.equal((await request(responsePath, "POST", { action: "block" }, bob.cookie)).status, 200);
    assert.equal((await request("/api/messages", "POST", messageBody, alice.cookie)).status, 403);
    assert.equal((await request("/api/conversations/start", "POST", { userId: bob.user.id, message: "Hello" }, alice.cookie)).status, 403);
    assert.equal((await request(`/api/conversations/${bob.user.id}`, "GET", undefined, alice.cookie)).status, 403);
    assert.equal((await request(requestPath, "POST", { action: "unblock" }, alice.cookie)).status, 200);
    assert.equal((await request("/api/messages", "POST", messageBody, alice.cookie)).status, 403);
    const logout = await request("/api/logout", "POST", undefined, alice.cookie);
    assert.equal(logout.status, 200);
    assert.equal((await request("/api/user", "GET", undefined, alice.cookie)).status, 401);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
