-- ============================================================
-- Agendamento dos lembretes (corre 1x — só depois de fazeres
-- deploy da função "lembretes").
--
-- ANTES DE CORRER, substitui:
--   <PROJECT_REF>       pelo ref do teu projeto (ex.: abcdefghij)
--   <SERVICE_ROLE_KEY>  pela service_role key (Settings > API)
-- ============================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Todos os dias às 09:00 UTC
select cron.schedule(
  'lembretes-eventos',
  '0 9 * * *',
  $$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/lembretes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <SERVICE_ROLE_KEY>'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- Para verificar / remover:
--   select * from cron.job;
--   select cron.unschedule('lembretes-eventos');
