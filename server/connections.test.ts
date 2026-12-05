import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPair, statusFor, transition, requireAccepted } from "./connections";

test("recipient controls acceptance and either party can independently block", () => {
  let pair = emptyPair("b", "a");
  assert.equal(pair.lowId, "a");
  pair = transition(pair, "a", "request");
  assert.equal(statusFor(pair, "a"), "outgoing");
  assert.equal(statusFor(pair, "b"), "incoming");
  assert.throws(() => transition(pair, "a", "accept"));
  assert.throws(() => requireAccepted(pair, "a"));
  pair = transition(pair, "b", "accept");
  requireAccepted(pair, "a");
  pair = transition(pair, "a", "block");
  pair = transition(pair, "b", "block");
  pair = transition(pair, "a", "unblock");
  assert.equal(statusFor(pair, "a"), "unavailable");
  assert.throws(() => requireAccepted(pair, "b"));
  pair = transition(pair, "b", "unblock");
  assert.equal(statusFor(pair, "a"), "none");
  assert.throws(() => requireAccepted(pair, "a"));
});
test("declined requests cannot be resent and unauthorized transitions fail", () => {
  let pair = transition(emptyPair("a", "b"), "a", "request");
  assert.throws(() => transition(pair, "c", "accept"));
  pair = transition(pair, "b", "decline");
  assert.throws(() => transition(pair, "a", "request"));
  assert.throws(() => emptyPair("a", "a"));
});
