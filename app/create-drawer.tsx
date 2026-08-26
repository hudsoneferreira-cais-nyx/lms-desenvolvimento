"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createContent, createModule, createTrack, loadTrackOptions } from "./actions";
import { useData } from "./data-context";
import type { ContentType } from "@/lib/types";

type TrackOption = { id: string; title: string; modules: { id: string; title: string }[] };

const TYPE_OPTIONS: { value: ContentType; label: string; accept: string }[] = [
  { value: "video", label: "Vídeo", accept: "video/*" },
  { value: "text", label: "Texto / artigo", accept: "" },
  { value: "audio", label: "Podcast / áudio", accept: "audio/*" },
  { value: "pdf", label: "PDF ou material", accept: "application/pdf" },
  { value: "image", label: "Imagem", accept: "image/*" },
  { value: "external", label: "Conteúdo externo (link)", accept: "" },
];

export default function CreateDrawer({
  type,
  close,
  notify,
}: {
  type: "create-content" | "create-trail";
  close: () => void;
  notify: (message: string) => void;
}) {
  const isContent = type === "create-content";
  const data = useData();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const payload = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = isContent ? await createContent(payload) : await createTrack(payload);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      notify(result.message);
      close();
    });
  }

  return (
    <div>
      <p className="drawer-kicker">ADMINISTRAÇÃO</p>
      <h2>{isContent ? "Adicionar novo conteúdo" : "Criar uma nova trilha"}</h2>
      <p className="drawer-lead">
        {isContent
          ? "Publique uma aula independente ou anexe-a a um módulo de trilha."
          : "Organize conteúdos em uma jornada com começo, meio e conclusão."}
      </p>

      {data.demo && (
        <div className="demo-flag">
          <span>●</span> Modo demonstração — configure o Supabase para salvar
        </div>
      )}

      <form ref={formRef} className="create-form" onSubmit={submit}>
        {isContent ? <ContentFields /> : <TrackFields />}

        <label className="check-label">
          <input type="checkbox" name="publish" defaultChecked />
          Publicar imediatamente
        </label>

        {error && <p className="auth-error">{error}</p>}

        <div className="form-actions">
          <button type="button" className="secondary" onClick={close} disabled={pending}>
            Cancelar
          </button>
          <button type="submit" className="primary" disabled={pending}>
            {pending
              ? "Enviando…"
              : isContent
                ? "Adicionar conteúdo"
                : "Criar trilha"}
          </button>
        </div>
      </form>
    </div>
  );
}

function TrackFields() {
  return (
    <>
      <label>
        Título
        <input required name="title" placeholder="Ex.: Formação de novas lideranças" />
      </label>
      <label>
        Objetivo
        <textarea name="description" placeholder="O que o participante deve desenvolver?" />
      </label>
      <label>
        Público
        <select name="audience" defaultValue="all">
          <option value="all">Todos os colaboradores</option>
          <option value="manager">Gestores e lideranças</option>
          <option value="employee">Somente colaboradores</option>
        </select>
      </label>
      <label>
        Cor da capa
        <select name="tone" defaultValue="purple">
          <option value="purple">Roxo</option>
          <option value="blue">Azul</option>
          <option value="green">Verde</option>
          <option value="orange">Laranja</option>
        </select>
      </label>
    </>
  );
}

function ContentFields() {
  const data = useData();
  const [type, setType] = useState<ContentType>("video");
  const [file, setFile] = useState<File | null>(null);
  const [tracks, setTracks] = useState<TrackOption[]>([]);
  const [trackId, setTrackId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (data.demo) return;
    loadTrackOptions().then(setTracks);
  }, [data.demo]);

  const accept = TYPE_OPTIONS.find((o) => o.value === type)?.accept ?? "";
  const modules = tracks.find((t) => t.id === trackId)?.modules ?? [];
  const wantsFile = ["video", "audio", "image", "pdf"].includes(type);

  return (
    <>
      <label>
        Título
        <input required name="title" placeholder="Ex.: Feedback sem ruído" />
      </label>

      <label>
        Formato
        <select
          name="type"
          value={type}
          onChange={(e) => {
            setType(e.target.value as ContentType);
            setFile(null);
          }}
        >
          {TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      {tracks.length > 0 && (
        <>
          <label>
            Trilha
            <select name="track_id" value={trackId} onChange={(e) => setTrackId(e.target.value)}>
              <option value="">Conteúdo avulso (biblioteca)</option>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          {trackId && (
            <label>
              Módulo
              <select name="module_id" defaultValue="">
                <option value="">Sem módulo</option>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}

      {type === "text" && (
        <label>
          Texto do conteúdo
          <textarea name="body_text" placeholder="Escreva o artigo completo aqui." />
        </label>
      )}

      {type === "external" && (
        <label>
          URL do conteúdo
          <input name="external_url" type="url" placeholder="https://…" />
        </label>
      )}

      {wantsFile && (
        <>
          <input
            ref={fileRef}
            type="file"
            name="file"
            accept={accept}
            hidden
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            className="upload-zone"
            onClick={() => fileRef.current?.click()}
          >
            <strong>Selecione um arquivo</strong>
            <small>MP4, MP3, PDF ou imagem • até 2 GB</small>
          </button>
          {file && (
            <p className="file-picked">
              <b>{file.name}</b>
              <span>{(file.size / 1024 / 1024).toFixed(1)} MB</span>
            </p>
          )}
        </>
      )}

      <label>
        Tema
        <input name="tag" placeholder="Ex.: Liderança" />
      </label>

      <label>
        Duração estimada (minutos)
        <input name="duration_minutes" type="number" min={0} defaultValue={10} />
      </label>
    </>
  );
}

export { createModule };
