import { Activity, Bot, BriefcaseBusiness, FileText, FolderKanban, LayoutGrid, MessageSquare, Sparkles } from "lucide-react";

export const navigation = [
  { label: "Overview", href: "/admin", icon: LayoutGrid, exact: true },
  { label: "Projects", href: "/admin/projects", icon: FolderKanban },
  { label: "Experience", href: "/admin/experience", icon: BriefcaseBusiness },
  { label: "Resume", href: "/admin/resume", icon: FileText },
  { label: "Messages", href: "/admin/messages", icon: MessageSquare },
  { label: "Traffic", href: "/admin/traffic", icon: Activity },
  { label: "BB-8 & RAG", href: "/admin/rag", icon: Sparkles },
  { label: "Prompt review", href: "/admin/chat-review", icon: MessageSquare },
  { label: "API usage", href: "/admin/ai-usage", icon: Bot },
];

