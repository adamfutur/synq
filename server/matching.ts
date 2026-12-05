import { createHash } from "node:crypto";
import { z } from "zod";
import type { User } from "@shared/schema";

const TOPICS: Record<string, string[]> = {
  tech: ["technology", "coding", "programming", "software", "ai", "artificial intelligence", "innovation", "computer science", "web development"],
  creative: ["art", "design", "illustration", "drawing", "painting", "photography", "creative writing", "writing"],
  outdoors: ["hiking", "nature", "camping", "outdoors", "travel", "mountaineering"],
  wellness: ["fitness", "yoga", "running", "sports", "health", "mindfulness", "meditation"],
  entertainment: ["movies", "cinema", "film", "gaming", "video games", "music", "dancing"],
  food: ["cooking", "food", "baking", "nutrition", "recipes"],
  learning: ["science", "reading", "books", "education", "history", "languages"],
  environment: ["sustainability", "environment", "gardening", "botany", "ecology"],
};
const normalize = (s: string) => s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
const tags = (u: Pick<User, "interests">) => [...new Set((u.interests ?? []).map(normalize).filter(Boolean))].sort().slice(0, 30);
const topics = (interests: string[]) => [...new Set(interests.flatMap(tag =>
  Object.entries(TOPICS).filter(([, values]) => values.includes(tag)).map(([name]) => name)))].sort();
function overlap(a: string[], b: string[]) {
  const union = new Set([...a, ...b]).size;
  return union ? Math.round(100 * a.filter(x => b.includes(x)).length / union) : 0;
}

export type Match = {
  user: User;
  compatibility: number;
  semanticScore: number; // Legacy API name: topic overlap, not an embedding or AI prediction.
  matchReasons: string[];
  conversationStarters: string[];
  source: "local" | "ai";
};
export type MatchProfile = Pick<User, "id" | "interests">;

export function compareInterests(a: MatchProfile, b: MatchProfile) {
  const left = tags(a), right = tags(b);
  const shared = left.filter(tag => right.includes(tag));
  const leftTopics = topics(left), rightTopics = topics(right);
  const sharedTopics = leftTopics.filter(topic => rightTopics.includes(topic));
  const exact = overlap(left, right);
  const topic = overlap(leftTopics, rightTopics);
  return {
    // Unknown tags should not lower identical profiles below 100%.
    compatibility: Math.round(0.7 * exact + 0.3 * (leftTopics.length && rightTopics.length ? topic : exact)),
    semanticScore: topic,
    shared,
    sharedTopics,
  };
}

export function rankMatches(current: User, candidates: User[]): Match[] {
  if (!tags(current).length) return [];
  return candidates.filter(user => user.id !== current.id).map(user => {
    const scores = compareInterests(current, user);
    const interest = scores.shared[0];
    const topic = scores.sharedTopics[0];
    return {
      user, compatibility: scores.compatibility, semanticScore: scores.semanticScore,
      matchReasons: [
        ...(scores.shared.length ? ["Shared interests: " + scores.shared.join(", ")] : []),
        ...(scores.sharedTopics.length ? ["Related topics: " + scores.sharedTopics.join(", ")] : []),
      ],
      conversationStarters: [
        interest ? `What got you interested in ${interest}?` : `What do you enjoy most about ${topic ?? "your interests"}?`,
        "What have you been exploring or learning about lately?",
      ],
      source: "local" as const,
    };
  }).filter(match => match.compatibility > 0)
    .sort((a, b) => b.compatibility - a.compatibility || b.semanticScore - a.semanticScore || a.user.id.localeCompare(b.user.id))
    .slice(0, 10);
}

const resultSchema = z.object({ entries: z.array(z.object({
  candidate: z.number().int().min(0).max(9),
  starters: z.array(z.string().trim().min(1).max(240)).min(1).max(3),
})).max(10) });
type Entry = z.infer<typeof resultSchema>["entries"][number];
export type Batch = { interests: string[]; candidates: { candidate: number; interests: string[] }[] };
type Generate = (batch: Batch) => Promise<unknown>;
type Cached = { until: number; entries: Entry[] };
const TEN_MINUTES = 600_000;
const ONE_MINUTE = 60_000;

// Bounded process-local cache and spend controls. For multiple replicas use a shared limiter/cache.
export function createMatchingService(generate?: Generate, clock = Date.now) {
  const cache = new Map<string, Cached>();
  const pending = new Map<string, Promise<Entry[]>>();
  const lastRequest = new Map<string, number>();
  let recent: number[] = [];

  function boundedSet<K, V>(map: Map<K, V>, key: K, value: V) {
    map.delete(key);
    map.set(key, value);
    if (map.size > 1000) map.delete(map.keys().next().value!);
  }

  async function enrich(current: User, matches: Match[]) {
    if (!generate || !matches.length) return matches;
    // Only public, explicitly listed interests; no names, IDs, bios, emails, passwords or DMs.
    const batch: Batch = { interests: tags(current), candidates: matches.map((m, candidate) => ({ candidate, interests: tags(m.user) })) };
    const key = createHash("sha256").update(JSON.stringify([current.id, matches.map(m => m.user.id), batch])).digest("hex");
    const now = clock();
    const cached = cache.get(key);
    let entries: Entry[];
    if (cached && cached.until > now) entries = cached.entries;
    else if (pending.has(key)) entries = await pending.get(key)!;
    else {
      recent = recent.filter(t => now - t < ONE_MINUTE);
      const previous = lastRequest.get(current.id);
      if (pending.size >= 2 || recent.length >= 20 || (previous !== undefined && now - previous < ONE_MINUTE)) return matches;
      boundedSet(lastRequest, current.id, now);
      recent.push(now);
      const work = Promise.resolve().then(() => generate(batch)).then(raw => {
        const validated = resultSchema.parse(raw).entries;
        const seen = new Set<number>();
        const usable = validated.filter(entry => entry.candidate < matches.length && !seen.has(entry.candidate) && !!seen.add(entry.candidate));
        boundedSet(cache, key, { until: clock() + TEN_MINUTES, entries: usable });
        return usable;
      }).catch(() => {
        boundedSet(cache, key, { until: clock() + ONE_MINUTE, entries: [] });
        return [];
      }).finally(() => pending.delete(key));
      pending.set(key, work);
      entries = await work;
    }
    const byIndex = new Map(entries.map(entry => [entry.candidate, entry.starters]));
    return matches.map((match, index) => {
      const starters = byIndex.get(index);
      return starters ? { ...match, conversationStarters: starters, source: "ai" as const } : match;
    });
  }
  return {
    async find(current: User, candidates: User[], enhance = false) {
      const ranked = rankMatches(current, candidates);
      return enhance ? enrich(current, ranked) : ranked;
    },
  };
}
