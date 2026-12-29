-- 사인함(PRJ-0119) 5단계: 자동 알림, 만료 알림, 기한 늘리기, 서식
-- 링크를 받은 날(turn_at)부터 센다. reminded: 0 아직, 1 이틀째 보냄, 2 닷새째 보냄
alter table public.sign_signers add column turn_at timestamptz, add column reminded int not null default 0;
update public.sign_signers set turn_at = coalesce(mailed_at, step_at) where step <> 'wait';
alter table public.sign_docs add column told_at timestamptz;
grant select (told_at) on public.sign_docs to authenticated;
create function public.sign_turn() returns trigger language plpgsql set search_path = '' as $$ begin
  if new.step = 'sent' and (tg_op = 'INSERT' or old.step <> 'sent') then new.turn_at := now(); new.reminded := 0; end if; return new;
end $$;
create trigger sign_signers_turn before insert or update on public.sign_signers for each row execute function public.sign_turn();

-- 알릴 사람을 골라 바로 '보냄'으로 적는다. 두 번 불려도 같은 알림이 두 번 가지 않는다
create function public.sign_due_remind(p_max int) returns setof uuid language sql set search_path = '' as $$
  with c as (
    select s.id, (now() at time zone 'Asia/Seoul')::date - (s.turn_at at time zone 'Asia/Seoul')::date as n
    from public.sign_signers s join public.sign_docs d on d.id = s.doc
    where d.status = 'going' and d.due_at > now() and d.remind and s.step in ('sent', 'viewed') and s.reminded < 2
      and (now() at time zone 'Asia/Seoul')::date - (s.turn_at at time zone 'Asia/Seoul')::date >= case s.reminded when 0 then 2 else 5 end
      and not (coalesce(s.mail_ok, false) and s.mailed_at > now() - interval '12 hours')
    order by s.turn_at limit p_max for update of s skip locked)
  update public.sign_signers s set reminded = case when c.n >= 5 then 2 else 1 end from c where s.id = c.id returning s.id;
$$;
-- 기한이 지난 계약서를 보낸 사람에게 한 번만 알린다
create function public.sign_due_expired(p_max int) returns setof uuid language sql set search_path = '' as $$
  update public.sign_docs set told_at = now() where id in (select id from public.sign_docs where status = 'going' and told_at is null and due_at < now() and due_at > now() - interval '3 days' order by due_at limit p_max for update skip locked) returning id;
$$;
-- 기한 늘리기: 끝나기 전에만, 다섯 번까지, 오늘부터 90일 안. 알림 날짜도 새로 센다
create function public.sign_extend(p_doc uuid, p_owner uuid, p_days int, p_ip text, p_ua text) returns jsonb language plpgsql set search_path = '' as $$
declare d public.sign_docs; t timestamptz; begin
  select * into d from public.sign_docs where id = p_doc and owner = p_owner for update;
  if not found or d.status <> 'going' or d.due_at < now() then return jsonb_build_object('r', 'state'); end if;
  if p_days is null or p_days not in (3, 7, 14, 30) then return jsonb_build_object('r', 'bad'); end if;
  if (select count(*) from public.sign_events where doc = d.id and what = '기한 연장') >= 5 then return jsonb_build_object('r', 'many'); end if;
  t := d.due_at + make_interval(days => p_days); if t > now() + interval '91 days' then return jsonb_build_object('r', 'far'); end if;
  update public.sign_docs set due_at = t where id = d.id;
  update public.sign_signers set turn_at = now(), reminded = 0 where doc = d.id and step in ('sent', 'viewed');
  perform public.sign_log(d.id, '기한 연장', d.from_name, to_char(t at time zone 'Asia/Seoul', 'FMMM"월 "FMDD"일까지"'), p_ip, p_ua); return jsonb_build_object('r', 'ok', 'due', t);
end $$;
do $$ declare f text; begin foreach f in array array['sign_turn()','sign_due_remind(int)','sign_due_expired(int)','sign_extend(uuid,uuid,int,text,text)'] loop
  execute format('revoke all on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f); end loop; end $$;

-- 서식: 계약서 PDF와 서명 칸 자리. 상대의 이름과 메일은 담지 않는다. 쓸 때마다 파일을 복사하므로 서식을 고치거나 지워도 보낸 계약서는 그대로다
create table public.sign_templates (
  id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100), file_name text not null check (char_length(file_name) between 1 and 200),
  file_path text not null unique check (char_length(file_path) <= 120), file_size int not null check (file_size between 1 and 20971520), file_hash text not null check (file_hash ~ '^[0-9a-f]{64}$'), pages int not null check (pages between 1 and 100),
  ord text not null default 'seq' check (ord in ('seq', 'all')), days int not null default 7 check (days between 1 and 90), message text not null default '' check (char_length(message) <= 500), remind boolean not null default true,
  roles jsonb not null check (jsonb_typeof(roles) = 'array' and jsonb_array_length(roles) between 1 and 4 and pg_column_size(roles) <= 4000), fields jsonb not null default '[]' check (jsonb_typeof(fields) = 'array' and pg_column_size(fields) <= 60000),
  used int not null default 0 check (used >= 0), used_at timestamptz, created_at timestamptz not null default now(), check (split_part(file_path, '/', 1) = owner::text)
);
comment on table public.sign_templates is '사인함(PRJ-0119) 서식. 본인만 읽고 쓴다';
create index sign_templates_owner on public.sign_templates (owner, created_at desc);
alter table public.sign_templates enable row level security; revoke all on public.sign_templates from anon, authenticated;
grant select, delete on public.sign_templates to authenticated;
grant insert (id, title, file_name, file_path, file_size, file_hash, pages, ord, days, message, remind, roles, fields) on public.sign_templates to authenticated;
grant update (title, used, used_at) on public.sign_templates to authenticated;
create function public.sign_template_room() returns boolean language sql stable security definer set search_path = '' as $$ select count(*) < 20 from public.sign_templates where owner = (select auth.uid()) $$;
revoke all on function public.sign_template_room() from public, anon; grant execute on function public.sign_template_room() to authenticated;
create policy sign_templates_select on public.sign_templates for select to authenticated using (owner = (select auth.uid()));
create policy sign_templates_insert on public.sign_templates for insert to authenticated with check (owner = (select auth.uid()) and (select public.sign_template_room()));
create policy sign_templates_update on public.sign_templates for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy sign_templates_delete on public.sign_templates for delete to authenticated using (owner = (select auth.uid()));
