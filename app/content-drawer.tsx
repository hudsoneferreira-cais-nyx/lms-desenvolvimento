"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { completeContent, loadMediaUrl, saveProgress } from "./actions";
import { useData } from "./data-context";
import type { Lesson } from "@/lib/types";

/**
 * Player real por tipo de conteúdo, com salvamento de progresso.
 * Em modo demonstração cai no placeholder original do protótipo.
 */
export default function ContentDrawer({
  title,
  notify,
}: {
  title: string;
  notify: (message: string) => void;
}) {
  const data = useData();
  const all = [...data.lessons, ...data.managerLessons];
  const lesson: Lesson | undefined =
    all.find((l) => l.title === title) ?? all[0];

  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState((lesson?.progress ?? 0) >= 100);
  const [pending, startTransition] = useTransition();
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const lastSaved = useRef(0);

  const uuid = lesson?.uuid;
  const type = lesson?.contentType;
  const needsFile = type === "video" || type === "audio" || type === "image" || type === "pdf" || type === "external";

  useEffect(() => {
    if (!uuid || !needsFile) return;
    let alive = true;
    setLoading(true);
    loadMediaUrl(uuid)
      .then((value) => alive && setUrl(value))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [uuid, needsFile]);

  // Salva a posição no máximo a cada 10s de reprodução.
  function handleTimeUpdate() {
    const el = mediaRef.current;
    if (!el || !uuid || !el.duration) return;
    const now = Date.now();
    if (now - lastSaved.current < 10_000) return;
    lastSaved.current = now;
    const percent = Math.round((el.currentTime / el.duration) * 100);
    void saveProgress(uuid, percent, el.currentTime);
  }

  function markDone() {
    if (!uuid) {
      setDone(true);
      notify("Conteúdo marcado como concluído.");
      return;
    }
    startTransition(async () => {
      const result = await completeContent(uuid);
      setDone(result.ok);
      notify(result.message);
    });
  }

  const label = lesson
    ? `${lesson.type.toUpperCase()} • ${lesson.time.toUpperCase()}`
    : "CONTEÚDO";

  return (
    <div>
      <span className="pill purple">{label}</span>
      <p className="drawer-kicker">
        {lesson?.tag ?? "Desenvolvimento"}
        {data.demo ? " • Módulo 4" : ""}
      </p>
      <h2>{title}</h2>
      <p className="drawer-lead">
        {lesson?.bodyText && type !== "text"
          ? lesson.bodyText.slice(0, 180)
          : "Aprenda com conceitos objetivos, exemplos reais e uma atividade de aplicação."}
      </p>

      {data.demo || !lesson?.uuid ? (
        <div className={`video-placeholder ${playing ? "playing" : ""}`}>
          <button onClick={() => setPlaying(!playing)}>{playing ? "Ⅱ" : "▶"}</button>
          <span>{playing ? "06:12" : "04:38"} / 12:10</span>
        </div>
      ) : (
        <Player
          type={type}
          url={url}
          loading={loading}
          bodyText={lesson.bodyText}
          onRef={(el) => (mediaRef.current = el)}
          onTimeUpdate={handleTimeUpdate}
          onEnded={markDone}
        />
      )}

      <h3>Neste conteúdo</h3>
      <ul className="lesson-list">
        <li>
          <span>✓</span>Preparação antes da conversa
        </li>
        <li>
          <span>2</span>Escuta e perguntas poderosas
        </li>
        <li>
          <span>3</span>Acordos e acompanhamento
        </li>
      </ul>

      <div className="drawer-actions">
        <button
          className="secondary"
          onClick={() => {
            if (url) window.open(url, "_blank", "noopener");
            else notify("Material complementar preparado.");
          }}
        >
          Baixar material
        </button>
        <button className="primary" onClick={markDone} disabled={pending}>
          {done ? "✓ Conteúdo concluído" : pending ? "Salvando…" : "Marcar como concluído"}
        </button>
      </div>
    </div>
  );
}

function Player({
  type,
  url,
  loading,
  bodyText,
  onRef,
  onTimeUpdate,
  onEnded,
}: {
  type?: string;
  url: string | null;
  loading: boolean;
  bodyText?: string | null;
  onRef: (el: HTMLVideoElement | HTMLAudioElement | null) => void;
  onTimeUpdate: () => void;
  onEnded: () => void;
}) {
  if (type === "text") {
    return <div className="media-text">{bodyText || "Este conteúdo ainda não tem texto."}</div>;
  }
  if (loading) return <div className="media-missing">Carregando conteúdo…</div>;
  if (!url) return <div className="media-missing">Nenhum arquivo anexado a este conteúdo.</div>;

  if (type === "video") {
    return (
      <div className="media-frame">
        <video ref={onRef} src={url} controls onTimeUpdate={onTimeUpdate} onEnded={onEnded} />
      </div>
    );
  }
  if (type === "audio") {
    return (
      <div className="media-frame">
        <audio ref={onRef} src={url} controls onTimeUpdate={onTimeUpdate} onEnded={onEnded} />
      </div>
    );
  }
  if (type === "image") {
    return (
      <div className="media-frame">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" />
      </div>
    );
  }
  return (
    <div className="media-frame">
      <iframe src={url} title="Conteúdo" />
    </div>
  );
}
