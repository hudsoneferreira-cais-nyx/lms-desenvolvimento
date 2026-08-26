"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, isConfigured } from "@/lib/supabase/server";
import { getSignedUrl, getTrackDetail } from "@/lib/data";
import type { ContentType, TrackModule } from "@/lib/types";

export type ActionResult = { ok: boolean; message: string; id?: string };

const DEMO: ActionResult = {
  ok: false,
  message: "Modo demonstração: configure o Supabase para salvar de verdade.",
};

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, organization_id, role, is_platform_admin")
    .eq("id", data.user.id)
    .single();

  return profile ? { supabase, profile } : null;
}

// ---------------------------------------------------------------- trilhas

export async function createTrack(form: FormData): Promise<ActionResult> {
  if (!isConfigured) return DEMO;
  const ctx = await session();
  if (!ctx) return { ok: false, message: "Sessão expirada. Entre novamente." };

  const title = String(form.get("title") ?? "").trim();
  if (!title) return { ok: false, message: "Informe um título para a trilha." };

  const { data, error } = await ctx.supabase
    .from("tracks")
    .insert({
      organization_id: ctx.profile.organization_id,
      title,
      description: String(form.get("description") ?? "") || null,
      audience: (String(form.get("audience") ?? "all") as "all" | "employee" | "manager"),
      status: form.get("publish") === "on" ? "published" : "draft",
      tone: String(form.get("tone") ?? "purple"),
      created_by: ctx.profile.id,
    })
    .select("id")
    .single();

  if (error) return { ok: false, message: error.message };

  revalidatePath("/");
  return { ok: true, message: "Trilha criada com sucesso.", id: data.id };
}

export async function createModule(form: FormData): Promise<ActionResult> {
  if (!isConfigured) return DEMO;
  const ctx = await session();
  if (!ctx) return { ok: false, message: "Sessão expirada. Entre novamente." };

  const trackId = String(form.get("track_id") ?? "");
  const title = String(form.get("title") ?? "").trim();
  if (!trackId || !title) return { ok: false, message: "Escolha a trilha e informe o título do módulo." };

  const { count } = await ctx.supabase
    .from("modules")
    .select("id", { count: "exact", head: true })
    .eq("track_id", trackId);

  const { data, error } = await ctx.supabase
    .from("modules")
    .insert({
      track_id: trackId,
      title,
      description: String(form.get("description") ?? "") || null,
      order_index: count ?? 0,
    })
    .select("id")
    .single();

  if (error) return { ok: false, message: error.message };

  revalidatePath("/");
  return { ok: true, message: "Módulo adicionado.", id: data.id };
}

// --------------------------------------------------------------- conteúdo

const MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

export async function createContent(form: FormData): Promise<ActionResult> {
  if (!isConfigured) return DEMO;
  const ctx = await session();
  if (!ctx) return { ok: false, message: "Sessão expirada. Entre novamente." };

  const title = String(form.get("title") ?? "").trim();
  if (!title) return { ok: false, message: "Informe um título para o conteúdo." };

  const type = String(form.get("type") ?? "video") as ContentType;
  const moduleId = String(form.get("module_id") ?? "") || null;
  const file = form.get("file");
  const hasFile = file instanceof File && file.size > 0;

  if (hasFile && file.size > MAX_BYTES) {
    return { ok: false, message: "Arquivo acima de 2 GB. Envie um arquivo menor." };
  }
  if (type === "text" && !String(form.get("body_text") ?? "").trim()) {
    return { ok: false, message: "Conteúdo em texto precisa do corpo do texto." };
  }
  if (["video", "audio", "image", "pdf"].includes(type) && !hasFile && !form.get("external_url")) {
    return { ok: false, message: "Envie um arquivo ou informe uma URL externa." };
  }

  let orderIndex = 0;
  if (moduleId) {
    const { count } = await ctx.supabase
      .from("contents")
      .select("id", { count: "exact", head: true })
      .eq("module_id", moduleId);
    orderIndex = count ?? 0;
  }

  const { data: created, error } = await ctx.supabase
    .from("contents")
    .insert({
      organization_id: ctx.profile.organization_id,
      module_id: moduleId,
      title,
      description: String(form.get("description") ?? "") || null,
      type,
      body_text: String(form.get("body_text") ?? "") || null,
      external_url: String(form.get("external_url") ?? "") || null,
      cover_color: String(form.get("cover_color") ?? "coral"),
      tag: String(form.get("tag") ?? "") || null,
      duration_seconds: Number(form.get("duration_minutes") ?? 0) * 60,
      order_index: orderIndex,
      status: form.get("publish") === "on" ? "published" : "draft",
      created_by: ctx.profile.id,
    })
    .select("id")
    .single();

  if (error) return { ok: false, message: error.message };

  // Upload real: {organization_id}/{content_id}/{arquivo}
  if (hasFile) {
    const safeName = file.name.replace(/[^\w.\-]+/g, "_");
    const path = `${ctx.profile.organization_id}/${created.id}/${safeName}`;

    const { error: uploadError } = await ctx.supabase.storage
      .from("lms-content")
      .upload(path, file, { contentType: file.type, upsert: true });

    if (uploadError) {
      await ctx.supabase.from("contents").delete().eq("id", created.id);
      return { ok: false, message: `Falha no upload: ${uploadError.message}` };
    }

    await ctx.supabase.from("contents").update({ storage_path: path }).eq("id", created.id);
  }

  revalidatePath("/");
  return { ok: true, message: "Conteúdo publicado.", id: created.id };
}

export async function publishContent(contentId: string, publish: boolean): Promise<ActionResult> {
  if (!isConfigured) return DEMO;
  const ctx = await session();
  if (!ctx) return { ok: false, message: "Sessão expirada. Entre novamente." };

  const { error } = await ctx.supabase
    .from("contents")
    .update({ status: publish ? "published" : "draft", updated_at: new Date().toISOString() })
    .eq("id", contentId);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/");
  return { ok: true, message: publish ? "Conteúdo publicado." : "Conteúdo voltou para rascunho." };
}

export async function deleteContent(contentId: string): Promise<ActionResult> {
  if (!isConfigured) return DEMO;
  const ctx = await session();
  if (!ctx) return { ok: false, message: "Sessão expirada. Entre novamente." };

  const { data: row } = await ctx.supabase
    .from("contents")
    .select("storage_path")
    .eq("id", contentId)
    .single();

  if (row?.storage_path) {
    await ctx.supabase.storage.from("lms-content").remove([row.storage_path]);
  }

  const { error } = await ctx.supabase.from("contents").delete().eq("id", contentId);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/");
  return { ok: true, message: "Conteúdo removido." };
}

// --------------------------------------------------------------- consumo

export async function saveProgress(
  contentId: string,
  percent: number,
  positionSeconds = 0,
): Promise<ActionResult> {
  if (!isConfigured) return DEMO;
  const ctx = await session();
  if (!ctx) return { ok: false, message: "Sessão expirada. Entre novamente." };

  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const status = clamped >= 100 ? "completed" : clamped > 0 ? "in_progress" : "not_started";

  const { error } = await ctx.supabase.from("user_progress").upsert(
    {
      user_id: ctx.profile.id,
      content_id: contentId,
      progress_percent: clamped,
      last_position_seconds: Math.round(positionSeconds),
      status,
      completed_at: clamped >= 100 ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,content_id" },
  );

  if (error) return { ok: false, message: error.message };
  return { ok: true, message: clamped >= 100 ? "Conteúdo concluído." : "Progresso salvo." };
}

export async function completeContent(contentId: string): Promise<ActionResult> {
  const result = await saveProgress(contentId, 100);
  if (result.ok) revalidatePath("/");
  return result;
}

export async function toggleFavorite(contentId: string, on: boolean): Promise<ActionResult> {
  if (!isConfigured) return DEMO;
  const ctx = await session();
  if (!ctx) return { ok: false, message: "Sessão expirada. Entre novamente." };

  const { error } = on
    ? await ctx.supabase.from("favorites").insert({ user_id: ctx.profile.id, content_id: contentId })
    : await ctx.supabase
        .from("favorites")
        .delete()
        .eq("user_id", ctx.profile.id)
        .eq("content_id", contentId);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/");
  return { ok: true, message: on ? "Conteúdo adicionado aos favoritos." : "Removido dos favoritos." };
}

// ------------------------------------------------------ leitura sob demanda

export async function loadTrackModules(trackId: string): Promise<TrackModule[]> {
  return getTrackDetail(trackId);
}

export async function loadMediaUrl(contentId: string): Promise<string | null> {
  return getSignedUrl(contentId);
}

export async function loadTrackOptions() {
  if (!isConfigured) return [];
  const ctx = await session();
  if (!ctx) return [];

  const { data } = await ctx.supabase
    .from("tracks")
    .select("id, title, modules(id, title, order_index)")
    .order("created_at", { ascending: false });

  return (data ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    modules: ((t.modules ?? []) as { id: string; title: string; order_index: number }[])
      .sort((a, b) => a.order_index - b.order_index)
      .map((m) => ({ id: m.id, title: m.title })),
  }));
}

// ------------------------------------------------------------------ auth

export async function signOut() {
  if (isConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
