import type { Role } from "./constants";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string;
  role: Role;
  approved?: boolean;
  discipline: string;
  enrollment_number: string | null;
  created_at: string;
};

export type Notice = {
  id: string;
  title: string;
  body: string;
  discipline: string;
  author_id: string;
  author_name: string;
  image_path: string | null;
  pinned: boolean;
  created_at: string;
};

export type LectureNote = {
  id: string;
  title: string;
  subject: string;
  discipline: string;
  category?: string | null; // library folder: notes / practical / syllabus
  kind: "pdf" | "video";
  file_path: string | null;
  file_name: string | null;
  video_url: string | null;
  uploader_id: string;
  uploader_name: string;
  created_at: string;
};

export type AlumniProfile = {
  id: string;
  user_id: string | null;
  full_name: string;
  batch: string;
  discipline: string | null;
  job_title: string | null;
  organization: string | null;
  city: string | null;
  bio: string | null;
  linkedin: string | null;
  created_at: string;
};

export type GalleryItem = {
  id: string;
  title: string;
  image_path: string;
  created_at: string;
};

export type Video = {
  id: string;
  title: string;
  youtube_url: string;
  description: string;
  created_at: string;
};

export type DriveFile = {
  id: string;
  title: string;
  subject: string;
  discipline: string;
  category?: string | null; // library folder: notes / practical / syllabus
  drive_file_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number | null;
  uploader_name: string;
  created_at: string;
};
