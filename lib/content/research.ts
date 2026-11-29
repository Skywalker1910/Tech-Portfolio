import data from "@/data/research-experience.json";
import type { ExperienceContent } from "./types";

export const RESEARCH_EXPERIENCE = data as ExperienceContent;

export function withVerifiedResearch(item: ExperienceContent): ExperienceContent {
  if (item.id !== RESEARCH_EXPERIENCE.id) return item;
  return { ...item, ...RESEARCH_EXPERIENCE, published:item.published, sortOrder:item.sortOrder,
    showOnTimeline:item.showOnTimeline, createdAt:item.createdAt, updatedAt:item.updatedAt };
}

export function researchKnowledgeSections() {
  const role = RESEARCH_EXPERIENCE;
  const detail = role.researchDetail!;
  return [
    { heading:"AI Researcher – LLM Agents & Evaluation — Clemson University", content:`Aditya's current research role at Clemson University is AI Researcher – LLM Agents & Evaluation in the School of Computing, from ${role.displayPeriod}, based in ${role.location}. This is a ${role.appointment} appointment. ${role.summary} Research area: ${role.researchAreas}. Status: ongoing research and development. Technologies and research areas: ${role.tags.join(", ")}.` },
    { heading:detail.title, content:`${detail.paragraphs.join(" ")} Research Status: ${detail.status} Primary Objective: ${detail.objective}` },
    ...(role.detailSections ?? []).map(section=>({ heading:`Silicon Society — ${section.heading}`, content:`Ongoing research and framework development. ${section.bullets.join(" ")}` })),
    { heading:"Proposed System Architecture — In Development", content:detail.architecture.map(layer=>`${layer.layer} — ${layer.heading}: ${layer.groups.map(group=>`${group.heading ? `${group.heading}: ` : ""}${group.items.join(", ")}`).join(". ")}`).join(" ") },
    { heading:"SilicoSocBench — Behavioral LLM evaluation benchmark under development", content:`No verified benchmark scores or completed findings are reported. ${detail.benchmark.dimensions.map(item=>`${item.heading}: ${item.description} Metrics under consideration: ${item.metrics}.`).join(" ")}` },
    { heading:"Research technologies and methodologies", content:`These are a mixture of current development work, research methodologies, and proposed architectural components. ${detail.categories.map(category=>`${category.area}: ${category.items}.`).join(" ")}` },
    { heading:"Research status and limitations", content:"Silicon Society is not a completed platform, the proposed architecture is not represented as a completed production deployment, and SilicoSocBench has not produced verified benchmark scores. The target capacity of 100 agents, 10 experimental protocols, and 6 benchmark dimensions describe intended research scope, not completed experiments or achieved performance. The research has not established that LLM agents can replace human participants." },
    { heading:"vLLM and LiteLLM intended roles", content:"vLLM and LiteLLM are being explored for model-agnostic inference through OpenAI-compatible API endpoints, configuration-driven model routing, asynchronous inference, continuous batching, and prefix caching. These inference components are under development and are not represented as a completed production deployment." },
    { heading:"Research reproducibility approach", content:"The research incorporates reproducibility by exploring frozen model versions, versioned configuration management, controlled sampling parameters, random seeds, checkpointing, event sourcing, structured experiment logging, and state replay." },
    { heading:"Could LLM societies replace people in behavioral studies?", content:"The research has not established that LLM societies or LLM agents can replace people or human participants in behavioral studies. Its primary objective is to determine when agents may be useful tools for behavioral research and where their limitations prevent reliable substitution for human participants." },
    { heading:"Current development versus proposed components", content:"Silicon Society is ongoing research and framework development. Agent orchestration, evaluation methodology, data design, and reproducibility controls are current development work. The six-layer architecture contains proposed architectural components and capabilities under exploration. The 100-agent capacity and 10 experimental protocols are intended scope, not completed execution; SilicoSocBench is under development without verified scores." },
  ];
}
