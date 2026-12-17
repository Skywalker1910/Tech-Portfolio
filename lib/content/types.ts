export type ContentKind = "projects" | "experience";

export type BaseContent = {
  id: string;
  title: string;
  published: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

export type ProjectContent = BaseContent & {
  kind: "project";
  blurb: string;
  description: string;
  highlights: string[];
  tags: string[];
  year: number;
  status: "completed" | "in-progress" | "planned";
  featured: boolean;
  featuredOrder?: number;
  github?: string;
  demo?: string;
  huggingface?: string;
  link?: string;
  technicalDetails?: Array<{label:string;detail:string}>;
  evaluation?: Array<{metric:string;value:string;context:string;source?:string}>;
  limitations?: string[];
};

export type ExperienceContent = BaseContent & {
  kind: "experience";
  organization: string;
  client?: string;
  displayPeriod?: string;
  timelineTags?: string[];
  metrics?: Array<{ value: string; label: string }>;
  competencyLayout?: "stacked";
  competencies?: Array<{ icon: "BrainCircuit" | "Network" | "Database" | "Activity" | "ShieldCheck" | "Users" | "Code2" | "ListChecks" | "Server" | "ChartNoAxesCombined" | "Bug" | "FlaskConical"; heading: string; description: string }>;
  detailSections?: Array<{ heading: string; bullets: string[] }>;
  scopeNote?: string;
  statusLabel?: string;
  appointment?: string;
  projectShowcase?: { sectionHeading:string; heading:string; status:string; description:string };
  researchDetail?: {
    title:string;
    paragraphs:string[];
    status:string;
    objective:string;
    architecture:Array<{ layer:string; heading:string; groups:Array<{ heading?:string; items:string[] }> }>;
    benchmark:{ heading:string; subtitle:string; dimensions:Array<{ heading:string; description:string; metrics:string }> };
    categories:Array<{ area:string; items:string }>;
  };
  department: string;
  subdepartment?: string;
  location: string;
  period: string;
  type: string;
  summary?: string;
  researchAreas?: string;
  bulletHeading?: string;
  tagHeading?: string;
  bullets: string[];
  tags: string[];
  logo?: string;
  accent: "orange" | "violet" | "teal" | "blue" | "pink" | "purple";
  showOnTimeline: boolean;
};

export type PortfolioContent = ProjectContent | ExperienceContent;

export type RagRuntimeSettings = {
  enabled: boolean;
  topK: number;
  maxDistance: number;
  strategy?: "fixed" | "adaptive";
  adaptiveMaxK?: number;
  contextTokenBudget?: number;
  ranking?: import("../rag/ranking").RankingStrategy;
  candidateK?: number;
  focusedQuery?: boolean;
  intentRouting?: boolean;
  updatedAt?: string;
};
