import { createHash } from "node:crypto";
import type { User } from "@shared/schema";
import { compareInterests, describeMatch, rankMatches, tags, type Match } from "./matching";

// Provider is injectable: unit tests require no credentials or external calls.
type Embed = (texts: string[]) => Promise<number[][]>;
const TTL = 30 * 60_000;
const COOLDOWN = 60_000;
const MAX_CANDIDATES = 30;
const MAX_CACHE = 2000;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const profileText = (u: User) => tags(u).map(t => t.slice(0, 64)).join("\n");
const profileKey = (u: User) => hash("synq-semantic-v1:" + profileText(u));

function unitVector(values: number[]): Float32Array {
  if (!Array.isArray(values) || values.length < 2 || values.length > 3072 || !values.every(Number.isFinite)) throw Error("Invalid embedding");
  const norm = Math.hypot(...values);
  if (!Number.isFinite(norm) || norm <= 0) throw Error("Invalid embedding norm");
  return Float32Array.from(values, value => value / norm);
}
export function cosineSimilarity(a: ArrayLike<number>, b: ArrayLike<number>) {
  if (a.length !== b.length || !a.length) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) return 0;
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const norm = Math.sqrt(normA * normB);
  return norm && Number.isFinite(norm) ? Math.max(-1, Math.min(1, dot / norm)) : 0;
}

export function createSemanticMatchingService(embed?: Embed, clock = Date.now) {
  const cache = new Map<string, { vector: Float32Array; expires: number }>();
  const pending = new Map<string, Promise<void>>();
  const lastCall = new Map<string, number>();
  let calls: number[] = [];
  function cached(key: string) {
    const entry = cache.get(key);
    if (entry && entry.expires > clock()) return entry.vector;
    if (entry) cache.delete(key);
    return undefined;
  }
  function bounded<K, V>(map: Map<K, V>, key: K, value: V, max = MAX_CACHE) {
    map.delete(key); map.set(key, value);
    if (map.size > max) map.delete(map.keys().next().value!);
  }

  async function fill(actor: User, profiles: User[]) {
    if (!embed) return;
    const missing = new Map<string, string>();
    for (const profile of profiles) {
      const key = profileKey(profile);
      if (!cached(key)) missing.set(key, profileText(profile));
    }
    if (!missing.size) return;
    const key = hash(JSON.stringify([...missing.keys()].sort()));
    if (pending.has(key)) { await pending.get(key); return; }
    const now = clock();
    calls = calls.filter(t => now - t < COOLDOWN);
    const previous = lastCall.get(actor.id);
    if (calls.length >= 10 || pending.size >= 2 || (previous !== undefined && now - previous < COOLDOWN)) return;
    bounded(lastCall, actor.id, now);
    calls.push(now);
    const entries = [...missing.entries()];
    const run = Promise.resolve().then(async () => {
      const vectors = await embed(entries.map(([, text]) => text));
      if (!Array.isArray(vectors) || vectors.length !== entries.length) throw Error("Embedding count mismatch");
      const units = vectors.map(unitVector);
      if (units.some(v => v.length !== units[0].length)) throw Error("Embedding dimension mismatch");
      for (let i = 0; i < entries.length; i++) bounded(cache, entries[i][0], { vector: units[i], expires: clock() + TTL });
    }).catch(() => {
      // Fail closed to local ranking; never log profile texts or provider payloads.
    }).finally(() => pending.delete(key));
    pending.set(key, run);
    await run;
  }

  return {
    async find(current: User, candidates: User[], semantic = false): Promise<Match[]> {
      const local = rankMatches(current, candidates);
      if (!semantic || !embed || !current.aiMatchingOptIn || !profileText(current)) return local;
      const eligible = candidates.filter(u => u.id !== current.id && u.aiMatchingOptIn && profileText(u));
      if (!eligible.length) return local;
      // Reserve exploration slots for profiles with different wording, so AI can discover
      // relationships that the lexical shortlist would otherwise never see.
      const ranked = eligible.map(user => ({ user, score: compareInterests(current, user).compatibility }))
        .sort((a, b) => b.score - a.score || a.user.id.localeCompare(b.user.id));
      const best = ranked.filter(m => m.score > 0).slice(0, 20).map(m => m.user);
      const selected = new Set(best.map(u => u.id));
      const day = Math.floor(clock() / 86_400_000);
      const explore = eligible.filter(u => !selected.has(u.id)).map(user => ({
        user, order: hash(current.id + ":" + day + ":" + user.id),
      })).sort((a, b) => a.order.localeCompare(b.order)).slice(0, MAX_CANDIDATES - best.length).map(m => m.user);
      await fill(current, [current, ...best, ...explore]);
      const origin = cached(profileKey(current));
      if (!origin) return local;
      // Previously cached consenting profiles may also participate, without additional requests.
      const result: Match[] = [];
      for (const user of eligible) {
        const vector = cached(profileKey(user));
        if (!vector || vector.length !== origin.length) continue;
        const cosine = cosineSimilarity(origin, vector);
        if (cosine < 0.55) continue; // Initial heuristic; calibrate on real labeled data.
        const semanticScore = Math.round(100 * Math.max(0, cosine));
        const localMatch = describeMatch(current, user);
        result.push({
          ...localMatch,
          method: "embedding",
          semanticScore,
          compatibility: Math.round(0.7 * semanticScore + 0.3 * localMatch.compatibility),
          matchReasons: ["AI found similarity in the meaning of your listed interests.", ...localMatch.matchReasons],
        });
      }
      return result.length ? result.sort((a, b) => b.compatibility - a.compatibility || b.semanticScore - a.semanticScore || a.user.id.localeCompare(b.user.id)).slice(0, 10) : local;
    },
  };
}
