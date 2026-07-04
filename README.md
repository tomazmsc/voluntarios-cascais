# Voluntários — Cascais Rugby 🏉

PWA para gerir os voluntários do Dramático e Sportivo de Cascais: eventos quinzenais, inscrições em tarefas, pontos, prémios e alertas.

**Stack:** React (Vite + TypeScript) · Tailwind CSS 4 · Supabase (auth, Postgres + RLS, Edge Functions) · Web Push.

---

## 1. Criar o projeto Supabase

1. Vai a [supabase.com](https://supabase.com) → **New project** (região: West EU).
2. Abre o **SQL Editor** e corre o ficheiro [`supabase/schema.sql`](supabase/schema.sql) inteiro (copia e cola).
3. Em **Authentication → Sign In / Up → Email**, desativa **"Confirm email"** (senão cada voluntário tem de confirmar o email antes de entrar — podes ativar mais tarde).
4. Em **Authentication → URL Configuration**, define o Site URL (localhost agora, o domínio Vercel depois).

## 2. Configurar e correr a app

```bash
cp .env.example .env
# preenche VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (Settings > API)
npm install
npm run dev
```

## 3. Promover a tua conta a admin

Regista-te na app e depois corre no SQL Editor:

```sql
update public.profiles set tipo = 'admin' where email = 'tom@rame-rame.pt';
```

(Termina e volta a iniciar sessão na app para o papel ser recarregado.)

A partir daí promoves Heads dentro da app, em **Gestão → Voluntários**.

## 4. Deploy no Vercel

1. Cria um repositório Git e faz push.
2. No Vercel: **Import project**, framework Vite (deteta sozinho).
3. Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`.
4. Atualiza o Site URL no Supabase para o domínio Vercel.

O `vercel.json` já trata do rewrite de SPA.

## 5. Push notifications (fase final)

A app está completa sem push (alertas in-app + calendário .ics cobrem os avisos). Quando quiseres ativar:

```bash
# 1. Gerar chaves VAPID
npx web-push generate-vapid-keys

# 2. Guardar a chave pública no .env (e no Vercel)
#    VITE_VAPID_PUBLIC_KEY=<public key>

# 3. Instalar o CLI do Supabase e fazer login
npm i -g supabase
supabase login
supabase link --project-ref <PROJECT_REF>

# 4. Configurar segredos e fazer deploy das funções
supabase secrets set VAPID_PUBLIC_KEY=<public> VAPID_PRIVATE_KEY=<private>
supabase functions deploy send-push
supabase functions deploy lembretes
```

**Lembretes agendados (7/3/1 dias antes):** depois do deploy, corre [`supabase/cron.sql`](supabase/cron.sql) no SQL Editor (substitui `<PROJECT_REF>` e `<SERVICE_ROLE_KEY>` primeiro). Corre todos os dias às 09:00 UTC.

**iOS:** o push só funciona com a app instalada no ecrã principal (iOS 16.4+). A app mostra essa dica aos utilizadores iOS na página Perfil.

## Regras de negócio implementadas

- **Papéis** — Voluntário: inscreve-se, acumula pontos, resgata prémios, lê alertas. **Head**: + envia alertas, gere eventos/tarefas, vê inscritos e voluntários, confirma presenças, aprova 2.ªs tarefas. **Admin**: tudo, + prémios, resgates e promoção de Heads. Tudo garantido por RLS — o frontend só esconde o que a base de dados já proíbe.
- **Inscrições** — geral (dia inteiro) ou por tarefa. Geral + 1 tarefa é automático; uma **2.ª tarefa fica pendente de aprovação** (Head/Admin) e não ocupa vaga enquanto espera. Evento fechado ou tarefa cheia → entra como **suplente**.
- **Cancelamento** — pela app até **48h antes**; depois disso só um Head/Admin pode cancelar (no painel de gestão).
- **Pontos** — creditados apenas quando a presença é confirmada (tarefa = pontos da tarefa; geral = 1 ponto). Desmarcar presença retira os pontos. `total_pontos` mantém-se por trigger.
- **Resgates** — reservam pontos e stock imediatamente; o voucher só é gerado na aprovação do admin; rejeitar devolve pontos e stock.
- **Alertas** — Heads/Admins enviam a todos; ficam no centro de alertas com estado lido/não lido por pessoa (recibos visíveis na gestão) e disparam push.
- **Toda a escrita sensível** (inscrever, cancelar, aprovar, confirmar presença, resgatar, decidir resgate) passa por funções SQL `security definer` — não há INSERT/UPDATE diretos nessas tabelas.

## Estrutura

```
src/
  pages/           páginas do voluntário (Eventos, Inscrições, Pontos, Prémios, Alertas, Perfil)
  pages/gestao/    painel de gestão (Heads/Admin)
  lib/             supabase, tipos, formatação, .ics, push
  contexts/        AuthContext (sessão + perfil + papéis)
  sw.ts            service worker (precache + push)
supabase/
  schema.sql       esquema completo: tabelas, RLS, funções, triggers
  cron.sql         agendamento dos lembretes
  functions/       Edge Functions: send-push, lembretes
```

## Logótipo

Os ícones em `public/icons/` são placeholders (verde + "CR"). Substitui-os pelo logótipo real do clube mantendo os nomes e tamanhos (192, 512 e maskable 512 com margem de segurança).
