-- ============================================================================
-- PetSafe — Agendamento do envio de notificações (pg_cron + pg_net)
--
-- NÃO é uma migração: depende da URL do projeto e de um segredo, que variam
-- por ambiente. Rode UMA VEZ no SQL Editor do Supabase, depois de:
--   1. aplicar a migração 20261129120000_notificacoes_e_lembretes_saude.sql;
--   2. publicar a função:  supabase functions deploy enviar-notificacoes --no-verify-jwt
--   3. definir o segredo:  supabase secrets set NOTIFICACOES_CRON_SECRET=<valor-aleatorio>
--   4. ativar as extensões pg_cron e pg_net (Database > Extensions).
--
-- Troque os dois valores <...> abaixo. O segredo fica no Vault, não no código.
-- ============================================================================

select vault.create_secret('https://<PROJECT-REF>.supabase.co', 'petsafe_url_projeto');
select vault.create_secret('<MESMO-VALOR-DE-NOTIFICACOES_CRON_SECRET>', 'petsafe_cron_secret');

-- Job 1: gera os avisos de lembretes vencidos direto no banco (canal "app"
-- funciona mesmo que a Edge Function ainda não esteja publicada).
select cron.schedule(
  'petsafe-gerar-avisos-lembretes',
  '* * * * *',
  $$ select public.gerar_notificacoes_lembretes(); $$
);

-- Job 2: chama a Edge Function, que envia push e e-mail.
select cron.schedule(
  'petsafe-enviar-notificacoes',
  '* * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'petsafe_url_projeto')
           || '/functions/v1/enviar-notificacoes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'petsafe_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

-- Conferir:   select * from cron.job;
--             select * from cron.job_run_details order by start_time desc limit 20;
-- Remover:    select cron.unschedule('petsafe-enviar-notificacoes');
--             select cron.unschedule('petsafe-gerar-avisos-lembretes');
