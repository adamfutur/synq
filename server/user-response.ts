import type { User } from "@shared/schema";

// Explicit allowlist: never serialize database user records directly.
export function publicUser(user: User) {
  const { id, username, name, bio, avatar, interests, synqScore, createdAt } = user;
  return { id, username, name, bio, avatar, interests, synqScore, createdAt };
}

export function sessionUser(user: User) {
  return { ...publicUser(user), email: user.email, aiMatchingOptIn: user.aiMatchingOptIn };
}
