// Local knowledge preparation only; no publication, embeddings or vector writes.
import { readFile, writeFile } from "node:fs/promises";
import { teachingKnowledgeSections } from "../lib/content/experience";
import type { KnowledgeDocument } from "../lib/rag/types";

async function main() {
  const path = "data/portfolio-knowledge.json";
  const documents = JSON.parse(await readFile(path, "utf8")) as KnowledgeDocument[];
  const experience = documents.find(document => document.id === "experience");
  if (!experience) throw new Error("Experience knowledge document is missing");
  const sections = teachingKnowledgeSections();
  const overview = new Set(["Graduate Teaching Assistant — Clemson University", sections[0].heading]);
  experience.sections = experience.sections.flatMap(section => {
    if (overview.has(section.heading)) return sections;
    if (section.heading.startsWith("Applied Data Science assistant —")) return [];
    return [section];
  });
  await writeFile(path, `${JSON.stringify(documents, null, 2)}\n`);
  console.log("Prepared Clemson assistant knowledge locally. No services called.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
