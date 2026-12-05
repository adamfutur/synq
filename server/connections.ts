import type { ConnectionAction, ConnectionStatus } from "@shared/connections";

export type Pair = {
  lowId: string;
  highId: string;
  requesterId: string | null;
  state: "none" | "pending" | "accepted" | "declined";
  lowBlocked: boolean;
  highBlocked: boolean;
};

export function emptyPair(a: string, b: string): Pair {
  if (a === b) throw new SocialError(400, "Choose another user");
  const [lowId, highId] = [a, b].sort();
  return { lowId, highId, requesterId: null, state: "none", lowBlocked: false, highBlocked: false };
}
export class SocialError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}
export function statusFor(pair: Pair, actor: string): ConnectionStatus {
  const own = actor === pair.lowId ? pair.lowBlocked : pair.highBlocked;
  const other = actor === pair.lowId ? pair.highBlocked : pair.lowBlocked;
  if (own) return "blocked";
  if (other) return "unavailable";
  if (pair.state === "pending") return pair.requesterId === actor ? "outgoing" : "incoming";
  return pair.state;
}
export function transition(pair: Pair, actor: string, action: ConnectionAction): Pair {
  if (actor !== pair.lowId && actor !== pair.highId) throw new SocialError(403, "Not permitted");
  const next = { ...pair };
  const ownBlock = actor === pair.lowId ? "lowBlocked" : "highBlocked";
  const status = statusFor(pair, actor);
  if (action === "block") {
    next[ownBlock] = true;
    next.state = "none";
    next.requesterId = null;
    return next;
  }
  if (action === "unblock") {
    next[ownBlock] = false;
    return next;
  }
  if (pair.lowBlocked || pair.highBlocked) throw new SocialError(403, "Connection unavailable");
  if (action === "request") {
    if (status === "outgoing" || status === "accepted") return next;
    if (status === "incoming") throw new SocialError(409, "Accept the incoming request instead");
    if (status === "declined") throw new SocialError(409, "This request was declined");
    next.requesterId = actor;
    next.state = "pending";
  } else if (action === "accept" || action === "decline") {
    if (status !== "incoming") throw new SocialError(409, "Only the recipient can respond to a pending request");
    next.state = action === "accept" ? "accepted" : "declined";
  } else if (action === "disconnect") {
    if (status !== "accepted" && status !== "outgoing") throw new SocialError(409, "No connection to remove");
    next.state = "none";
    next.requesterId = null;
  }
  return next;
}
export function requireAccepted(pair: Pair, actor: string) {
  if (statusFor(pair, actor) !== "accepted") throw new SocialError(403, "An accepted connection is required");
}
