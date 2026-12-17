import type { CatalogEntry } from "./catalog";

type Message = {role:string;content:string};
type InventoryIntent = {kind:"inventory"; subject:"projects"|"experience"; filters:string[]; groups?:string[]; any:boolean; countOnly:boolean; within?:InventoryIntent};
export type QueryIntent =
  | InventoryIntent
  | {kind:"entity"|"comparison"; documentIds:string[]; query:string}
  | {kind:"clarify"; message:string}
  | {kind:"general"; query:string};

const filterPatterns: Record<string,RegExp> = {
  ai:/\b(?:ai\s*\/\s*ml|artificial intelligence|ai|machine learning|ml)\b/i,
  "machine-learning":/\b(?:machine learning|ml)\b/i,
  "deep-learning":/\bdeep learning\b/i,
  llm:/\b(?:llms?|large language models?|generative ai|gen\s*ai)\b/i,
  nlp:/\b(?:nlp|natural language processing)\b/i,
  rag:/\b(?:rag|retrieval augmented generation|retrieval-augmented generation)\b/i,
  embeddings:/\b(?:embeddings?|vector search)\b/i,
  "computer-vision":/\bcomputer vision\b/i,
  ocr:/\b(?:ocr|optical character recognition)\b/i,
  agents:/\b(?:ai agents?|agentic ai|multi-agent systems?)\b/i,
  recommenders:/\b(?:recommenders?|recommendation systems?)\b/i,
  "ai-integration":/\b(?:ai integrations?|ai-assisted|ai features?)\b/i,
  "ai-security":/\b(?:ai security|llm (?:security|defense))\b/i,
  "ml-evaluation":/\b(?:ml evaluation|llm evals?|model validation)\b/i,
  "data-science":/\bdata science\b/i,
  analytics:/\b(?:analytics|data analysis)\b/i,
  python:/\bpython\b/i, pytorch:/\bpytorch\b/i, tensorflow:/\btensorflow\b/i,
  "scikit-learn":/\b(?:scikit-learn|sklearn)\b/i,
  lightgbm:/\blightgbm\b/i, transformers:/\btransformers?\b/i, gans:/\bgans?\b/i,
  opencv:/\bopencv\b/i, react:/\breact\b/i, nextjs:/\bnext(?:\.?js)\b/i,
  typescript:/\btypescript\b/i, javascript:/\bjavascript\b/i, nodejs:/\bnode(?:\.?js)\b/i,
  flask:/\bflask\b/i, fastapi:/\bfastapi\b/i, backend:/\bbackend\b/i,
  sql:/\bsql\b/i, sqlite:/\bsqlite\b/i, postgresql:/\b(?:postgres|postgresql)\b/i,
  dynamodb:/\bdynamodb\b/i, s3:/\b(?:amazon s3|s3 vectors|s3)\b/i, aws:/\b(?:aws|amazon web services)\b/i,
  openai:/\bopenai\b/i, docker:/\bdocker\b/i, deployment:/\b(?:deployed|deployment|production)\b/i,
  testing:/\b(?:test automation|software testing)\b/i, selenium:/\bselenium\b/i, splunk:/\bsplunk\b/i,
  nbgrader:/\bnbgrader\b/i, hpc:/\b(?:hpc|palmetto)\b/i, vllm:/\bvllm\b/i, litellm:/\blitellm\b/i,
  pygame:/\bpygame\b/i, games:/\b(?:games?|arcade)\b/i,
};
const inventoryCue = /\b(?:what|which|where|list|show|summari[sz]e|overview|tell me|how many|all|name|explore)\b/i;
const projectCue = /\b(?:projects|applications|apps|personal projects|portfolio work)\b/i;
const roleCue = /\b(?:work experience|professional experience|employment history|career history|career journey|professional journey|career overview|current role|previous roles|roles|jobs|work history|career summary|professional background|(?:his|aditya['’]s) (?:experience|career)|experience does (?:aditya|he) have|where (?:has|did) (?:aditya|he) work(?:ed)?|where (?:is) (?:aditya|he) (?:currently )?working)\b/i;
const compareCue = /\b(?:compare|comparison|difference|differ|versus|vs\.?|similarities|both)\b/i;
const detailCue = /\b(?:architecture|implementation|how (?:does|did|was|were)|metrics?|benchmark|scores?|results?|technical details|performance|how it works|source code)\b/i;
const continuation = /\b(?:which (?:of )?(?:those|these|ones)|which ones|among (?:those|these)|what about (?:his |the )?|filter (?:them|those)|of (?:them|those|these))\b/i;
const pronoun = /\b(?:it|that|this project|that project|there|that role|the project|the role|its|their)\b/i;

function normalized(text:string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}

function mentions(text:string, alias:string) {
  return ` ${normalized(text)} `.includes(` ${normalized(alias)} `);
}

function namedEntries(query:string,catalog:CatalogEntry[]) {
  // BB-8 alone denotes the assistant. "FIFA" alone could mean either project.
  return catalog.filter(entry=>[entry.title,...entry.aliases].some(alias=>mentions(query,alias)));
}

function filtersFor(query:string) {
  const tags=Object.entries(filterPatterns).filter(([,pattern])=>pattern.test(query)).map(([tag])=>tag);
  if(tags.includes("ai") && tags.includes("machine-learning") && /\b(?:ai\s*\/\s*ml|ai\s+and\s+ml|ai\s+or\s+ml)\b/i.test(query)) return tags.filter(tag=>tag!=="machine-learning");
  if(tags.includes("machine-learning") && !/\b(?:ai|artificial intelligence)\b/i.test(query)) return tags.filter(tag=>tag!=="ai");
  return tags;
}

function inventoryIntent(query:string, subject:"projects"|"experience"):QueryIntent {
  const filters=filtersFor(query);
  if(subject==="experience"){
    if(/\b(?:previous|past|former)\b/i.test(query))filters.push("past-role");
    else if(/\b(?:current|currently)\b/i.test(query))filters.push("current-role");
  }
  const explicitFilter= /\b(?:use|uses|using|written in|built with|built using|powered by|with|involving|based on|implemented in|related to)\b/i.test(query);
  const formatRequest=/\bwith (?:a |short |brief |one[- ]line |concise )*(?:descriptions?|summar(?:y|ies)|links?)\b/i.test(query);
  const unknownTech=/\b(?:rust|golang|swift|kotlin|ruby|scala|haskell|cobol|solidity|quantum computing|blockchain|angular|vue|spring boot|mongodb|kubernetes)\b/i.test(query);
  if (unknownTech || (explicitFilter && !filters.length && !formatRequest) ||
      /\b(?:except|excluding|without|not using|do not use|does not use)\b/i.test(query)) return {
    kind:"clarify",message:"Which documented technology or area would you like to filter by? I can list his projects by areas such as AI/ML, computer vision, LLMs, Python, or AWS.",
  };
  const groups=subject==="projects" && /\b(?:academic|coursework|case studies|research projects|experiments|assignments)\b/i.test(query)
    && !/\b(?:all|every|including|include)\b/i.test(query)?["academic"]:undefined;
  return {kind:"inventory",subject,filters,groups,any:/\bor\b/i.test(query),countOnly:/\bhow many\b/i.test(query)};
}

export function classifyPortfolioQuery(messages:Message[],catalog:CatalogEntry[]):QueryIntent {
  const userMessages=messages.filter(message=>message.role==="user");
  const question=userMessages.at(-1)?.content.trim()??"";
  const previous=userMessages.at(-2)?.content??"";
  if(!question)return {kind:"general",query:question};
  if(/\b(?:open|navigate|go to|visit|show me the|link to)\b/i.test(question)&&/\b(?:page|section|resume|website|github|linkedin)\b/i.test(question))return {kind:"general",query:question};
  let named=namedEntries(question,catalog);
  const namesClemson=/\bclemson\b/i.test(question);
  if(!named.length&&namesClemson&&!projectCue.test(question)&&/\b(?:work|research|experience|role|assistant|job|teach|teaching|contributions)\b/i.test(question)){
    if(/\bresearch\b/i.test(question))named=catalog.filter(e=>e.id==="experience-clemson-volunteer-researcher");
    else if(/\b(?:teach(?:ing)?|assistant|course|grading)\b/i.test(question))named=catalog.filter(e=>e.id==="experience-clemson-graduate-hourly");
    else named=catalog.filter(e=>e.id.startsWith("experience-clemson-"));
  }
  if(named.length>1 && (compareCue.test(question)||roleCue.test(question)||namesClemson))return {kind:"comparison",documentIds:named.map(e=>e.id),query:question};
  const wantsProjects=projectCue.test(question)&&inventoryCue.test(question)&&!detailCue.test(question);
  const wantsRoles=roleCue.test(question)&&inventoryCue.test(question)&&!detailCue.test(question);
  if(continuation.test(question)&&!named.length&&previous){
    const prior=classifyPortfolioQuery(userMessages.slice(0,-1),catalog);
    if(prior.kind==="inventory"){
      const next=inventoryIntent(question,prior.subject);
      if(next.kind==="inventory")return {...next,within:prior};
      return next;
    }
  }
  if(wantsProjects&&(!named.length||named.every(e=>e.group==="experience")))return inventoryIntent(question,"projects");
  if(wantsRoles&&!named.length)return inventoryIntent(question,"experience");
  if(named.length===1)return {kind:"entity",documentIds:[named[0].id],query:question};
  if(named.length>1)return {kind:"comparison",documentIds:named.map(e=>e.id),query:question};
  if(pronoun.test(question)&&previous&&!projectCue.test(question)&&!roleCue.test(question)){
    const prior=classifyPortfolioQuery(userMessages.slice(0,-1),catalog);
    if(prior.kind==="entity"){
      const entry=catalog.find(item=>item.id===prior.documentIds[0]);
      if(entry)return {kind:"entity",documentIds:[entry.id],query:`${entry.title}\n${question}`};
    }
    if(prior.kind==="comparison"&&compareCue.test(question))return {kind:"comparison",documentIds:prior.documentIds,query:question};
  }
  return {kind:"general",query:question};
}

export function selectInventory(catalog:CatalogEntry[],intent:InventoryIntent):CatalogEntry[] {
  const candidates=intent.within?selectInventory(catalog,intent.within):catalog;
  return candidates.filter(entry=>
    (intent.subject==="experience"?entry.group==="experience":entry.group!=="experience") &&
    (!intent.groups||intent.groups.includes(entry.group)) &&
    (!intent.filters.length || (intent.any?intent.filters.some(tag=>entry.tags.includes(tag)):intent.filters.every(tag=>entry.tags.includes(tag)))));
}
