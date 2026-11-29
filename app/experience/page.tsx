"use client";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Briefcase, MapPin, CheckCircle2, GraduationCap, Code2, Bot, Users, BookOpen, FlaskConical, Activity, BrainCircuit, Network, Database, ShieldCheck, Workflow, FileJson, ListChecks, X, Maximize2, Server, ChartNoAxesCombined, Bug, GitBranch } from "lucide-react";
import { SiPython, SiJupyter, SiScikitlearn, SiPandas, SiNumpy, SiPostman, SiSelenium, SiDocker, SiLinux, SiGithub } from "react-icons/si";
import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import CustomCursor from "@/components/CustomCursor";
import type { ExperienceContent } from "@/lib/content/types";

import { TEACHING_EXPERIENCE, withVerifiedExperience } from "@/lib/content/experience";
import { AMDOCS_EXPERIENCE } from "@/lib/content/amdocs";
import { RESEARCH_EXPERIENCE } from "@/lib/content/research";

type Tag = { label: string; Icon: ComponentType<{ size?: number; className?: string }> };

type Role = Partial<Pick<ExperienceContent, "id" | "competencies" | "detailSections" | "scopeNote" | "metrics" | "competencyLayout" | "statusLabel" | "appointment" | "projectShowcase" | "researchDetail">> & {
  title: string;
  dept: string;
  subdept: string;
  org: string;
  location: string;
  period: string;
  type: string;
  logo: string;
  logoSize?: number;
  logoFilter?: string;
  Icon: ComponentType<{ size?: number; className?: string }>;
  summary?: ReactNode;
  researchAreas?: string;
  bulletHeading?: string;
  tagHeading?: string;
  bullets: string[];
  tags: Tag[];
};

const COMPETENCY_ICONS = { BrainCircuit, Network, Database, Activity, ShieldCheck, Users, Code2, ListChecks, Server, ChartNoAxesCombined, Bug, FlaskConical };
const TECH_ICONS: Record<string, Tag["Icon"]> = {
  SQL: Database, Oracle: Database, MySQL: Database, "REST APIs": Network, JSON: FileJson,
  Postman: SiPostman, Selenium: SiSelenium, Splunk: Activity, Jira: ListChecks,
  "OSS/BSS": Workflow, "ML Model Validation": BrainCircuit, Agile: Users,
  "System Integration": Network,
  pandas: SiPandas, NumPy: SiNumpy, "scikit-learn": SiScikitlearn,
  Matplotlib: ChartNoAxesCombined, Seaborn: ChartNoAxesCombined,
  Jupyter: SiJupyter, JupyterHub: SiJupyter, nbgrader: ListChecks, Matplotcheck: ListChecks,
  Docker: SiDocker, Linux: SiLinux, "Palmetto HPC": Server, Git: GitBranch,
  GitHub: SiGithub, "Coursera Labs": BookOpen, Salesforce: Workflow,
};

const roles: Role[] = [
  roleFromContent(RESEARCH_EXPERIENCE),
  roleFromContent(TEACHING_EXPERIENCE),
  roleFromContent(AMDOCS_EXPERIENCE),
];

function roleFromContent(content: ExperienceContent): Role {
  const item = withVerifiedExperience(content);
  const Icon = item.title.toLowerCase().includes("research") ? Bot : item.organization.toLowerCase().includes("clemson") ? GraduationCap : Code2;
  const iconForTag = (label:string) => TECH_ICONS[label] ?? (label.toLowerCase().includes("python") ? SiPython : label.toLowerCase().includes("jupyter") ? SiJupyter : label.toLowerCase().includes("postman") ? SiPostman : label.toLowerCase().includes("selenium") ? SiSelenium : Bot);
  return { metrics:item.metrics, competencyLayout:item.competencyLayout, statusLabel:item.statusLabel, appointment:item.appointment, projectShowcase:item.projectShowcase, researchDetail:item.researchDetail, id:item.id, competencies:item.competencies, detailSections:item.detailSections, scopeNote:item.scopeNote, title:item.title, dept:item.department, subdept:item.subdepartment ?? "", org:`${item.organization}${item.client ? ` — ${item.client}` : item.competencies && item.subdepartment && !item.researchDetail ? ` — ${item.subdepartment}` : ""}`, location:item.location, period:item.displayPeriod ?? item.period, type:item.type, logo:item.logo ?? "/soc-logo.png", logoSize:item.organization === "Amdocs" ? 135 : 150, Icon, summary:item.summary, researchAreas:item.researchAreas, bulletHeading:item.bulletHeading, tagHeading:item.tagHeading, bullets:item.bullets, tags:item.tags.map((label) => ({ label, Icon:iconForTag(label) })) };
}

function RoleMetrics({ role }: { role: Role }) {
  if (!role.metrics?.length) return null;
  return (
    <dl data-experience-metrics className="mb-5 grid grid-cols-3 gap-3">
      {role.metrics.map(metric => (
        <div key={metric.label} className="flex min-w-0 flex-col gap-2">
          <dt className="order-2 text-[11px] leading-relaxed text-[var(--muted)]">{metric.label}</dt>
          <dd className="text-2xl font-bold leading-tight text-[var(--text)] sm:text-3xl">{metric.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function RoleTechnologies({ role }: { role: Role }) {
  return (
    <div className="flex flex-wrap gap-1.5 pt-4 border-t border-[var(--border)]">
      {role.tagHeading && <h3 className="mb-1 w-full text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sub-muted)]">{role.tagHeading}</h3>}
      {role.tags.map(tag => (
        <span key={tag.label} className="border border-[var(--border)] bg-[var(--tag-bg)] text-[var(--muted)] text-[11px] px-2.5 py-1 rounded-full flex items-center gap-1.5">
          <tag.Icon aria-hidden="true" size={10} />{tag.label}
        </span>
      ))}
    </div>
  );
}

function ResearchShowcase({ role }: { role: Role }) {
  if (!role.projectShowcase) return null;
  return <section className="mb-5 border-t border-[var(--border)] pt-5" data-research-showcase>
    <h3 className="mb-4 text-xs font-bold text-[var(--text)]">{role.projectShowcase.sectionHeading}</h3>
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
      <div className="mb-2 flex items-start gap-2">
        <FlaskConical aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-[var(--hero-accent)]" />
        <h4 className="text-sm font-semibold text-[var(--text)]">{role.projectShowcase.heading}</h4>
      </div>
      <p className="mb-3 text-xs text-[var(--muted)]">{role.projectShowcase.status}</p>
      <p className="mb-5 text-sm leading-relaxed text-[var(--text)]">{role.projectShowcase.description}</p>
      <RoleMetrics role={role} />
    </div>
  </section>;
}

function ResearchDetails({ role }: { role: Role }) {
  const detail = role.researchDetail;
  if (!detail) return null;
  return <>
    <section className="mb-8 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
      <h3 className="mb-4 text-base font-bold text-[var(--text)]">{detail.title}</h3>
      <div className="space-y-3 text-sm leading-relaxed text-[var(--muted)]">{detail.paragraphs.map(paragraph=><p key={paragraph}>{paragraph}</p>)}</div>
      <p className="mt-4 text-sm text-[var(--muted)]"><strong className="text-[var(--text)]">Research Status:</strong> {detail.status}</p>
      <p className="mt-2 text-sm text-[var(--muted)]"><strong className="text-[var(--text)]">Primary Objective:</strong> {detail.objective}</p>
    </section>
    <section className="mb-8" data-research-architecture>
      <h3 className="mb-4 text-base font-bold text-[var(--text)]">Proposed System Architecture — In Development</h3>
      <div className="space-y-3">
        {detail.architecture.map((layer,index)=><div key={layer.layer} className="relative rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline gap-2"><span className="font-mono text-[10px] uppercase tracking-wider text-[var(--hero-accent)]">{layer.layer}</span><h4 className="text-sm font-semibold text-[var(--text)]">{layer.heading}</h4></div>
          <div className="grid gap-3 sm:grid-cols-2">{layer.groups.map(group=><div key={group.heading ?? layer.heading} className="min-w-0"><p className="mb-2 text-xs font-semibold text-[var(--muted)]">{group.heading}</p><div className="flex flex-wrap gap-1.5">{group.items.map(item=><span key={item} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10px] text-[var(--muted)]">{item}</span>)}</div></div>)}</div>
          {index < detail.architecture.length-1 && <span aria-hidden="true" className="absolute -bottom-3 left-1/2 z-10 text-xs text-[var(--sub-muted)]">↓</span>}
        </div>)}
      </div>
    </section>
    <section className="mb-8" data-benchmark-panel>
      <h3 className="text-base font-bold text-[var(--text)]">{detail.benchmark.heading}</h3><p className="mb-4 text-xs text-[var(--muted)]">{detail.benchmark.subtitle}</p>
      <div className="grid gap-3 sm:grid-cols-2">{detail.benchmark.dimensions.map(dimension=><article key={dimension.heading} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4"><h4 className="mb-2 text-sm font-semibold text-[var(--text)]">{dimension.heading}</h4><p className="mb-3 text-xs leading-relaxed text-[var(--muted)]">{dimension.description}</p><p className="text-[10px] font-medium uppercase tracking-wide text-[var(--sub-muted)]">{dimension.metrics}</p></article>)}</div>
    </section>
    <section className="mb-8"><h3 className="mb-4 text-base font-bold text-[var(--text)]">Technologies & Methodologies</h3><dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">{detail.categories.map(category=><div key={category.area} className="border-b border-[var(--border)] pb-3"><dt className="text-xs font-semibold text-[var(--text)]">{category.area}</dt><dd className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{category.items}</dd></div>)}</dl></section>
  </>;
}

function ExperienceDetails({ role, onClose }: { role: Role; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="expanded-experience-title"
      aria-modal="true"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}
      className="fixed inset-0 m-auto h-[calc(100dvh-1.5rem)] max-h-none w-[calc(100%-1.5rem)] max-w-5xl overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-0 text-[var(--text)] shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:h-[calc(100dvh-3rem)] sm:w-[calc(100%-3rem)] md:h-[calc(100dvh-4rem)] md:w-[calc(100%-4rem)]"
    >
      <motion.div initial={reducedMotion ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.2 }} className="flex h-full min-h-0 flex-col">
        <div data-experience-modal-header className="flex shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-5">
          <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[var(--text)]">{role.org} · Professional Experience</span>
          <button autoFocus type="button" aria-label="Close experience details" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--tag-bg)] text-[var(--text)] hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
            <X aria-hidden="true" size={16} />
          </button>
        </div>
        <div data-experience-scroll tabIndex={0} aria-label={`${role.org} detailed responsibilities`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]" style={{ scrollbarGutter: "stable" }}>
          <div className="mb-5 flex flex-wrap items-center gap-4">
            <Image src={role.logo} alt={role.org} width={135} height={45} className="h-auto w-36 shrink-0 rounded-lg bg-white p-2" />
            <div className="min-w-0">
              <h2 id="expanded-experience-title" className="text-lg font-bold leading-tight text-[var(--text)]">{role.title}</h2>
              <p className="text-sm font-semibold text-[var(--muted)]">{role.org}</p>
              <p className="mt-1 text-[10px] text-[var(--sub-muted)]">{role.period} · {role.location}</p>
            </div>
          </div>
          <p className="mb-5 text-sm leading-relaxed text-[var(--muted)]">{role.summary}</p>
          {role.researchDetail ? <ResearchDetails role={role} /> : <RoleMetrics role={role} />}
          {role.scopeNote && <p className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-sm leading-relaxed text-[var(--muted)]">{role.scopeNote}</p>}
          <div className="mb-6 space-y-6">
            {role.detailSections?.map(section => (
              <section key={section.heading}>
                <h3 className="mb-3 text-sm font-semibold text-[var(--text)]">{section.heading}</h3>
                <ul className="space-y-2.5">
                  {section.bullets.map(bullet => (
                    <li key={bullet} className="flex items-start gap-2.5 text-sm leading-snug text-[var(--muted)]">
                      <CheckCircle2 aria-hidden="true" size={13} className="mt-0.5 shrink-0 text-[var(--hero-accent)]" />{bullet}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <RoleTechnologies role={role} />
        </div>
      </motion.div>
      {/* Keep the cursor in the top layer, outside the animated container. */}
      <CustomCursor manageDocumentCursor={false} />
    </dialog>,
    document.body,
  );
}

export default function Experience() {
  const reducedMotion = useReducedMotion();
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const closeDetails = useCallback(() => setSelectedRole(null), []);
  const [displayRoles, setDisplayRoles] = useState<Role[]>(roles);
  useEffect(() => { fetch("/api/content/experience").then((r) => r.ok ? r.json() : Promise.reject()).then((items:ExperienceContent[]) => { if (Array.isArray(items) && items.length) setDisplayRoles(items.map(roleFromContent)); }).catch(() => {}); }, []);
  useEffect(() => {
    const target = displayRoles.find(role => role.detailSections && `#${role.id}` === window.location.hash);
    if (!target?.id) return;
    // Fetched roles can change the height above the browser's initial anchor.
    const frame = requestAnimationFrame(() => {
      document.getElementById(target.id!)?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [displayRoles]);
  return (
    <div className="container-max py-12">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-14"
      >
        <div className="flex items-center gap-2 mb-3">
          <Briefcase size={15} className="text-[var(--muted)]" />
          <p className="text-[11px] font-bold tracking-[0.3em] uppercase text-[var(--muted)]">Career & Experience</p>
        </div>
        <h1 className="text-4xl md:text-5xl font-bold text-[var(--text)]">Professional Experience</h1>
        <p className="mt-3 text-[var(--muted)] max-w-lg text-sm leading-relaxed">
          From enterprise software engineering to applied machine learning and AI systems — experience building, testing, and scaling real-world solutions.
        </p>
      </motion.div>

      {/* Role cards */}
      <div className="flex flex-col gap-8">
        {displayRoles.map((r, i) => (
          <motion.div
            key={r.title}
            id={r.id}
            initial={r.competencies && reducedMotion ? false : { opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: "easeOut", delay: i * 0.12 }}
            className={`group relative rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 ${r.competencies ? "scroll-mt-24 motion-reduce:transform-none motion-reduce:transition-none" : ""}`}
          >
            {r.detailSections && (
              <button type="button" aria-label={`Explore ${r.title} at ${r.org}`} aria-haspopup="dialog" aria-expanded={selectedRole?.id === r.id} onClick={() => setSelectedRole(r)} className="absolute inset-0 z-10 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]" />
            )}
            {/* Neutral title panel */}
            <div className="relative min-h-28 overflow-hidden border-b border-[var(--border)] bg-[var(--bg)]">
              {/* Header content */}
              <div className={`relative z-10 flex min-h-28 flex-col items-start gap-3 px-4 py-5 sm:flex-row sm:items-center sm:gap-4 sm:px-6 ${r.competencies ? "sm:flex-wrap" : ""}`}>
                <Image
                  src={r.logo}
                  alt={r.org}
                  width={r.logoSize ?? 90}
                  height={r.logoSize ?? 90}
                  className={r.competencies
                    ? "h-auto w-36 max-w-full shrink-0 rounded-lg bg-white px-2 py-2 object-contain sm:w-[150px]"
                    : r.logo === "/soc-logo.png"
                    ? "h-auto w-40 shrink-0 object-contain object-left sm:w-[180px]"
                    : "h-10 w-auto max-w-[140px] shrink-0 object-contain object-left sm:h-auto"}
                  style={r.logoFilter ? { filter: r.logoFilter } : undefined}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold text-[var(--text)] leading-tight">{r.title}</h2>{r.statusLabel && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">{r.statusLabel}</span>}</div>
                  {r.researchDetail && <p className="mt-1 text-xs font-semibold text-[var(--text)]">{r.dept}</p>}
                  <p className={`text-sm font-semibold text-[var(--muted)]`}>{r.org}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <MapPin aria-hidden="true" size={9} className="text-[var(--sub-muted)] shrink-0" />
                    <span className="text-[10px] text-[var(--sub-muted)]">{r.location}</span>
                  </div>
                </div>
                <span className={`rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[var(--muted)] backdrop-blur-sm sm:ml-auto ${r.competencies ? "max-w-full text-[10px]" : "shrink-0 text-[10px]"}`}>
                  {r.period}
                </span>
              </div>
            </div>

            {/* Card body */}
            <div className="p-4 pt-5 sm:p-6 sm:pt-5">
              {/* Type + dept badge row */}
              {!r.competencies && <div className="mb-4 flex flex-wrap items-center gap-2">
                <span
                  className={`bg-[var(--tag-bg)] text-[var(--muted)] text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded border border-[var(--border)]`}
                >
                  {r.type}
                </span>
                <span className="text-[11px] text-[var(--sub-muted)]">
                  {r.dept} · {r.subdept}
                </span>
              </div>}

              {r.researchAreas && (
                <div className="mb-5 rounded-xl border border-[var(--border)] bg-[var(--bg)]/55 px-4 py-3">
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--sub-muted)]">Research Areas</p>
                  <p className="text-xs leading-relaxed text-[var(--muted)]">{r.researchAreas}</p>
                </div>
              )}

              {r.summary && (
                <p className="mb-5 text-sm leading-relaxed text-[var(--muted)]">{r.summary}</p>
              )}

              {r.bulletHeading && (
                <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[var(--text)]">{r.bulletHeading}</h3>
              )}

              {!r.projectShowcase && <RoleMetrics role={r} />}
              {r.competencies && (
                <div data-competency-grid className="grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-5 pb-5 sm:grid-cols-2">
                  {r.competencies.map(competency => {
                    const Icon = COMPETENCY_ICONS[competency.icon];
                    return (
                      <section key={competency.heading} className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
                        <div className={`mb-3 flex items-start gap-3 ${r.competencyLayout === "stacked" ? "flex-col gap-2" : ""}`}>
                          <Icon aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-[var(--hero-accent)]" />
                          <h3 className="text-sm font-semibold leading-snug text-[var(--text)]">{competency.heading}</h3>
                        </div>
                        <p className="text-sm leading-snug text-[var(--muted)]">{competency.description}</p>
                      </section>
                    );
                  })}
                </div>
              )}

              <ResearchShowcase role={r} />

              {/* Preserve the existing layout for roles without competencies. */}
              {!r.competencies && <ul className="space-y-2.5 mb-5">
                {r.bullets.map((b, j) => (
                  <motion.li
                    key={j}
                    className="flex items-start gap-2.5 text-sm text-[var(--muted)] leading-snug"
                    initial={{ opacity: 0, x: -8 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.1 + j * 0.06 }}
                  >
                    <CheckCircle2 size={13} className={`text-[var(--muted)] shrink-0 mt-0.5`} />
                    {b}
                  </motion.li>
                ))}
              </ul>}

              <RoleTechnologies role={r} />
              {r.detailSections && (
                <div aria-hidden="true" className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs font-medium text-[var(--muted)] group-hover:text-[var(--accent)]">
                  <span>Explore experience details</span><Maximize2 size={14} />
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </div>
      {selectedRole && <ExperienceDetails role={selectedRole} onClose={closeDetails} />}
    </div>
  );
}
