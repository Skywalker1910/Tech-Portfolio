// Local preparation only: no content publication, embeddings or vector operations.
import { readFile, writeFile } from "node:fs/promises";
import { researchKnowledgeSections } from "../lib/content/research";
import type { KnowledgeDocument } from "../lib/rag/types";

async function main() {
  const path = "data/portfolio-knowledge.json";
  const documents = JSON.parse(await readFile(path, "utf8")) as KnowledgeDocument[];
  const experience = documents.find(document => document.id === "experience");
  if (!experience) throw new Error("Experience knowledge document is missing");
  experience.sections = [
    ...experience.sections.filter(section => !/Researcher|Silicon Society|SilicoSocBench|Proposed System Architecture|Research technologies|Research status|vLLM and LiteLLM|Research reproducibility|Human participant substitution|Could LLM societies|Current development versus proposed/i.test(section.heading)),
    ...researchKnowledgeSections(),
  ];
  await writeFile(path, `${JSON.stringify(documents, null, 2)}\n`);
  console.log("Prepared bundled Clemson research knowledge locally. No services, embeddings, or vector indexes were called.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
