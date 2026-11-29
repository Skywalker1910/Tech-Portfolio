import data from "@/data/amdocs-experience.json";
import type { ExperienceContent } from "./types";

export const AMDOCS_EXPERIENCE: ExperienceContent = data as ExperienceContent;

// This verified role is source-controlled, including when older hosted records exist.
// Keep publication state and ordering under the existing content system's control.
export function withVerifiedAmdocs(item: ExperienceContent): ExperienceContent {
  if (item.id !== AMDOCS_EXPERIENCE.id) return item;
  return { ...item, ...AMDOCS_EXPERIENCE, published: item.published, sortOrder: item.sortOrder, showOnTimeline: item.showOnTimeline,
    createdAt: item.createdAt, updatedAt: item.updatedAt };
}

export function amdocsKnowledgeSections() {
  const role = AMDOCS_EXPERIENCE;
  return [
    { heading: "Software Test Engineer — Amdocs", content: `Aditya worked as a ${role.title} at ${role.organization}, supporting ${role.client}, in ${role.location}, from ${role.displayPeriod}. ${role.summary} Technologies: ${role.tags.join(", ")}. ${role.scopeNote}` },
    ...(role.detailSections ?? []).map(section => ({
      heading: `Amdocs — ${section.heading}`,
      content: `At Amdocs supporting AT&T, Aditya worked as a Software Test Engineer. ${section.bullets.join(" ")}${section.heading.startsWith("Machine Learning") ? ` ${role.scopeNote}` : ""}`,
    })),
  ];
}
