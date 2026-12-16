import { TEACHING_EXPERIENCE, teachingKnowledgeSections, withVerifiedExperience } from "@/lib/content/experience";
import { amdocsKnowledgeSections, AMDOCS_EXPERIENCE } from "@/lib/content/amdocs";
import { researchKnowledgeSections, RESEARCH_EXPERIENCE } from "@/lib/content/research";
import { listContent } from "@/lib/content/repository";
import type { ExperienceContent, ProjectContent } from "@/lib/content/types";
import { buildChunksFromDocuments, PORTFOLIO_DOCUMENTS } from "./knowledge";
import type { KnowledgeDocument } from "./types";
import { configuredPrivateDocuments } from "./private-corpus";

function projectDocument(project: ProjectContent): KnowledgeDocument {
  const links = [
    project.github ? `Source code: ${project.github}.` : "",
    project.demo ? `Live application: ${project.demo}.` : "",
    project.huggingface ? `Hugging Face repository: ${project.huggingface}.` : "",
    project.link ? `Related link: ${project.link}.` : "",
  ].filter(Boolean).join(" ");

  return { id:`project-${project.id}`, title:project.title, route:"/projects", sections:[
    { heading:"Overview", content:`${project.blurb} ${project.description}` },
    { heading:"Highlights", content:project.highlights.join(" ") },
    { heading:"Technologies", content:`${project.tags.join(", ")}. Status: ${project.status}. Year: ${project.year}.` },
    { heading:"Technical implementation", content:(project.technicalDetails ?? []).map(item=>`${item.label}: ${item.detail}`).join(" ") },
    { heading:"Evaluation", content:(project.evaluation ?? []).map(item=>`${item.metric}: ${item.value}. ${item.context}${item.source ? ` Methodology: ${item.source}.` : ""}`).join(" ") },
    { heading:"Limitations", content:(project.limitations ?? []).join(" ") },
    { heading:"Links", content:links },
  ].filter((section) => section.content.trim()) };
}

export function experienceDocument(item: ExperienceContent): KnowledgeDocument {
  const role = withVerifiedExperience(item);
  if (role.id === TEACHING_EXPERIENCE.id) {
    return { id:`experience-${role.id}`, title:role.title, route:"/experience", sections:teachingKnowledgeSections() };
  }
  if (role.id === AMDOCS_EXPERIENCE.id) {
    return { id:`experience-${role.id}`, title:role.title, route:"/experience", sections:amdocsKnowledgeSections() };
  }
  if (role.id === RESEARCH_EXPERIENCE.id) {
    return { id:`experience-${role.id}`, title:role.title, route:"/experience", sections:researchKnowledgeSections() };
  }
  return { id:`experience-${role.id}`, title:role.title, route:"/experience", sections:[
    { heading:"Role", content:`${role.title} at ${role.organization}${role.subdepartment ? `, ${role.subdepartment}` : ""}. ${role.period}. ${role.location}. ${role.type}.` },
    { heading:"Summary", content:[role.summary, role.researchAreas].filter(Boolean).join(" ") },
    { heading:"Contributions", content:role.bullets.join(" ") },
    { heading:"Technologies", content:role.tags.join(", ") },
  ].filter((section) => section.content.trim()) };
}

export async function buildCurrentPortfolioChunks() {
  const privateDocuments = await configuredPrivateDocuments();
  // An explicitly mounted and hash-approved corpus is the complete snapshot.
  // Do not merge it with older static/live copies of the same facts.
  if (privateDocuments.length) return buildChunksFromDocuments(privateDocuments);
  const [projects, experience] = await Promise.all([listContent("projects"), listContent("experience")]);
  const staticDocuments = PORTFOLIO_DOCUMENTS.filter((document) => document.id !== "projects" && document.id !== "experience");
  const projectReference = PORTFOLIO_DOCUMENTS.find((document) => document.id === "projects");
  const sourceControlledCaseStudies = projectReference ? [{
    ...projectReference,
    sections:projectReference.sections.filter((section) => /Adversarial Attacks|LLM Defense|Tech Portfolio Website/i.test(section.heading)),
  }] : [];
  return buildChunksFromDocuments([
    ...staticDocuments,
    ...sourceControlledCaseStudies,
    ...(projects as ProjectContent[]).map(projectDocument),
    ...(experience as ExperienceContent[]).map(experienceDocument),
  ]);
}
