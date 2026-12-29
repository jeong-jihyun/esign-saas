-- 사인함 예약. 운영 DB에서만 쓴다(pg_cron, pg_net 필요). 시험용 DB에는 넣지 않는다
select cron.schedule('sainham-tick', '0 * * * *', $$ select net.http_post(url := 'https://vvnbwfkmjaxgwjfrrbvk.supabase.co/functions/v1/sainham', body := '{"a":"tick"}'::jsonb, headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 10000) $$);
