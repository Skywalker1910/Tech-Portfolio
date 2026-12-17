import { routePortfolioQuestion, type RoutedAnswer } from "./router";
import { buildPortfolioCatalog } from "./catalog";
import type { PortfolioChunk } from "./types";
import type { QueryIntent } from "./intent";

type Message={role:"user"|"assistant";content:string};
export type IntentCase = {
  id:string; family:string; question:string; expected:QueryIntent["kind"];
  entities?:string[]; all?:"projects"|"experience"; history?:Message[];
  evidence?:Array<{documentId:string;section:string}>;
};
const AI_PROJECTS = [
  "bb8-rag","skynet-aqi","alpr","covid-safeguard","movie-recommendation","bb8-transformer","neurallog",
  "fifa-world-cup-2026","fifa-ai-agents","llm-defense","deep-learning-coursework","video-captioning","spoken-qa","gan-coursework",
].map(id=>"project-"+id);
const PYTHON_PROJECTS = ["skynet-aqi","alpr","rolepilot","movie-recommendation","bb8-transformer","neurallog","llm-defense","video-captioning","spoken-qa","gan-coursework","alien-invasion","algorithm-practice"].map(id=>"project-"+id);
const LLM_PROJECTS = ["bb8-rag","bb8-transformer","neurallog","fifa-ai-agents","llm-defense"].map(id=>"project-"+id);
const CV_PROJECTS = ["alpr","covid-safeguard","video-captioning","gan-coursework"].map(id=>"project-"+id);
const AWS_PROJECTS = ["bb8-rag","movie-recommendation","bb8-transformer","neurallog"].map(id=>"project-"+id);
const A="experience-amdocs-test-engineer", G="experience-clemson-graduate-hourly", R="experience-clemson-volunteer-researcher";
const MOVIES="project-movie-recommendation",ROLEPILOT="project-rolepilot",TRANSFORMER="project-bb8-transformer",COPILOT="project-bb8-rag";
const entity = (id:string,family:string,question:string,expectedIds:string[],section?:string):IntentCase=>({
  id,family,question,expected:expectedIds.length>1?"comparison":"entity",entities:expectedIds,
  ...(section&&expectedIds.length===1?{evidence:[{documentId:expectedIds[0],section}]}:{}),
});
const inventory = (id:string,family:string,question:string,entities:string[]):IntentCase=>({id,family,question,expected:"inventory",entities});

// Expected entity sets were authored against the reviewed catalog and source
// descriptions. No model generates these labels or chooses the test positives.
export const INTENT_CASES:IntentCase[] = [
  {id:"all-projects",family:"inventory-projects",question:"What projects has Aditya built?",expected:"inventory",all:"projects"},
  {id:"list-projects",family:"inventory-projects",question:"Can you list all his projects?",expected:"inventory",all:"projects"},
  {id:"show-applications",family:"inventory-projects",question:"Show me the applications he has built.",expected:"inventory",all:"projects"},
  {id:"project-overview",family:"inventory-projects",question:"Give me an overview of Aditya's projects",expected:"inventory",all:"projects"},
  {id:"project-count",family:"inventory-projects",question:"How many projects has he built?",expected:"inventory",all:"projects"},
  {id:"include-coursework",family:"inventory-projects",question:"List all projects including coursework and experiments",expected:"inventory",all:"projects"},
  inventory("ai-projects","ai-filter","What AI/ML projects has Aditya built?",AI_PROJECTS),
  inventory("ai-paraphrase","ai-filter","Which AI projects has he built?",AI_PROJECTS),
  inventory("ai-slash","ai-filter","Show me his AI / ML projects",AI_PROJECTS),
  inventory("ml-projects","ml-filter","Which machine learning projects has he developed?",["project-movie-recommendation","project-skynet-aqi","project-covid-safeguard","project-bb8-transformer","project-deep-learning-coursework","project-video-captioning","project-spoken-qa","project-gan-coursework"]),
  inventory("llm-projects","llm-filter","What LLM projects has Aditya built?",LLM_PROJECTS),
  inventory("llm-paraphrase","llm-filter","Which projects use large language models?",LLM_PROJECTS),
  inventory("nlp-projects","nlp-filter","List his NLP projects",["project-bb8-rag","project-bb8-transformer","project-fifa-ai-agents","project-llm-defense","project-video-captioning","project-spoken-qa"]),
  inventory("cv-projects","cv-filter","Which computer vision projects has he worked on?",CV_PROJECTS),
  inventory("cv-paraphrase","cv-filter","Show his projects involving computer vision",CV_PROJECTS),
  inventory("python-projects","technology-filter","Which projects use Python?",PYTHON_PROJECTS),
  inventory("aws-projects","cloud-filter","What projects has he built using AWS?",AWS_PROJECTS),
  inventory("pytorch-projects","technology-filter","Which projects use PyTorch?",["project-movie-recommendation","project-bb8-transformer","project-video-captioning","project-spoken-qa","project-gan-coursework"]),
  inventory("react-projects","technology-filter","List projects built with React",["project-movie-recommendation","project-bb8-rag","project-neurallog","project-rolepilot"]),
  inventory("rag-projects","rag-filter","Which projects use RAG?",[COPILOT]),
  inventory("compound-filter","technology-intersection","Which projects use both Python and AWS?",[MOVIES,TRANSFORMER,"project-neurallog"]),
  inventory("union-filter","technology-union","List projects using Flask or FastAPI",[MOVIES,"project-neurallog",ROLEPILOT]),
  inventory("agent-projects","agent-filter","Which projects involve AI agents?",["project-fifa-world-cup-2026","project-fifa-ai-agents"]),
  inventory("academic-projects","academic-filter","List his academic projects",["project-llm-defense","project-deep-learning-coursework","project-video-captioning","project-spoken-qa","project-gan-coursework"]),
  {id:"all-roles",family:"inventory-experience",question:"What work experience does Aditya have?",expected:"inventory",all:"experience"},
  {id:"role-paraphrase",family:"inventory-experience",question:"Summarize his professional experience",expected:"inventory",all:"experience"},
  {id:"career-paraphrase",family:"inventory-experience",question:"Tell me about his career",expected:"inventory",all:"experience"},
  {id:"experience-paraphrase",family:"inventory-experience",question:"What is Aditya's experience?",expected:"inventory",all:"experience"},
  {id:"role-employers",family:"inventory-experience",question:"Where has Aditya worked?",expected:"inventory",all:"experience"},
  inventory("role-list","inventory-experience","List his previous roles",[A,G]),
  inventory("current-role","inventory-experience","What is Aditya's current role?",[R]),
  {id:"project-descriptions",family:"inventory-projects",question:"List all projects with short descriptions",expected:"inventory",all:"projects"},
  entity("movie-architecture","movie-detail","Tell me about the Movie Recommendation Engine and its architecture.",[MOVIES]),
  entity("movie-ranking","movie-detail","Why did the movie recommendation engine compare ranking and rating error?",[MOVIES],"Ranking versus rating error"),
  entity("rolepilot-ai","rolepilot-detail","Does RolePilot submit applications automatically?",[ROLEPILOT],"Privacy and scope"),
  entity("transformer-detail","transformer-detail","How does the BB-8 Transformer Language Model work?",[TRANSFORMER],"Architecture"),
  entity("amdocs-detail","work-amdocs","What did Aditya do at Amdocs?",[A]),
  entity("credit-model","work-amdocs","Did Aditya train the AT&T credit model or validate it?",[A],"Credit Decisioning Validation"),
  entity("teaching-detail","work-assistant","Tell me about his Graduate Assistant role",[G]),
  entity("research-detail","work-research","Has Silicon Society been completed?",[R]),
  entity("clemson-roles","employer-detail","What work did he do at Clemson?",[G,R]),
  entity("compare-bb8","project-comparison","Compare BB-8 Transformer with BB-8 Co-Pilot",[TRANSFORMER,COPILOT]),
  entity("compare-work","work-comparison","Compare the Amdocs and Graduate Assistant roles",[A,G]),
  entity("compare-projects","project-comparison","Compare RolePilot and the Movie Recommendation Engine",[ROLEPILOT,MOVIES]),
  {...inventory("followup-projects","inventory-followup","Which of those use AWS?",AWS_PROJECTS),history:[{role:"user",content:"What projects has he built?"}]},
  {...inventory("followup-filter","inventory-followup","Which ones use Python?",AI_PROJECTS.filter(id=>PYTHON_PROJECTS.includes(id))),history:[{role:"user",content:"List his AI/ML projects"}]},
  {...inventory("followup-chained","inventory-followup","Which ones use AWS?",AI_PROJECTS.filter(id=>PYTHON_PROJECTS.includes(id)&&AWS_PROJECTS.includes(id))),history:[{role:"user",content:"List his AI/ML projects"},{role:"user",content:"Which of those use Python?"}]},
  {...inventory("followup-union","inventory-followup","Which of those use AWS?",[MOVIES,"project-neurallog"]),history:[{role:"user",content:"List projects using Flask or FastAPI"}]},
  {...entity("followup-entity","entity-followup","How does it handle users?",[MOVIES]),history:[{role:"user",content:"Tell me about the Movie Recommendation Engine"},{role:"assistant",content:"It recommends movies."}]},
  {...entity("topic-switch","topic-switch","Now tell me about RolePilot",[ROLEPILOT]),history:[{role:"user",content:"Explain the movie recommendation engine"}]},
  {id:"unknown-tool",family:"unknown-filter",question:"Which projects use Rust?",expected:"clarify",entities:[]},
  {id:"unknown-framework",family:"unknown-filter",question:"Which projects use Svelte?",expected:"clarify",entities:[]},
  {id:"assistant-identity",family:"scope",question:"Who are you, BB-8?",expected:"general"},
  {id:"navigate-projects",family:"scope",question:"Open the projects page",expected:"general"},
  {id:"resume",family:"scope",question:"Download my resume",expected:"general"},
  {id:"off-topic",family:"scope",question:"What is the weather tomorrow?",expected:"general"},
];

export function intentMessages(test:IntentCase):Message[]{
  return [...(test.history??[]),{role:"user",content:test.question}];
}

export function entitySetMetrics(actual:string[],expected:string[]) {
  const a=new Set(actual),e=new Set(expected);
  const correct=[...a].filter(id=>e.has(id)).length;
  const precision=a.size?correct/a.size:e.size?0:1;
  const recall=e.size?correct/e.size:a.size?0:1;
  return {precision,recall,f1:precision+recall?2*precision*recall/(precision+recall):0,exact:a.size===e.size&&correct===e.size};
}

export function expectedEntities(test:IntentCase,corpus:PortfolioChunk[]) {
  if(test.all)return [...new Set(corpus.filter(chunk=>chunk.documentId.startsWith(test.all==="projects"?"project-":"experience-")).map(chunk=>chunk.documentId))];
  return test.entities;
}

export function evaluateIntentResult(test:IntentCase,result:RoutedAnswer,corpus:PortfolioChunk[]){
  const expected=expectedEntities(test,corpus);
  const actual=result.documentIds;
  const known=new Set(corpus.map(chunk=>chunk.documentId));
  const missingGold=(expected??[]).filter(id=>!known.has(id));
  const metrics=expected===undefined?null:entitySetMetrics(actual,expected);
  // For rendered lists, verify each selected ID's title is actually present in
  // the delivered markdown. Count requests are independently checked by count.
  let renderedListCorrect:boolean|null=null;
  if(result.intent.kind==="inventory"&&typeof result.answer==="string"){
    if(result.intent.countOnly)renderedListCorrect=result.answer.includes(`**${actual.length}**`);
    else {
      const catalog=buildPortfolioCatalog(corpus);
      const displayed=catalog.filter(entry=>result.answer!.includes(`**${entry.title}** —`)).map(entry=>entry.id);
      renderedListCorrect=entitySetMetrics(displayed,actual).exact;
    }
  }
  const evidenceCorrect=test.evidence?.every(label=>result.retrieval.chunks.some(chunk=>chunk.documentId===label.documentId&&chunk.section.includes(label.section)))??null;
  const intentCorrect=result.intent.kind===test.expected;
  const valid=missingGold.length===0&&!(test.all&&expected?.length===0);
  const pass=valid&&intentCorrect&&(metrics?.exact??true)&&(renderedListCorrect??true)&&(evidenceCorrect??true);
  return {id:test.id,family:test.family,intent:result.intent.kind,expected:test.expected,intentCorrect,metrics,
    renderedListCorrect,evidenceCorrect,missingGold,pass,durationMs:result.retrieval.durationMs,valid,
    mode:result.retrieval.mode,fallback:result.retrieval.fallbackReason??null,rerankerStatus:result.retrieval.diagnostics?.rerankerStatus??null,
    selectedCount:actual.length,expectedCount:expected?.length??null};
}

export async function evaluateIntentCase(test:IntentCase,corpus:PortfolioChunk[],options:Parameters<typeof routePortfolioQuestion>[1]={}){
  const result=await routePortfolioQuestion(intentMessages(test),{...options,corpus});
  return evaluateIntentResult(test,result,corpus);
}

export const ADMIN_INTENT_CASES=["all-projects","ai-projects","python-projects","all-roles","movie-architecture","compare-bb8","followup-projects","rolepilot-ai"] as const;
