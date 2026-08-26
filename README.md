# Plataforma LMS de Desenvolvimento — MVP

Protótipo navegável convertido em MVP funcional: login real, criação de trilhas,
módulos e conteúdos, upload real de arquivos e progresso salvo por usuário.

O visual e todas as interações do protótipo foram preservados.

---

## O que mudou em relação ao protótipo

| Antes | Agora |
| --- | --- |
| `vinext` + Cloudflare Workers + D1/R2 (stack do ChatGPT Sites) | Next.js 15 padrão, roda em Vercel ou qualquer host Node |
| Dados mockados dentro de `app/page.tsx` | Camada de dados em `lib/data.ts`, lendo Supabase |
| Sem login | Supabase Auth + middleware protegendo as rotas |
| Upload simulado (toast) | Upload real para Supabase Storage, bucket privado |
| Progresso visual fixo | `user_progress` salvo por usuário e conteúdo |
| Sem separação de empresas | `organization_id` + Row Level Security |

**O modo demonstração continua funcionando.** Sem `NEXT_PUBLIC_SUPABASE_URL`
configurado, o app cai automaticamente nos dados mockados e nada é protegido —
exatamente a experiência atual para apresentação comercial.

---

## Setup

### 1. Supabase

Crie o projeto em [supabase.com](https://supabase.com), abra o **SQL Editor** e rode:

1. `supabase/migrations/0001_init.sql` — tabelas, RLS, bucket de storage
2. Suba o app e crie sua conta na tela `/login`
3. Edite o e-mail em `supabase/migrations/0002_seed.sql` e rode — isso cria a
   primeira empresa e promove você a administrador

### 2. Variáveis de ambiente

```bash
cp .env.example .env.local
```

Preencha com os valores de **Project Settings → API**:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

### 3. Rodar

```bash
npm install
npm run dev
```

### 4. Deploy (Vercel)

Suba o repositório e importe na Vercel. Adicione as duas variáveis acima em
**Settings → Environment Variables**. Não precisa de mais nada.

---

## Estrutura

```
app/
  page.tsx            Server Component — busca os dados e injeta no shell
  app-shell.tsx       O protótipo inteiro, agora alimentado por contexto
  data-context.tsx    Provider que entrega dados reais ou mockados
  actions.ts          Server Actions: CRUD, upload, progresso, favoritos
  content-drawer.tsx  Player real por tipo (vídeo, áudio, imagem, PDF, texto)
  create-drawer.tsx   Formulários reais de trilha e conteúdo, com upload
  login/page.tsx      Tela de acesso
  globals.css         Design original + estilos de login e player
lib/
  data.ts             Leitura do Supabase com fallback para mock
  mock.ts             Dados de demonstração
  types.ts            Tipos compartilhados
  supabase/           Clients de browser e servidor
middleware.ts         Renovação de sessão e proteção de rotas
supabase/migrations/  Schema, RLS e seed
```

### Como o protótipo virou data-driven

`app-shell.tsx` é o `page.tsx` original. As constantes mockadas saíram do topo do
arquivo e cada componente passou a ler os mesmos nomes (`lessons`, `trails`,
`people`, `managerLessons`) via `useData()`. O contrato dos dados não mudou —
`lib/data.ts` monta exatamente as mesmas formas a partir do Postgres.

---

## Permissões (RLS)

- **Platform admin** (a consultoria) — enxerga todas as empresas
- **Admin** — enxerga e administra apenas a própria empresa
- **Gestor** — vê o progresso de quem tem `manager_id` apontando para ele
- **Colaborador** — vê trilhas publicadas da empresa e o próprio progresso

Arquivos ficam em bucket privado, no caminho `{organization_id}/{content_id}/{arquivo}`,
e são servidos por signed URL de 1 hora.

---

## Próximos passos sugeridos

1. **Editor de trilhas completo** — reordenar módulos e conteúdos por drag-and-drop
2. **Convite de usuários** — o drawer de convite ainda é simulado; falta o
   `inviteUserByEmail` via Admin API (exige service role, então precisa de uma
   route handler no servidor)
3. **Relatórios reais** — as métricas dos painéis de gestor e admin ainda são
   estáticas; as queries de agregação são diretas sobre `user_progress`
4. **Certificados** — a tabela existe; falta emitir ao concluir 100% da trilha
5. **Upload direto ao Storage** — hoje o arquivo passa pela Server Action
   (limite de 50 MB configurado). Para vídeos grandes, trocar por upload assinado
   direto do browser para o bucket

---

## Cuidados mantidos

- Visual e responsividade intactos, incluindo o modo tablet horizontal
- Troca de perfil no topo preservada para demonstração comercial
- Todas as áreas continuam clicáveis
- Fallback mockado preservado para apresentação sem backend

Deploy inicial
