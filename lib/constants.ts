export const DISCIPLINES = [
  { value: "dpharm", label: "D.Pharm" },
  { value: "bpharm", label: "B.Pharm" },
  { value: "mpharm", label: "M.Pharm" },
  { value: "phd", label: "Ph.D." },
] as const;

// ---------------------------------------------------------------------------
// LIBRARY FOLDERS. To add another folder (e.g. "Previous papers"), add one line
// here. Nothing else needs to change (the database accepts any short folder id).
// ---------------------------------------------------------------------------
export const FOLDERS = [
  { value: "notes", label: "Notes", desc: "Theory and lecture notes" },
  { value: "practical", label: "Practicals", desc: "Lab manuals, practical records, viva questions" },
  { value: "assignments", label: "Assignments", desc: "Assignment sheets, question banks and solutions" },
  { value: "papers", label: "Previous Papers", desc: "Past exam and sessional question papers" },
  { value: "books", label: "Books & References", desc: "Textbooks, reference books and journals" },
  { value: "videos", label: "Video Lectures", desc: "Recorded lectures and demonstration videos" },
  { value: "syllabus", label: "Syllabus", desc: "Syllabus, curriculum and exam scheme" },
  { value: "other", label: "Other", desc: "Forms, circulars and anything else" },
] as const;

export type FolderValue = (typeof FOLDERS)[number]["value"];

// Old files (uploaded before folders existed) have no folder: they count as Notes.
export function normFolder(value?: string | null): FolderValue {
  return FOLDERS.find((f) => f.value === value)?.value ?? "notes";
}

export function folderLabel(value?: string | null): string {
  return FOLDERS.find((f) => f.value === normFolder(value))!.label;
}

export const isFolder = (value: unknown): value is FolderValue =>
  FOLDERS.some((f) => f.value === value);

// Subject sub-folders are created automatically from the "Subject" field.
// These names are only suggestions in the Subject box, so every uploader spells
// them the same way. Anything else can still be typed.
export const SUBJECT_SUGGESTIONS: Record<string, string[]> = {
  dpharm: [
    "Pharmaceutics",
    "Pharmaceutical Chemistry",
    "Pharmacognosy",
    "Biochemistry and Clinical Pathology",
    "Human Anatomy and Physiology",
    "Health Education and Community Pharmacy",
    "Pharmacology",
    "Pharmaceutical Jurisprudence",
    "Drug Store and Business Management",
    "Hospital and Clinical Pharmacy",
  ],
  bpharm: [
    "Human Anatomy and Physiology",
    "Pharmaceutical Analysis",
    "Pharmaceutics",
    "Pharmaceutical Organic Chemistry",
    "Biochemistry",
    "Pathophysiology",
    "Pharmaceutical Microbiology",
    "Physical Pharmaceutics",
    "Medicinal Chemistry",
    "Pharmacology",
    "Pharmacognosy",
    "Industrial Pharmacy",
    "Pharmaceutical Jurisprudence",
    "Instrumental Methods of Analysis",
    "Biopharmaceutics and Pharmacokinetics",
    "Pharmaceutical Biotechnology",
    "Quality Assurance",
    "Clinical Pharmacy",
    "Hospital Pharmacy",
  ],
};

// Same subject typed two ways ("pharmacology " / "Pharmacology") = one sub-folder.
export function subjectKey(subject?: string | null): string {
  return (subject ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

export const NO_SUBJECT = "General";

export type Role = "student" | "uploader" | "alumni" | "vice_admin" | "admin" | "teacher";

export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  uploader: "Sub-admin",
  alumni: "Alumni",
  teacher: "Teacher",
  vice_admin: "Vice Admin",
  admin: "Admin",
};

// Admin + Vice Admin: can manage everything.
export function isTop(role?: string | null): boolean {
  return role === "admin" || role === "vice_admin";
}

// Admin + Vice Admin + Sub-admin: can upload.
export function isStaff(role?: string | null): boolean {
  return isTop(role) || role === "uploader" || role === "teacher";
}

export function disciplineLabel(value: string): string {
  if (value === "all") return "All disciplines";
  return DISCIPLINES.find((d) => d.value === value)?.label ?? value;
}

export const MAX_PDF_MB = 25;
export const MAX_IMAGE_MB = 5;

export function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
