import type { User } from "@shared/schema";

// Stable Jaccard similarity. This is interest overlap, not a prediction of relationship success.
export function compatibilityScore(a: Pick<User, "interests">, b: Pick<User, "interests">): number {
  const normalize = (values: string[] | null) =>
    new Set((values ?? []).map(value => value.trim().toLowerCase()).filter(Boolean));
  const left = normalize(a.interests), right = normalize(b.interests);
  const union = new Set([...left, ...right]).size;
  if (!union) return 0;
  const common = [...left].filter(value => right.has(value)).length;
  return Math.round(100 * common / union);
}
