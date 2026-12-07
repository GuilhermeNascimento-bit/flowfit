-- Avisos diários: todo dia às 08:00 de São Paulo (11:00 UTC).
-- O painel do gerente também chama gerar_avisos() ao abrir; por ser idempotente, não duplica.
create extension if not exists pg_cron;

select cron.schedule('gerar-avisos-diario', '0 11 * * *', $$select public.gerar_avisos()$$);
