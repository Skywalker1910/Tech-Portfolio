import data from "@/data/teaching-experience.json";
import { withVerifiedAmdocs } from "./amdocs";
import { withVerifiedResearch } from "./research";
import type { ExperienceContent } from "./types";

export const TEACHING_EXPERIENCE = data as ExperienceContent;

// Keep verified experience consistent across fallback, hosted content and RAG.
export function withVerifiedExperience(item: ExperienceContent): ExperienceContent {
  if (item.id !== TEACHING_EXPERIENCE.id) return withVerifiedAmdocs(withVerifiedResearch(item));
  return { ...item, ...TEACHING_EXPERIENCE, published:item.published, sortOrder:item.sortOrder,
    showOnTimeline:item.showOnTimeline, createdAt:item.createdAt, updatedAt:item.updatedAt };
}

export function teachingKnowledgeSections() {
  const role = TEACHING_EXPERIENCE;
  return [
    { heading:"Graduate Assistant – Applied Data Science — Clemson University", content:`Aditya worked as a ${role.title} at ${role.organization}, ${role.subdepartment}, from ${role.displayPeriod}, in ${role.location}. ${role.summary} He developed 28 Jupyter notebooks across 14 modules and supported approximately 60–70 students per semester across three semesters. His labs covered supervised learning, unsupervised learning, and model evaluation. He built automated grading pipelines using nbgrader. Technologies: ${role.tags.join(", ")}.` },
    ...(role.detailSections ?? []).map(section => ({ heading:`Applied Data Science assistant — ${section.heading}${section.heading === "Automated Testing & Evaluation" ? " — Notebook Assessment and Visualization Validation" : ""}`,
      content:`As an Applied Data Science assistant at Clemson University, Aditya supported approximately 60–70 students per semester. ${section.bullets.join(" ")}` })),
  ];
}
