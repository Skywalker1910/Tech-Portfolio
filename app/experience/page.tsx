"use client";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Briefcase, ChevronRight, ArrowRight, GraduationCap, Code2, Bot, Users, BookOpen, FlaskConical, Activity, BrainCircuit, Network, Database, Workflow, FileJson, ListChecks, X, Maximize2, Server, ChartNoAxesCombined, GitBranch } from "lucide-react";
import { SiPython, SiJupyter, SiScikitlearn, SiPandas, SiNumpy, SiPostman, SiSelenium, SiDocker, SiLinux, SiGithub } from "react-icons/si";
import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { highlights } from "./highlights";
import CustomCursor from "@/components/CustomCursor";
import type { ExperienceContent } from "@/lib/content/types";

import { withVerifiedExperience } from "@/lib/content/experience";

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

function roleFromContent(content: ExperienceContent): Role {
  const item = withVerifiedExperience(content);
  const Icon = item.title.toLowerCase().includes("research") ? Bot : item.organization.toLowerCase().includes("clemson") ? GraduationCap : Code2;
  const iconForTag = (label:string) => TECH_ICONS[label] ?? (label.toLowerCase().includes("python") ? SiPython : label.toLowerCase().includes("jupyter") ? SiJupyter : label.toLowerCase().includes("postman") ? SiPostman : label.toLowerCase().includes("selenium") ? SiSelenium : Bot);
  return { metrics:item.metrics, competencyLayout:item.competencyLayout, statusLabel:item.statusLabel, appointment:item.appointment, projectShowcase:item.projectShowcase, researchDetail:item.researchDetail, id:item.id, competencies:item.competencies, detailSections:item.detailSections, scopeNote:item.scopeNote, title:item.researchDetail ? item.title + " – " + item.department : item.title, dept:item.department, subdept:item.subdepartment ?? "", org:`${item.organization}${item.client ? ` — ${item.client}` : item.competencies && item.subdepartment ? ` — ${item.subdepartment}` : ""}`, location:item.location.replace("Clemson, SC", "Clemson, South Carolina"), period:item.displayPeriod ?? item.period, type:item.type, logo:item.logo ?? "/soc-logo.png", logoSize:item.organization === "Amdocs" ? 135 : 150, Icon, summary:item.summary, researchAreas:item.researchAreas, bulletHeading:item.bulletHeading, tagHeading:item.tagHeading, bullets:item.bullets, tags:item.tags.map((label) => ({ label, Icon:iconForTag(label) })) };
}

function RoleMetrics({ role, compact = false }: { role: Role; compact?: boolean }) {
  if (!role.metrics?.length) return null;
  return (
    <dl data-experience-metrics className={`${compact ? "mb-2" : "mb-5"} grid gap-3 ${role.metrics.length > 3 ? "grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3" : "grid-cols-3"}`}>
      {role.metrics.map(metric => (
        <div key={metric.label} className={`flex min-w-0 flex-col ${compact ? "gap-0.5" : "gap-2"}`}>
          <dt className="order-2 text-[11px] leading-relaxed text-[var(--muted)]">{metric.label}</dt>
          <dd className={`font-bold leading-tight text-[var(--text)] ${compact ? "text-2xl" : "text-2xl sm:text-3xl"}`}>{metric.value}</dd>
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

  const [tab, setTab] = useState("Overview");
  const impact = role.researchDetail ? "Research Objectives" : "Impact";
  const tabs = ["Overview", "Technical Contributions", impact, "Technology Stack"];
  if (role.id === "clemson-graduate-hourly") tabs.push("Evaluation Pipeline");
  if (role.researchDetail) tabs.push("Research & Experiments");

  function tabForSection(heading: string) {
    if (heading === "Key Accomplishments") return "Overview";
    if (heading.startsWith("Business Impact")) return impact;
    if (role.id === "clemson-graduate-hourly" && ["Automated Grading Pipeline & Reporting", "Automated Testing & Evaluation"].includes(heading)) return "Evaluation Pipeline";
    return "Technical Contributions";
  }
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
            <Image src={role.logo} alt={role.org} width={150} height={48} className="h-auto w-36 shrink-0 object-contain" />
            <div className="min-w-0">
              <h2 id="expanded-experience-title" className="text-lg font-bold leading-tight text-[var(--text)]">{role.title}</h2>
              <p className="text-sm font-semibold text-[var(--muted)]">{role.org}</p>
              <p className="mt-1 text-[10px] text-[var(--sub-muted)]">{role.period} · {role.location}</p>
            </div>
          </div>
          <div role="tablist" aria-label="Experience details" className="mb-5 flex flex-wrap gap-1 border-b border-[var(--border)] pb-2">
            {tabs.map((name, index) => (
              <button key={name} type="button" role="tab" id={`experience-tab-${index}`}
                aria-selected={tab === name} aria-controls="experience-panel" tabIndex={tab === name ? 0 : -1}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${tab === name ? "bg-[var(--tag-bg)] text-[var(--hero-accent)]" : "text-[var(--muted)]"}`}
                onClick={() => setTab(name)} onKeyDown={event => {
                  const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  setTab(tabs[next]);
                  document.getElementById(`experience-tab-${next}`)?.focus();
                }}>{name}</button>
            ))}
          </div>
          <div id="experience-panel" role="tabpanel" tabIndex={0} aria-labelledby={`experience-tab-${tabs.indexOf(tab)}`} className="space-y-5 text-sm leading-relaxed">
            {tab === "Overview" && <>
              <p>{role.summary}</p>
              {role.appointment && <p>{role.appointment} · {role.researchAreas}</p>}
              {!role.researchDetail && <RoleMetrics role={role} />}
              {role.scopeNote && <p>{role.scopeNote}</p>}
              {!role.detailSections?.some(section => section.heading === "Key Accomplishments") && <BulletList bullets={role.bullets} />}
            </>}
            {tab === "Technical Contributions" && <dl className="space-y-3">{role.competencies?.map(item => (
              <div key={item.heading}><dt className="font-semibold">{item.heading}</dt><dd className="text-[var(--muted)]">{item.description}</dd></div>
            ))}</dl>}
            {tab === "Evaluation Pipeline" && <p>Instructor source notebooks → Student-facing notebooks → Submissions → Hidden test restoration → nbgrader execution → Automated validation → HTML feedback and scoring → Targeted review → Final grades</p>}
            {role.detailSections?.filter(section => tabForSection(section.heading) === tab).map(section => (
              <section key={section.heading}><h3 className="mb-2 font-semibold">{section.heading}</h3><BulletList bullets={section.bullets} /></section>
            ))}
            {tab === "Research Objectives" && <><p>{role.researchDetail?.objective}</p><ResearchShowcase role={role} /></>}
            {tab === "Research & Experiments" && <ResearchDetails role={role} />}
            {tab === "Technology Stack" && <RoleTechnologies role={role} />}
          </div>
        </div>
      </motion.div>
      {/* Keep the cursor in the top layer, outside the animated container. */}
      <CustomCursor manageDocumentCursor={false} />
    </dialog>,
    document.body,
  );
}

export default function Experience() {
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const closeDetails = useCallback(() => setSelectedRole(null), []);
  const [displayRoles, setDisplayRoles] = useState<Role[]>([]);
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

  const milestones = [
    { date: 2017, key: "bachelors", education: <Education degree="B.E. Computer Science & Engineering" institution="D.Y. Patil College of Engineering & Technology" date="2017 – 2021" location="Kolhapur, India" logo="/dypcet-logo.png" /> },
    { date: 2024, key: "masters", education: <Education degree="M.S. Computer Science" institution="Clemson University" date="January 2024 – December 2025" location="Clemson, SC" logo="/clemson-university-logo.png" detail="Data Science & Informatics · GPA 3.7/4.0" /> },
  ].map(item => ({ ...item, timestamp: Date.UTC(item.date, 0, 1) }));
  const entries = [
    ...milestones.map(item => ({ key: item.key, timestamp: item.timestamp, Icon: GraduationCap, content: item.education })),
    ...displayRoles.map(role => ({
      key: role.id ?? role.title,
      timestamp: Date.parse(role.period.split(" – ")[0] + " UTC"),
      Icon: role.researchDetail ? BrainCircuit : Briefcase,
      content: <CompactRole role={role} open={() => setSelectedRole(role)} />,
    })),
  ].sort((a, b) => a.timestamp - b.timestamp);

  return (
    <div className="container-max py-10 md:py-14">
      <div className="mx-auto max-w-[1024px]">
        <header>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--muted)]"><Briefcase aria-hidden="true" size={14} />Career &amp; Experience</p>
          <h1 className="text-3xl font-bold text-[var(--text)] md:text-5xl">Professional Experience</h1>
          <p className="mt-3 text-sm text-[var(--muted)]">From enterprise software systems to applied machine learning and advanced AI research.</p>
          <ol aria-label="Career progression" className="my-6 grid grid-cols-3 gap-2">
            {[{ label: "Software Engineering", Icon: Code2 }, { label: "Applied Machine Learning and Data Science", Icon: ChartNoAxesCombined }, { label: "AI Engineering", Icon: BrainCircuit }].map(({ label, Icon }, index) => (
              <li key={label} className="relative flex flex-col items-center justify-center gap-2 rounded-lg bg-[var(--tag-bg)] px-2 py-3 text-center text-xs font-semibold">
                <Icon aria-hidden="true" size={18} className="text-[var(--hero-accent)]" />{label}
                {index < 2 && <ChevronRight aria-hidden="true" size={12} className="absolute -right-2.5 z-10 text-[var(--muted)]" />}
              </li>
            ))}
          </ol>
        </header>
        <ol className="relative ml-2 space-y-8 border-l border-[var(--border)] pl-5 sm:pl-7">
          {entries.map(({ key, Icon, content }) => (
            <li key={key} className="relative">
              <span aria-hidden="true" className="absolute -left-[25px] top-[17px] z-10 size-2.5 rounded-full bg-[var(--hero-accent)] ring-4 ring-[var(--bg)] sm:-left-[33px]" />
              <Icon aria-hidden="true" size={18} className={`absolute -left-[48px] top-3 sm:-left-[56px] ${Icon === GraduationCap ? "text-[var(--muted)]" : "text-[var(--hero-accent)]"}`} />
              {content}
            </li>
          ))}
        </ol>
        <div className="mt-7 flex justify-center">
          <a href="/projects" className="inline-flex min-h-10 items-center gap-2 px-2 py-2 text-sm font-medium text-sky-600 transition-colors hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300">
            Explore technical projects <ArrowRight aria-hidden="true" size={15} />
          </a>
        </div>
      </div>
      {selectedRole && <ExperienceDetails role={selectedRole} onClose={closeDetails} />}
    </div>
  );
}

function BulletList({ bullets }: { bullets: string[] }) {
  return <ul className="list-disc space-y-1 pl-4 text-sm leading-snug text-[var(--muted)]">{bullets.map(text => <li key={text}>{text}</li>)}</ul>;
}

function Education({ degree, institution, date, location, logo, detail }: {
  degree: string; institution: string; date: string; location: string; logo: string; detail?: string;
}) {
  return <article className="flex items-center gap-3 py-2 sm:gap-4">
    <Image src={logo} alt="" width={logo.includes("clemson") ? 48 : 72} height={logo.includes("clemson") ? 48 : 48} className={`${logo.includes("clemson") ? "h-12 w-12" : "h-12 w-[72px]"} shrink-0 object-contain`} />
    <div className="min-w-0">
      <p className="text-xs text-[var(--muted)]">{date} · Education</p>
      <h2 className="mt-1 text-base font-semibold">{degree}</h2>
      <p className="mt-0.5 text-xs text-[var(--muted)]">{institution} · {location}</p>
      {detail && <p className="mt-0.5 text-xs text-[var(--muted)]">{detail}</p>}
    </div>
  </article>;
}

function CompactRole({ role, open }: { role: Role; open: () => void }) {
  const featured = highlights[role.id ?? ""];
  const metrics = (role.metrics ?? []).filter(item => featured?.metrics[item.label]).map(item => ({ value: item.value, label: featured.metrics[item.label] }));
  const tags = featured?.tags ?? role.tags.slice(0, 5).map(tag => tag.label);
  return <article id={role.id} className="relative scroll-mt-24 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
    <header className="flex items-center gap-3">
      <Image src={role.logo} alt="" width={100} height={44} className="h-11 w-24 shrink-0 object-contain" />
      <div className="min-w-0">
        <h2 className={`text-lg font-bold leading-tight ${role.statusLabel ? "pr-16" : ""}`}>{role.title}</h2>
        <p className="mt-1 text-sm">{role.org}</p><p className="text-xs text-[var(--muted)]">{role.period} · {role.location}</p>
      </div>
      {role.statusLabel && <span className="absolute right-4 top-4 rounded-full bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 sm:right-5 sm:top-5">{role.statusLabel}</span>}
    </header>
    <p className="my-2 text-[13px] leading-snug">{featured?.summary ?? role.summary}</p>
    <RoleMetrics compact role={{ ...role, metrics }} />
    <div className="border-t border-[var(--border)] pt-2 [&_ul]:space-y-1 [&_ul]:text-[13px] [&_ul]:leading-snug"><BulletList bullets={featured?.bullets ?? role.bullets.slice(0, 3)} /></div>
    <div className="my-2 flex flex-wrap gap-1.5">{tags.map(tag => <span key={tag} className="rounded-full border border-[var(--border)] bg-[var(--tag-bg)] px-2 py-0.5 text-[11px] text-[var(--muted)]">{tag}</span>)}</div>
    <button type="button" onClick={open} aria-haspopup="dialog" className="flex min-h-9 sm:min-h-7 w-full items-center justify-between text-left text-xs font-semibold hover:text-[var(--hero-accent)]">
      {role.researchDetail ? "Explore research experience" : "Explore experience details"}<Maximize2 aria-hidden="true" size={14} />
    </button>
  </article>;
}
