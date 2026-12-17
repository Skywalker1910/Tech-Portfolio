import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { buildChunksFromDocuments } from "../lib/rag/knowledge";
import { loadPrivateCorpus } from "../lib/rag/private-corpus";
import { INTENT_CASES, evaluateIntentCase } from "../lib/rag/intent-evaluation";
import { mean, pairedDifference, quantile } from "../lib/rag/quality-metrics";

type Row=Awaited<ReturnType<typeof evaluateIntentCase>>;
function summarize(rows:Row[]){
  const measured=rows.flatMap(row=>row.metrics?[row.metrics]:[]);
  return {
    cases:rows.length,passed:rows.filter(row=>row.pass).length,
    intentAccuracy:mean(rows.map(row=>Number(row.intentCorrect))),
    entityCases:measured.length,precision:mean(measured.map(row=>row.precision)),recall:mean(measured.map(row=>row.recall)),
    f1:mean(measured.map(row=>row.f1)),exactSetRate:mean(measured.map(row=>Number(row.exact))),
    renderedLists:rows.filter(row=>row.renderedListCorrect!==null).length,
    renderedListAccuracy:mean(rows.flatMap(row=>row.renderedListCorrect===null?[]:[Number(row.renderedListCorrect)])),
    latencyP95Ms:quantile(rows.map(row=>row.durationMs),.95),
  };
}
async function main(){
  const corpus=buildChunksFromDocuments((await loadPrivateCorpus("private/rag/corpus.json")).documents);
  const baseline:Row[]=[],intent:Row[]=[];
  for(const fixture of INTENT_CASES){
    const settings={mode:"local" as const,ranking:"legacy" as const,topK:4};
    baseline.push(await evaluateIntentCase(fixture,corpus,{...settings,intentRouting:false}));
    intent.push(await evaluateIntentCase(fixture,corpus,{...settings,intentRouting:true}));
  }
  const families=[...new Set(INTENT_CASES.map(test=>test.family))];
  const toPaired=(rows:Row[])=>rows.flatMap(r=>r.metrics?[{id:r.id,family:r.family,value:r.metrics.recall}]:[]);
  const report={
    createdAt:new Date().toISOString(),corpusHash:createHash("sha256").update(JSON.stringify(corpus)).digest("hex"),
    cases:INTENT_CASES.length,mode:"offline-keyword-retrieval",
    baseline:summarize(baseline),intent:summarize(intent),
    entityRecallDelta:pairedDifference(toPaired(baseline),toPaired(intent)),
    categories:Object.fromEntries(families.map(family=>[family,{baseline:summarize(baseline.filter(r=>r.family===family)),intent:summarize(intent.filter(r=>r.family===family))}])),
    limitations:["Baseline scores measure entity coverage in retrieved passages. No baseline answers were generated.",
      "Catalog responses are evaluated directly. Detailed responses are evaluated at retrieval only.",
      "The source-reviewed fixture set is a regression suite; independent held-out labels and generated-answer evaluation are still needed."],
    rows:{baseline,intent},
  };
  await mkdir("private/rag/results",{recursive:true});
  await writeFile("private/rag/results/intent-comparison.json",JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({baseline:report.baseline,intent:report.intent,recallDelta:report.entityRecallDelta,
    failures:intent.filter(row=>!row.pass).map(row=>row.id)},null,2));
  if(intent.some(row=>!row.pass))process.exitCode=1;
}
main().catch(error=>{console.error(error instanceof Error?error.message:"Intent evaluation failed");process.exitCode=1;});
