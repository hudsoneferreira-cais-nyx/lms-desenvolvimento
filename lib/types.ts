export type Role = "colaborador" | "gestor" | "admin";

export type ContentType = "video" | "audio" | "text" | "image" | "pdf" | "external";

/** Aula/conteúdo no formato que o protótipo já consome. */
export type Lesson = {
  id: number;
  uuid?: string;
  title: string;
  type: string;
  time: string;
  progress: number;
  color: string;
  tag: string;
  contentType?: ContentType;
  bodyText?: string | null;
  mediaUrl?: string | null;
  status?: string;
  moduleId?: string | null;
  trackId?: string | null;
};

export type Trail = {
  id?: string;
  title: string;
  description?: string | null;
  modules: number;
  progress: number;
  people: number;
  status: string;
  tone: string;
  audience?: "employee" | "manager" | "all";
};

export type Person = {
  id?: string;
  name: string;
  initials: string;
  role: string;
  progress: number;
  status: string;
  color: string;
  email: string;
};

export type TrackModule = {
  id: string;
  title: string;
  description: string | null;
  orderIndex: number;
  contents: Lesson[];
};

export type Viewer = {
  id: string | null;
  name: string;
  initials: string;
  email: string;
  role: Role;
  organizationId: string | null;
  organizationName: string;
  organizationInitials: string;
  isPlatformAdmin: boolean;
};

export type AppData = {
  demo: boolean;
  viewer: Viewer;
  lessons: Lesson[];
  managerLessons: Lesson[];
  trails: Trail[];
  people: Person[];
  favorites: number[];
  favoriteUuids: string[];
};

export const ROLE_TO_DB: Record<Role, "employee" | "manager" | "admin"> = {
  colaborador: "employee",
  gestor: "manager",
  admin: "admin",
};

export const DB_TO_ROLE: Record<string, Role> = {
  employee: "colaborador",
  manager: "gestor",
  admin: "admin",
};

export const TYPE_LABEL: Record<ContentType, string> = {
  video: "Vídeo",
  audio: "Podcast",
  text: "Artigo",
  image: "Imagem",
  pdf: "PDF",
  external: "Interativo",
};

export function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export function minutesLabel(seconds: number | null | undefined) {
  const m = Math.max(1, Math.round((seconds ?? 0) / 60));
  return `${m} min`;
}
