export const RESUME_URL = "/api/resume";
export const RESUME_DOWNLOAD_NAME = "Aditya-More-Resume.pdf";
export const BUNDLED_RESUME_FILE = "Aditya More -Resume.pdf";
export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export function validateResumeUpload(input: { name:string; type:string; size:number; header?:Uint8Array }) {
  if (!input.name.toLowerCase().endsWith(".pdf") || input.type !== "application/pdf") return "Choose a PDF file.";
  if (input.size < 5 || input.size > MAX_RESUME_BYTES) return "The PDF must be between 5 bytes and 5 MB.";
  if (input.header && String.fromCharCode(...input.header.slice(0, 5)) !== "%PDF-") return "The selected file is not a valid PDF.";
  return null;
}
