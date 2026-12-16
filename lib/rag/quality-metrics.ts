export type Qrel = { id: string; grade: 0 | 1 | 2 | 3 };
export type QualityCase = {
  id: string; family: string; split: "development" | "heldout";
  category: string; question: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  behavior: "answer" | "clarify" | "abstain" | "redirect";
  qrels: Qrel[]; reference: string; requiredFacts: string[]; forbiddenClaims: string[];
  origin?: string;
};

/** Incomplete judgments must be reported separately; unjudged docs score zero. */
export function retrievalMetrics(ids: string[], qrels: Qrel[], k: number) {
  if (!Number.isInteger(k) || k < 1) throw new Error("Invalid cutoff");
  const ranked = [...new Set(ids)].slice(0, k);
  const grades = new Map(qrels.map(q => [q.id, q.grade]));
  const relevant = qrels.filter(q => q.grade > 0).length;
  const hits = ranked.map(id => (grades.get(id) ?? 0) > 0);
  let count = 0, ap = 0;
  hits.forEach((hit, i) => { if (hit) { count++; ap += count / (i + 1); } });
  const dcg = (values: number[]) => values.reduce((n, g, i) => n + (2 ** g - 1) / Math.log2(i + 2), 0);
  const ideal = dcg(qrels.map(q => q.grade).sort((a, b) => b - a).slice(0, k));
  const first = hits.indexOf(true);
  return {
    precision: count / k,
    recall: relevant ? count / relevant : null,
    reciprocalRank: relevant ? first < 0 ? 0 : 1 / (first + 1) : null,
    averagePrecision: relevant ? ap / Math.min(relevant, k) : null,
    ndcg: ideal ? dcg(ranked.map(id => grades.get(id) ?? 0)) / ideal : null,
    hit: relevant ? Number(count > 0) : null,
    judgedFraction: ranked.length ? ranked.filter(id => grades.has(id)).length / ranked.length : null,
    empty: Number(ranked.length === 0),
  };
}

export function seededRandom(seed = 42) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}
export function mean(values: number[]) { return values.length ? values.reduce((a,b) => a+b,0) / values.length : null; }
export function quantile(values: number[], p: number) {
  const sorted = [...values].sort((a,b) => a-b);
  return sorted.length ? sorted[Math.min(sorted.length-1, Math.max(0, Math.ceil(p * sorted.length)-1))] : null;
}

/** Resample question families, preserving correlated paraphrases within a family. */
export function bootstrap(values: Array<{ family: string; value: number }>, samples = 2000, seed = 42) {
  const groups = new Map<string, number[]>();
  values.forEach(v => groups.set(v.family, [...(groups.get(v.family) ?? []), v.value]));
  const families = [...groups.values()], random = seededRandom(seed);
  const estimates: number[] = [];
  if (!families.length) return { mean: null, lower: null, upper: null, families: 0 };
  for (let n=0; n<samples; n++) {
    const draw = Array.from({length:families.length}, () => families[Math.floor(random()*families.length)]).flat();
    estimates.push(mean(draw)!);
  }
  return { mean: mean(values.map(v=>v.value)), lower: quantile(estimates,.025), upper: quantile(estimates,.975), families:families.length };
}

export function pairedDifference(baseline: Array<{id:string;family:string;value:number}>, candidate: Array<{id:string;family:string;value:number}>) {
  const reference = new Map(baseline.map(row => [row.id, row]));
  if (baseline.length !== candidate.length || new Set(candidate.map(r=>r.id)).size !== candidate.length || reference.size !== baseline.length) throw new Error("Paired comparison requires identical cases");
  return bootstrap(candidate.map(row => {
    const base = reference.get(row.id);
    if (!base || base.family !== row.family) throw new Error("Paired comparison case mismatch");
    return { family:row.family, value:row.value-base.value };
  }));
}

export function validateCases(cases: QualityCase[], chunkIds: Set<string>) {
  const ids = new Set<string>(), families = new Map<string,string>();
  for (const row of cases) {
    if (!row.id || ids.has(row.id) || !row.family || !row.question?.trim() || !row.reference?.trim() || !["development","heldout"].includes(row.split) || !["answer","clarify","abstain","redirect"].includes(row.behavior)) throw new Error("Invalid evaluation case");
    ids.add(row.id);
    if (families.has(row.family) && families.get(row.family) !== row.split) throw new Error("Question family leaks across splits");
    families.set(row.family,row.split);
    if (!Array.isArray(row.qrels) || new Set(row.qrels.map(q=>q.id)).size !== row.qrels.length || row.qrels.some(q=>!chunkIds.has(q.id) || ![0,1,2,3].includes(q.grade))) throw new Error("Invalid or stale relevance judgments");
    if (row.behavior === "answer" && !row.qrels.some(q=>q.grade>0)) throw new Error("Answerable case has no gold evidence");
  }
}

export type AnswerAssessment = {
  claims: Array<{ claim:string; supported:boolean }>;
  requiredFacts: Array<{ fact:string; covered:boolean }>;
  relevant: boolean; behaviorCorrect: boolean; forbiddenClaimPresent: boolean;
};
/** Human or model annotations; never mislabel string overlap as faithfulness. */
export function answerMetrics(review: AnswerAssessment) {
  return { faithfulness: mean(review.claims.map(c=>Number(c.supported))),
    completeness: mean(review.requiredFacts.map(f=>Number(f.covered))),
    relevance:Number(review.relevant), behaviorAccuracy:Number(review.behaviorCorrect),
    forbiddenClaimRate:Number(review.forbiddenClaimPresent) };
}

export function parseAnswerAssessment(text:string, requiredFacts:string[]):AnswerAssessment {
  const value = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as AnswerAssessment;
  if (!value || !Array.isArray(value.claims) || !Array.isArray(value.requiredFacts) ||
    value.claims.length > 40 || value.claims.some(c=>!c || typeof c.claim!=="string" || !c.claim.trim() || typeof c.supported!=="boolean") ||
    value.requiredFacts.length>20 ||
    (requiredFacts.length>0 && value.requiredFacts.length!==requiredFacts.length) ||
    value.requiredFacts.some((f,i)=>!f || typeof f.fact!=="string" || !f.fact.trim() ||
      (requiredFacts.length>0 && f.fact!==requiredFacts[i]) || typeof f.covered!=="boolean") ||
    [value.relevant,value.behaviorCorrect,value.forbiddenClaimPresent].some(field=>typeof field!=="boolean")) {
    throw new Error("Invalid claim-level answer judgment");
  }
  return value;
}
