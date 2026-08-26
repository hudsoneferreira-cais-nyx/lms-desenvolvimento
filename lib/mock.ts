import type { AppData, Lesson, Person, Trail } from "./types";

export const mockLessons: Lesson[] = [
  { id: 1, title: "Conversas que desenvolvem", type: "Vídeo", time: "12 min", progress: 72, color: "coral", tag: "Liderança" },
  { id: 2, title: "Como construir confiança", type: "Interativo", time: "18 min", progress: 0, color: "mint", tag: "Cultura" },
  { id: 3, title: "Feedback sem ruído", type: "Podcast", time: "9 min", progress: 0, color: "butter", tag: "Comunicação" },
  { id: 4, title: "Decisões em cenários incertos", type: "Artigo", time: "7 min", progress: 100, color: "violet", tag: "Estratégia" },
  { id: 5, title: "A segurança para discordar", type: "Vídeo", time: "16 min", progress: 35, color: "blue", tag: "Times" },
  { id: 6, title: "Rituais de alinhamento", type: "PDF", time: "10 min", progress: 0, color: "green", tag: "Gestão" },
];

export const mockManagerLessons: Lesson[] = [
  { id: 101, title: "O papel da liderança hoje", type: "Vídeo", time: "14 min", progress: 100, color: "violet", tag: "Liderança" },
  { id: 102, title: "Delegação com clareza", type: "Vídeo", time: "17 min", progress: 68, color: "blue", tag: "Gestão" },
  { id: 103, title: "Conduzindo reuniões 1:1", type: "Interativo", time: "20 min", progress: 25, color: "mint", tag: "Pessoas" },
  { id: 104, title: "Gestão de conflitos", type: "Podcast", time: "11 min", progress: 0, color: "coral", tag: "Comunicação" },
  { id: 105, title: "Decisões difíceis na liderança", type: "Artigo", time: "8 min", progress: 0, color: "butter", tag: "Estratégia" },
  { id: 106, title: "Indicadores para desenvolver o time", type: "PDF", time: "13 min", progress: 0, color: "green", tag: "Resultados" },
];

export const mockTrails: Trail[] = [
  { title: "Liderança na prática", modules: 8, progress: 64, people: 48, status: "Publicada", tone: "purple" },
  { title: "Cultura de atendimento", modules: 6, progress: 38, people: 72, status: "Publicada", tone: "blue" },
  { title: "Primeiros 30 dias", modules: 5, progress: 81, people: 18, status: "Publicada", tone: "green" },
  { title: "Formação de gestores 2026", modules: 10, progress: 0, people: 0, status: "Rascunho", tone: "orange" },
];

export const mockPeople: Person[] = [
  { name: "Marina Souza", initials: "MS", role: "Coord. Comercial", progress: 84, status: "Em dia", color: "#7467df", email: "marina@horizonte.com" },
  { name: "Bruno Lima", initials: "BL", role: "Analista de Pessoas", progress: 67, status: "Em dia", color: "#e78f7d", email: "bruno@horizonte.com" },
  { name: "Carla Nunes", initials: "CN", role: "Supervisora", progress: 42, status: "Atenção", color: "#62a881", email: "carla@horizonte.com" },
  { name: "Diego Alves", initials: "DA", role: "Consultor", progress: 26, status: "Atrasado", color: "#d69a45", email: "diego@horizonte.com" },
  { name: "Elisa Monteiro", initials: "EM", role: "Analista Comercial", progress: 91, status: "Em dia", color: "#5b8eaf", email: "elisa@horizonte.com" },
];

export const mockData: AppData = {
  demo: true,
  viewer: {
    id: null,
    name: "Hudson Camargo",
    initials: "HC",
    email: "demo@grupohorizonte.com",
    role: "colaborador",
    organizationId: null,
    organizationName: "Grupo Horizonte",
    organizationInitials: "GH",
    isPlatformAdmin: false,
  },
  lessons: mockLessons,
  managerLessons: mockManagerLessons,
  trails: mockTrails,
  people: mockPeople,
  favorites: [3, 4],
  favoriteUuids: [],
};
