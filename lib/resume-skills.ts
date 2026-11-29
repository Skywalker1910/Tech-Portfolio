// Exact Skills-section transcription from the currently linked resume.
// Project/experience technologies are intentionally not added to this page.
import { BUNDLED_RESUME_FILE, RESUME_URL } from "./resume-config";

export const RESUME_SKILLS_SOURCE = RESUME_URL;
export const BUNDLED_RESUME_SKILLS_SOURCE = `public/${BUNDLED_RESUME_FILE}`;
export const RESUME_SKILL_CATEGORIES = [
  {id:"programming",title:"Programming & Data",eyebrow:"Languages & Analysis",skills:["Python","SQL","pandas","NumPy","Matplotlib","Seaborn"]},
  {id:"ml",title:"Machine Learning & AI",eyebrow:"Modeling",skills:["PyTorch","scikit-learn","TensorFlow","Keras","Transformers","Deep Learning","NLP","Computer Vision"]},
  {id:"genai",title:"GenAI & LLMs",eyebrow:"Generative AI",skills:["Agentic AI","RAG","LoRA","LLM Evals","Prompt Engineering","vLLM"]},
  {id:"tools",title:"Cloud & Infra",eyebrow:"Delivery",skills:["AWS","Docker","Linux","HPC","Git","GitHub Actions","CI/CD","MLOps"]},
] as const;
