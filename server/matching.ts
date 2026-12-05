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
export const tags = (u: Pick<User, "interests">) => [...new Set((u.interests ?? []).map(normalize).filter(Boolean))].sort().slice(0, 30);
const STOP_WORDS = new Set(["a","an","the","and","or","of","for","in","on","to","with","my","i","like","love","enjoy","de","la","le","les","des","et","du","un","une"]);
function tokens(interests: string[]) {
  return [...new Set(interests.flatMap(interest =>
    (interest.match(/[\p{L}\p{N}]+/gu) ?? []).map(word => word.length > 4 && word.endsWith("s") ? word.slice(0, -1) : word)
      .filter(word => word.length > 1 && !STOP_WORDS.has(word))
  ))];
}
const topics = (interests: string[]) => [...new Set(interests.flatMap(tag =>
  Object.entries(TOPICS).filter(([, values]) => values.includes(tag)).map(([name]) => name)))].sort();
function overlap(a: string[], b: string[]) {
  const union = new Set([...a, ...b]).size;
  return union ? Math.round(100 * a.filter(x => b.includes(x)).length / union) : 0;
}

export type Match = {
  user: User;
  compatibility: number;
  semanticScore: number; // Local NLP overlap or actual embedding cosine similarity.
  method: "local" | "embedding";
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
  const lexical = overlap(tokens(left), tokens(right));
  return {
    // Unknown tags should not lower identical profiles below 100%.
    compatibility: Math.max(Math.round(0.7 * exact + 0.3 * (leftTopics.length && rightTopics.length ? topic : exact)), Math.round(0.65 * lexical)),
    semanticScore: Math.max(topic, lexical),
    exactScore: exact,
    lexicalScore: lexical,
    shared,
    sharedTopics,
  };
}

export function describeMatch(current: User, user: User): Match {

    const scores = compareInterests(current, user);
    const interest = scores.shared[0];
    const topic = scores.sharedTopics[0];
    return {
      user, compatibility: scores.compatibility, semanticScore: scores.semanticScore, method: "local",
      matchReasons: [
        ...(scores.shared.length ? ["Shared interests: " + scores.shared.join(", ")] : []),
        ...(scores.sharedTopics.length ? ["Related topics: " + scores.sharedTopics.join(", ")] : []),
        ...(scores.lexicalScore > 0 && !scores.shared.length ? ["Your interest descriptions share vocabulary."] : []),
      ],
      conversationStarters: [
        interest ? `What got you interested in ${interest}?` : `What do you enjoy most about ${topic ?? "your interests"}?`,
        "What have you been exploring or learning about lately?",
      ],
      source: "local" as const,
    };
}
export function rankMatches(current: User, candidates: User[]): Match[] {
  if (!tags(current).length) return [];
  return candidates.filter(user => user.id !== current.id).map(user => describeMatch(current, user)).filter(match => match.compatibility > 0)
    .sort((a, b) => b.compatibility - a.compatibility || b.semanticScore - a.semanticScore || a.user.id.localeCompare(b.user.id))
    .slice(0, 10);
}

