import "server-only";

import { createClient, isConfigured } from "./supabase/server";
import { mockData } from "./mock";
import {
  DB_TO_ROLE,
  TYPE_LABEL,
  initialsOf,
  minutesLabel,
  type AppData,
  type ContentType,
  type Lesson,
  type Person,
  type TrackModule,
  type Trail,
} from "./types";

const COVER_COLORS = ["coral", "mint", "butter", "violet", "blue", "green"];
const TONES = ["purple", "blue", "green", "orange"];
const AVATAR_COLORS = ["#7467df", "#e78f7d", "#62a881", "#d69a45", "#5b8eaf"];

/** ids numéricos estáveis por uuid, para não quebrar o protótipo. */
function numericId(uuid: string) {
  let hash = 0;
  for (let i = 0; i < uuid.length; i++) hash = (hash * 31 + uuid.charCodeAt(i)) | 0;
  return Math.abs(hash) % 2_000_000 + 1000;
}

type ContentRow = {
  id: string;
  title: string;
  description: string | null;
  type: ContentType;
  body_text: string | null;
  storage_path: string | null;
  external_url: string | null;
  cover_color: string | null;
  tag: string | null;
  duration_seconds: number | null;
  status: string;
  module_id: string | null;
  order_index: number;
};

function toLesson(row: ContentRow, progress: number, trackId?: string | null): Lesson {
  return {
    id: numericId(row.id),
    uuid: row.id,
    title: row.title,
    type: TYPE_LABEL[row.type] ?? "Conteúdo",
    time: minutesLabel(row.duration_seconds),
    progress,
    color: row.cover_color ?? COVER_COLORS[numericId(row.id) % COVER_COLORS.length],
    tag: row.tag ?? "Desenvolvimento",
    contentType: row.type,
    bodyText: row.body_text,
    mediaUrl: row.external_url,
    status: row.status,
    moduleId: row.module_id,
    trackId: trackId ?? null,
  };
}

/**
 * Carrega tudo que a tela inicial precisa.
 * Sem Supabase configurado (ou sem sessão), devolve os dados mockados —
 * a demonstração comercial continua funcionando exatamente como antes.
 */
export async function getAppData(): Promise<AppData> {
  if (!isConfigured) return mockData;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return mockData;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, organization_id, is_platform_admin, organizations(name)")
    .eq("id", auth.user.id)
    .single();

  if (!profile) return mockData;

  const orgName =
    (profile.organizations as { name?: string } | null)?.name ?? "Minha empresa";
  const name = profile.full_name ?? profile.email ?? "Usuário";

  const viewer = {
    id: profile.id,
    name,
    initials: initialsOf(name),
    email: profile.email ?? auth.user.email ?? "",
    role: DB_TO_ROLE[profile.role] ?? "colaborador",
    organizationId: profile.organization_id,
    organizationName: orgName,
    organizationInitials: initialsOf(orgName),
    isPlatformAdmin: profile.is_platform_admin,
  };

  const [tracksRes, contentsRes, progressRes, favoritesRes, peopleRes] =
    await Promise.all([
      supabase
        .from("tracks")
        .select("id, title, description, status, tone, audience, modules(id)")
        .order("created_at", { ascending: false }),
      supabase
        .from("contents")
        .select(
          "id, title, description, type, body_text, storage_path, external_url, cover_color, tag, duration_seconds, status, module_id, order_index, modules(track_id, tracks(audience))",
        )
        .order("order_index", { ascending: true }),
      supabase
        .from("user_progress")
        .select("content_id, progress_percent, status")
        .eq("user_id", profile.id),
      supabase.from("favorites").select("content_id").eq("user_id", profile.id),
      supabase
        .from("profiles")
        .select("id, full_name, email, job_title, avatar_color, role")
        .neq("id", profile.id)
        .limit(25),
    ]);

  const progressMap = new Map<string, number>(
    (progressRes.data ?? []).map((p) => [p.content_id, p.progress_percent]),
  );

  const rows = (contentsRes.data ?? []) as unknown as (ContentRow & {
    modules: { track_id: string; tracks: { audience: string } | null } | null;
  })[];

  const allLessons = rows.map((row) =>
    toLesson(row, progressMap.get(row.id) ?? 0, row.modules?.track_id ?? null),
  );

  const managerAudience = new Set(
    rows.filter((r) => r.modules?.tracks?.audience === "manager").map((r) => r.id),
  );

  const lessons = allLessons.filter((l) => !managerAudience.has(l.uuid!));
  const managerLessons = allLessons.filter((l) => managerAudience.has(l.uuid!));

  // Progresso da trilha = média do progresso dos conteúdos dela.
  const trails: Trail[] = (tracksRes.data ?? []).map((t, i) => {
    const own = allLessons.filter((l) => l.trackId === t.id);
    const avg = own.length
      ? Math.round(own.reduce((s, l) => s + l.progress, 0) / own.length)
      : 0;
    return {
      id: t.id,
      title: t.title,
      description: t.description,
      modules: (t.modules as { id: string }[] | null)?.length ?? 0,
      progress: avg,
      people: 0,
      status: t.status === "published" ? "Publicada" : t.status === "archived" ? "Arquivada" : "Rascunho",
      tone: t.tone ?? TONES[i % TONES.length],
      audience: t.audience,
    };
  });

  const people: Person[] = (peopleRes.data ?? []).map((p, i) => {
    const personName = p.full_name ?? p.email ?? "Usuário";
    return {
      id: p.id,
      name: personName,
      initials: initialsOf(personName),
      role: p.job_title ?? (p.role === "manager" ? "Gestor" : p.role === "admin" ? "Administrador" : "Colaborador"),
      progress: 0,
      status: "Em dia",
      color: p.avatar_color ?? AVATAR_COLORS[i % AVATAR_COLORS.length],
      email: p.email ?? "",
    };
  });

  const favoriteUuids = (favoritesRes.data ?? []).map((f) => f.content_id);

  return {
    demo: false,
    viewer,
    lessons: lessons.length ? lessons : [],
    managerLessons,
    trails,
    people,
    favorites: favoriteUuids.map(numericId),
    favoriteUuids,
  };
}

/** Módulos + conteúdos de uma trilha, para o drawer de trilha. */
export async function getTrackDetail(trackId: string): Promise<TrackModule[]> {
  if (!isConfigured) return [];
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];

  const { data } = await supabase
    .from("modules")
    .select(
      "id, title, description, order_index, contents(id, title, description, type, body_text, storage_path, external_url, cover_color, tag, duration_seconds, status, module_id, order_index)",
    )
    .eq("track_id", trackId)
    .order("order_index", { ascending: true });

  const { data: progress } = await supabase
    .from("user_progress")
    .select("content_id, progress_percent")
    .eq("user_id", auth.user.id);

  const map = new Map((progress ?? []).map((p) => [p.content_id, p.progress_percent]));

  return (data ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    orderIndex: m.order_index,
    contents: ((m.contents ?? []) as unknown as ContentRow[])
      .sort((a, b) => a.order_index - b.order_index)
      .map((c) => toLesson(c, map.get(c.id) ?? 0, trackId)),
  }));
}

/** URL temporária (1h) para reproduzir o arquivo no player. */
export async function getSignedUrl(contentId: string): Promise<string | null> {
  if (!isConfigured) return null;
  const supabase = await createClient();

  const { data: content } = await supabase
    .from("contents")
    .select("storage_path, external_url")
    .eq("id", contentId)
    .single();

  if (!content) return null;
  if (content.external_url) return content.external_url;
  if (!content.storage_path) return null;

  const { data } = await supabase.storage
    .from("lms-content")
    .createSignedUrl(content.storage_path, 3600);

  return data?.signedUrl ?? null;
}
