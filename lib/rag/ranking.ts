import type { PortfolioChunk, RetrievedChunk } from "./types";

export const RANKING_STRATEGIES = ["legacy", "bm25", "rrf", "rrf-mmr", "cross-encoder"] as const;
export type RankingStrategy = typeof RANKING_STRATEGIES[number];
export function isRankingStrategy(value: unknown): value is RankingStrategy {
  return typeof value === "string" && (RANKING_STRATEGIES as readonly string[]).includes(value);
}
const STOP = new Set("a an and are as at be by did do does for from has have he her him his how i in is it me of on or that the their them they this to was were what when where which who why with you your aditya more".split(" "));
export function terms(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+(?:[+#.-][a-z0-9+#]+)*/g) ?? []).filter(t => !STOP.has(t));
}

/** BM25 with length normalization. Scores are ranking signals, not probabilities. */
export function bm25(query: string, corpus: PortfolioChunk[], limit = 30): RetrievedChunk[] {
  const tokens = [...new Set(terms(query))];
  if (!tokens.length || !corpus.length) return [];
  const rows = corpus.map(chunk => ({ chunk, tokens: terms(`${chunk.title} ${chunk.section} ${chunk.content}`) }));
  const avg = rows.reduce((n, r) => n + r.tokens.length, 0) / rows.length || 1;
  const df = new Map(tokens.map(t => [t, rows.filter(r => r.tokens.includes(t)).length]));
  return rows.map(({ chunk, tokens: words }) => {
    const frequencies = new Map<string, number>();
    words.forEach(t => frequencies.set(t, (frequencies.get(t) ?? 0) + 1));
    const score = tokens.reduce((sum, t) => {
      const tf = frequencies.get(t) ?? 0;
      const idf = Math.log(1 + (corpus.length - df.get(t)! + 0.5) / (df.get(t)! + 0.5));
      return sum + idf * tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * words.length / avg));
    }, 0);
    return { ...chunk, score };
  }).filter(r => r.score > 0).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, limit);
}

/** Equal-weight reciprocal rank fusion avoids comparing incompatible score scales. */
export function reciprocalRankFusion(lists: RetrievedChunk[][], constant = 60): RetrievedChunk[] {
  const results = new Map<string, RetrievedChunk>();
  for (const list of lists) {
    const seen = new Set<string>();
    list.forEach((chunk, rank) => {
      if (seen.has(chunk.id)) return;
      seen.add(chunk.id);
      const previous = results.get(chunk.id);
      results.set(chunk.id, { ...chunk, score: (previous?.score ?? 0) + 1 / (constant + rank + 1) });
    });
  }
  return [...results.values()].sort((a, b) => b.score! - a.score! || a.id.localeCompare(b.id));
}

/** Optional MMR using lexical Jaccard redundancy; not embedding-based similarity. */
export function diversify(chunks: RetrievedChunk[], lambda = 0.85): RetrievedChunk[] {
  const remaining = [...chunks], selected: RetrievedChunk[] = [];
  const sets = new Map(chunks.map(c => [c.id, new Set(terms(c.content))]));
  const maximum = Math.max(...chunks.map(c => c.score ?? 0), 1e-9);
  while (remaining.length) {
    let best = 0, bestScore = -Infinity;
    remaining.forEach((c, i) => {
      const a = sets.get(c.id)!;
      const redundancy = Math.max(0, ...selected.map(s => {
        const b = sets.get(s.id)!;
        return [...a].filter(t => b.has(t)).length / (new Set([...a, ...b]).size || 1);
      }));
      const score = lambda * ((c.score ?? 0) / maximum) - (1 - lambda) * redundancy;
      if (score > bestScore) { best = i; bestScore = score; }
    });
    selected.push(remaining.splice(best, 1)[0]);
  }
  return selected;
}

export type Reranker = (query: string, candidates: RetrievedChunk[]) => Promise<RetrievedChunk[]>;

/** Strict pair scorer contract: one finite score per supplied ID, no generated text. */
export function validateRerank(candidates: RetrievedChunk[], scores: unknown): RetrievedChunk[] {
  if (!Array.isArray(scores) || scores.length !== candidates.length) throw new Error("Invalid reranker result count");
  const byId = new Map(candidates.map(c => [c.id, c]));
  const seen = new Set<string>();
  return scores.map(row => {
    if (!row || typeof row.id !== "string" || !byId.has(row.id) || seen.has(row.id) || typeof row.score !== "number" || !Number.isFinite(row.score)) throw new Error("Invalid reranker result");
    seen.add(row.id);
    return { ...byId.get(row.id)!, score: row.score };
  }).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

export async function configuredReranker(query: string, candidates: RetrievedChunk[]): Promise<RetrievedChunk[]> {
  const endpoint = process.env.RAG_RERANK_URL;
  if (!endpoint) throw new Error("Reranker is not configured");
  const url = new URL(endpoint);
  if (url.username || url.password || url.search || url.hash || (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) throw new Error("Invalid reranker endpoint");
  const response = await fetch(url, { method: "POST", redirect: "error", cache: "no-store",
    headers: { "Content-Type": "application/json", ...(process.env.RAG_RERANK_KEY ? { Authorization: `Bearer ${process.env.RAG_RERANK_KEY}` } : {}) },
    body: JSON.stringify({ query: query.slice(0, 4000), documents: candidates.map(c => ({ id: c.id, text: c.searchText })) }),
    signal: AbortSignal.timeout(2500) });
  if (!response.ok) throw new Error("Reranker request failed");
  const body = await response.text();
  if (body.length > 64000) throw new Error("Oversized reranker response");
  return validateRerank(candidates, JSON.parse(body).results);
}
