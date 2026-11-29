// Local preparation only: no content publication, embeddings or vector operations.
import { readFile, writeFile } from "node:fs/promises";
import { amdocsKnowledgeSections } from "../lib/content/amdocs";
import type { KnowledgeDocument } from "../lib/rag/types";
async function main() {
  const path = "data/portfolio-knowledge.json";
  const documents = JSON.parse(await readFile(path, "utf8")) as KnowledgeDocument[];
  const experience = documents.find(document => document.id === "experience");
  if (!experience) throw new Error("Experience knowledge document is missing");
  experience.sections = [
    ...experience.sections.filter(section => !/Amdocs/i.test(section.heading)),
    ...amdocsKnowledgeSections(),
  ];
  await writeFile(path, `${JSON.stringify(documents, null, 2)}\n`);
  console.log("Prepared bundled Amdocs knowledge; document ID, route and original role heading retained. No services called.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
