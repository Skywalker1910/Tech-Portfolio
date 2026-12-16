import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { PORTFOLIO_DOCUMENTS, buildChunksFromDocuments } from "../lib/rag/knowledge";
import { DEFAULT_PROJECTS, DEFAULT_EXPERIENCE } from "../lib/content/defaults";
import { experienceDocument } from "../lib/rag/live-knowledge";
import { parsePrivateCorpus, type EvidenceDocument } from "../lib/rag/private-corpus";

async function main() {
  const root = "private/rag";
  const enrichment = JSON.parse(await readFile(`${root}/reviewed-projects.json`, "utf8")) as EvidenceDocument[];
  const revision = execFileSync("git", ["rev-parse", "HEAD"], {encoding:"utf8"}).trim();
  const sources = [{url:"https://github.com/Skywalker1910/Tech-Portfolio",revision,paths:["data/portfolio-knowledge.json","lib/content/defaults.ts","data/amdocs-experience.json","data/teaching-experience.json","data/research-experience.json"],reviewedAt:"2026-12-15"}];
  const documents: EvidenceDocument[] = PORTFOLIO_DOCUMENTS.filter(d=>!["experience","projects"].includes(d.id)).map(d=>({...d,visibility:"answer-safe",sources}));
  const education = documents.find(doc => doc.id === "education")!;
  education.sources = [...sources, {url:"https://www.linkedin.com/in/more-aditya",revision:"public-profile-excerpt",paths:["Education","Courses","Licenses & Certifications"],reviewedAt:"2026-12-15"}];
  education.sections = [...education.sections, { heading:"Clemson course identifiers", content:"Aditya's public LinkedIn profile associates CPSC 6300 with Applied Data Science, CPSC 6430 with Machine Learning Implementation and Evaluation, CPSC 6440 with Cloud Computing Architecture, CPSC 6620 with Database Management Systems, CPSC 8400 with Design and Analysis of Algorithms, CPSC 8430 with Deep Learning, CPSC 8580 with Security in Emerging Systems, CPSC 8740 with AI-Receptive Software Development, and STAT 8010 with Statistical Methods I. CPSC 8580 is distinct from the CPSC 8570 course named in the LLM defense project README." }];
  documents.push(...DEFAULT_EXPERIENCE.filter(d=>d.published).map(d=>({...experienceDocument(d),visibility:"answer-safe" as const,sources})));
  const overrides = new Set(enrichment.map(d=>d.id));
  for(const project of DEFAULT_PROJECTS.filter(d=>d.published && !overrides.has(`project-${d.id}`))) {
    documents.push({id:`project-${project.id}`,title:project.title,route:"/projects",visibility:"answer-safe",sources,sections:[
      {heading:"Overview",content:`${project.description} Status: ${project.status}. ${project.highlights.join(" ")}`},
      {heading:"Implementation",content:(project.technicalDetails??[]).map(d=>`${d.label}: ${d.detail}`).join(" ")},
      {heading:"Technologies",content:project.tags.join(", ")},
      {heading:"Evidence limitations",content:(project.limitations??[]).join(" ") || "No additional measured outcomes are established by the approved project description."}
    ].filter(s=>s.content.trim())});
  }
  documents.push(...enrichment);
  // Exclude a superseded hosting claim and time-sensitive work authorization text.
  for(const doc of documents) {
    doc.sections = doc.sections.map(section => ({
      ...section,
      content:section.content.replace(/a GitHub Pages static mirror,?\s*/gi, "")
        .replace(/ He is authorized to work in the United States under OPT and does not require immediate sponsorship\./g, ""),
    }));
  }
  const corpus = parsePrivateCorpus({schemaVersion:1,documents});
  const chunks=buildChunksFromDocuments(documents);
  if(new Set(chunks.map(c=>c.id)).size!==chunks.length) throw new Error("Chunk ID collision");
  await mkdir(root,{recursive:true});
  await writeFile(`${root}/corpus.json`,JSON.stringify(corpus,null,2)+"\n");
  await writeFile(`${root}/chunks.json`,JSON.stringify(chunks,null,2)+"\n");
  const manifest={schemaVersion:1,createdAt:new Date().toISOString(),revision,
    corpusSha256:createHash("sha256").update(JSON.stringify(corpus)).digest("hex"),
    chunkSha256:createHash("sha256").update(JSON.stringify(chunks)).digest("hex"),
    documents:documents.length,chunks:chunks.length,
    exposure:"Private local ingestion/evaluation files. Contains only answer-safe facts; raw source code is not answer context.",
    publication:"No production ingestion performed. Mount and approve exact hash separately.",
    linkedin:"Partial public profile/search evidence only; full experience text unavailable. Approved portfolio role wording takes precedence.",
    inventory:"repository-inventory.json",sourceReview:"code-scan.json"};
  await writeFile(`${root}/manifest.json`,JSON.stringify(manifest,null,2)+"\n");
  console.log(JSON.stringify({documents:documents.length,chunks:chunks.length,corpusSha256:manifest.corpusSha256}));
}
main().catch(error=>{console.error(error instanceof Error?error.message:"Corpus preparation failed");process.exitCode=1;});
