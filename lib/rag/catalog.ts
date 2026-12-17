import type { PortfolioChunk } from "./types";

export type CatalogGroup = "projects" | "academic" | "practice" | "experience";
export type CatalogEntry = {
  id: string;
  title: string;
  group: CatalogGroup;
  description: string;
  tags: string[];
  aliases: string[];
  source: PortfolioChunk;
  evidence: PortfolioChunk[];
};

type Classification = {
  group?: CatalogGroup;
  tags: string[];
  aliases?: string[];
  summarySection?: string;
  sentence?: number;
  featureSection?: string;
};

// Reviewed classifications keyed by canonical corpus document IDs. Descriptions
// and titles are selected from the approved snapshot at request time.
const classifications: Record<string, Classification> = {
  "project-movie-recommendation": { tags:["ai","machine-learning","recommenders","data-science","python","pytorch","flask","react","sql","sqlite","postgresql","docker","aws","deployment"],aliases:["movie recommender","movie recommendation","movies recommendation","mre"],summarySection:"Data and models",sentence:1 },
  "project-bb8-rag": {tags:["ai","llm","nlp","rag","embeddings","nextjs","react","typescript","aws","dynamodb","s3","openai","deployment"],aliases:["bb8 co-pilot","bb-8 co-pilot","bb8 copilot","bb-8 copilot","portfolio assistant","portfolio chatbot","portfolio rag","tech portfolio"],summarySection:"Overview"},
  "project-bb8-transformer": {tags:["ai","machine-learning","deep-learning","llm","nlp","python","pytorch","aws","transformers"],aliases:["bb8 transformer","bb-8 transformer","transformer language model","bb8 language model"],summarySection:"Identity and purpose"},
  "project-neurallog": {tags:["ai","llm","ai-integration","python","flask","react","typescript","sql","sqlite","docker","aws","deployment","analytics"],aliases:["neural log","neurallog"],summarySection:"Purpose",featureSection:"Weekly reviews and privacy"},
  "project-rolepilot": {tags:["python","fastapi","react","typescript","sql","sqlite","backend"],aliases:["rolepilot","role pilot"],summarySection:"Purpose and workflow",sentence:1},
  "project-skynet-aqi": {tags:["ai","machine-learning","data-science","python","lightgbm","scikit-learn","analytics"],aliases:["skynet","aqi prediction","air quality forecasting","air quality prediction"],summarySection:"Overview"},
  "project-fifa-world-cup-2026": {tags:["ai","ai-integration","agents","nodejs","javascript","sql","sqlite"],aliases:["world cup prediction platform","fifa prediction platform","world cup platform","fifa world cup 2026 prediction platform"],summarySection:"Overview"},
  "project-fifa-ai-agents": {tags:["ai","llm","agents","nodejs","javascript","openai","nlp"],aliases:["fifa ai agents","world cup ai agents","ai prediction agents","world cup prediction agent"],summarySection:"Purpose and providers"},
  "project-alpr": {tags:["ai","computer-vision","ocr","opencv","python"],aliases:["alpr","license plate recognition","license plate detection"],summarySection:"Overview"},
  "project-covid-safeguard": {tags:["ai","machine-learning","computer-vision","tensorflow","opencv"],aliases:["covid safeguard","covid-19 safeguard","mask detection"],summarySection:"Overview"},
  "project-alien-invasion": {tags:["python","pygame","games"],aliases:["alien invasion","python arcade"],summarySection:"Game implementation"},
  "project-llm-defense": {group:"academic",tags:["ai","llm","nlp","ml-evaluation","ai-security","python"],aliases:["llm jailbreak defense","llm defense evaluation","masterkey"],summarySection:"Academic scope"},
  "project-deep-learning-coursework": {group:"academic",tags:["ai","machine-learning","deep-learning"],aliases:["cpsc 8430","deep learning coursework","generalization experiments"],summarySection:"Generalization experiments"},
  "project-video-captioning": {group:"academic",tags:["ai","machine-learning","deep-learning","nlp","computer-vision","python","pytorch"],aliases:["video captioning","sequence-to-sequence captioning"]},
  "project-spoken-qa": {group:"academic",tags:["ai","machine-learning","deep-learning","nlp","python","pytorch","transformers"],aliases:["spoken squad","spoken-squad","spoken question answering"]},
  "project-gan-coursework": {group:"academic",tags:["ai","machine-learning","deep-learning","computer-vision","python","pytorch","gans"],aliases:["gan image generation","gan coursework","dcgan","wgan","acgan"]},
  "project-algorithm-practice": {group:"practice",tags:["python"],aliases:["algorithm practice","neetcode"]},
  "experience-clemson-volunteer-researcher": {group:"experience",tags:["ai","llm","nlp","agents","ml-evaluation","python","vllm","litellm","postgresql"],aliases:["ai researcher","silicon society","silicosocbench","meridian town","research at clemson","research role"]},
  "experience-clemson-graduate-hourly": {group:"experience",tags:["ai","machine-learning","ml-evaluation","data-science","python","scikit-learn","nbgrader","docker","hpc"],aliases:["graduate assistant","teaching assistant","applied data science assistant","grading pipeline","nbgrader"]},
  "experience-amdocs-test-engineer": {group:"experience",tags:["ai","ml-evaluation","testing","sql","selenium","splunk"],aliases:["amdocs","at&t","software test engineer","credit decisioning"]},
};

const order = Object.keys(classifications);
const sentenceSegmenter = new Intl.Segmenter("en",{granularity:"sentence"});

function sentences(text:string) {
  return [...sentenceSegmenter.segment(text.replace(/\s+/g," ").trim())].map(s=>s.segment.trim());
}

export function buildPortfolioCatalog(corpus: PortfolioChunk[]): CatalogEntry[] {
  const documents = new Map<string, PortfolioChunk[]>();
  for (const chunk of corpus) {
    if (!chunk.documentId.startsWith("project-") && !chunk.documentId.startsWith("experience-")) continue;
    const entries = documents.get(chunk.documentId) ?? [];
    entries.push(chunk);
    documents.set(chunk.documentId, entries);
  }
  const catalog = [...documents].map(([id,chunks]):CatalogEntry => {
    const classification = classifications[id];
    const group = classification?.group ?? (id.startsWith("experience-")?"experience":"projects");
    const source = chunks.find(c=>c.section === classification?.summarySection) ?? chunks[0];
    const parts = sentences(source.content);
    const start=classification?.sentence ?? 0;
    const selected=[parts[start]??parts[0]??source.content];
    if(group==="experience"){
      const summary=parts.slice(1).find(part=>/^(?:Conducting research|Engineered|Contributed to)/i.test(part));
      if(summary)selected.push(summary);
    }
    const feature=classification?.featureSection&&chunks.find(c=>c.section===classification.featureSection);
    if(feature)selected.push(sentences(feature.content)[0]);
    const description=selected.filter(Boolean).join(" ");
    return {
      id, group, tags:[...(classification?.tags??[]),...(group==="experience"&&/\bPresent\b/i.test(chunks[0].content)?["current-role"]:group==="experience"&&/\b(?:20\d\d)\s*[–—-]\s*(?:[A-Za-z]+\s+)?20\d\d\b/.test(chunks[0].content)?["past-role"]:[])],
      title:group==="experience" && chunks[0].section!=="Role" ? chunks[0].section : source.title,
      description, source,evidence:feature?[source,feature]:[source],aliases:classification?.aliases ?? [],
    };
  });
  return catalog.sort((a,b)=>{
    const left=order.indexOf(a.id),right=order.indexOf(b.id);
    return (left<0?order.length:left)-(right<0?order.length:right)||a.title.localeCompare(b.title);
  });
}

export function catalogAnswer(entries:CatalogEntry[], subject:"projects"|"experience", filtered:boolean, countOnly=false) {
  if (!entries.length) return filtered
    ? "I couldn't find any matching entries in Aditya's documented portfolio. You can ask about a different technology or project."
    : "I don't have a current catalog for that question. You can explore Aditya's portfolio pages for more details.";
  if(countOnly) return `There are **${entries.length}** matching documented ${subject==="projects"?"project and study entries":"professional roles"} in Aditya's portfolio.`;
  const groups: Array<[CatalogGroup,string]> = subject==="experience" ? [["experience","Professional experience"]] : [
    ["projects",filtered?"Matching projects":"Projects and applications"],
    ["academic","Research and academic projects"],
    ["practice","Programming practice"],
  ];
  return [
    ...groups.flatMap(([group,title])=>{
      const matching=entries.filter(entry=>entry.group===group);
      return matching.length?[ `**${title}**\n\n`+matching.map(entry=>`- **${entry.title}** — ${entry.description}`).join("\n") ]:[];
    }),
    subject==="projects"?"Ask me about any of these projects for its architecture, technologies, or evaluation.":"Ask me about any role for its responsibilities and accomplishments.",
  ].join("\n\n");
}
