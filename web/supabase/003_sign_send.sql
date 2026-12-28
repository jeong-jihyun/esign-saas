-- 사인함(PRJ-0119) 3단계: 보내기, 링크 서명, 거절, 취소. 상태를 바꾸는 함수는 서버(Edge Function sainham)만 부른다.
alter table public.sign_docs drop constraint sign_docs_status_check;
alter table public.sign_docs add constraint sign_docs_status_check check (status in ('draft','going','done','declined','void')),
  add column from_name text not null default '', add column from_org text not null default '', add column sent_at timestamptz, add column due_at timestamptz, add column ended_at timestamptz, add column why text not null default '';
comment on table public.sign_docs is '사인함(PRJ-0119) 계약서. 작성 중일 때만 본인이 고치고, 보낸 뒤에는 서버만 상태를 바꾼다. 기한이 지난 것은 due_at으로 판단한다';

create table public.sign_signers (
  id uuid primary key default gen_random_uuid(), doc uuid not null references public.sign_docs(id) on delete cascade, no int not null, key text not null, me boolean not null,
  name text not null, org text not null default '', email text not null default '', step text not null default 'wait' check (step in ('wait','sent','viewed','signed','declined')), step_at timestamptz,
  mailed_at timestamptz, mail_ok boolean, token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  code_hash text, code_at timestamptz, code_day date, code_n int not null default 0, code_tries int not null default 0, lock_until timestamptz,
  session_hash text, session_until timestamptz, consent_at timestamptz, signature text check (signature is null or (char_length(signature) <= 200000 and signature like 'data:image/png;base64,%')),
  unique (doc, no)
);
comment on table public.sign_signers is '사인함 서명자. 링크 값(token), 확인 코드, 서명 그림은 화면에서 읽을 수 없고 서버만 쓴다';
create table public.sign_events (
  id bigint generated always as identity primary key, doc uuid not null references public.sign_docs(id) on delete cascade, at timestamptz not null default now(), what text not null, who text not null, more text not null default '', ip text not null default '', ua text not null default '', ip_head text not null default ''
);
comment on table public.sign_events is '사인함 감사 기록. 더하기만 하고 고치지 않는다';
create index sign_events_doc on public.sign_events (doc, id);
create function public.sign_no_edit() returns trigger language plpgsql set search_path = '' as $$ begin raise exception '감사 기록은 고칠 수 없습니다'; end $$;
create trigger sign_events_no_edit before update on public.sign_events for each row execute function public.sign_no_edit();
create table public.sign_mail_days (day date primary key, n int not null default 0);
comment on table public.sign_mail_days is '사인함 하루 메일 수. Gmail 한도를 넘지 않게 센다';

alter table public.sign_signers enable row level security; alter table public.sign_events enable row level security; alter table public.sign_mail_days enable row level security;
revoke all on public.sign_signers, public.sign_events, public.sign_mail_days from anon, authenticated;
grant select (id, doc, no, key, me, name, org, email, step, step_at, mailed_at, mail_ok) on public.sign_signers to authenticated;
grant select (id, doc, at, what, who, more, ip_head) on public.sign_events to authenticated;
create policy sign_signers_select on public.sign_signers for select to authenticated using (exists (select 1 from public.sign_docs d where d.id = doc and d.owner = (select auth.uid())));
create policy sign_events_select on public.sign_events for select to authenticated using (exists (select 1 from public.sign_docs d where d.id = doc and d.owner = (select auth.uid())));

-- 보낸 계약서의 원본은 올린 사람도 지우거나 바꿀 수 없다
create function public.sign_file_free(p text) returns boolean language sql stable security definer set search_path = '' as $$ select not exists (select 1 from public.sign_docs where file_path = p and status <> 'draft') $$;
revoke all on function public.sign_file_free(text) from public, anon; grant execute on function public.sign_file_free(text) to authenticated;
drop policy "sign-docs delete" on storage.objects;
create policy "sign-docs delete" on storage.objects for delete to authenticated using (bucket_id = 'sign-docs' and (storage.foldername(name))[1] = (select auth.uid())::text and public.sign_file_free(name));

create function public.sign_log(p_doc uuid, p_what text, p_who text, p_more text, p_ip text, p_ua text) returns void language sql set search_path = '' as $$
  insert into public.sign_events (doc, what, who, more, ip, ua, ip_head) values (p_doc, p_what, p_who, left(coalesce(p_more, ''), 500), left(coalesce(p_ip, ''), 60), left(coalesce(p_ua, ''), 300),
    case when p_ip ~ '^\d+\.\d+\.\d+\.\d+$' then regexp_replace(p_ip, '^(\d+\.\d+)\..*$', '\1.*.*') when p_ip like '%:%' then split_part(p_ip, ':', 1) || ':' || split_part(p_ip, ':', 2) || ':*' else '' end);
$$;
-- 하루 400통까지. 자리를 하나 쓰고 되는지 알려 준다
create function public.sign_mail_ok() returns boolean language plpgsql set search_path = '' as $$
declare k int; begin
  insert into public.sign_mail_days as t (day, n) values ((now() at time zone 'Asia/Seoul')::date, 1) on conflict (day) do update set n = t.n + 1 returning n into k; return k <= 400;
end $$;
create function public.sign_send(p_doc uuid, p_owner uuid, p_name text, p_org text, p_seen timestamptz, p_ip text, p_ua text) returns text language plpgsql set search_path = '' as $$
declare d public.sign_docs; begin
  perform pg_advisory_xact_lock(hashtext('sign_send' || p_owner::text));
  select * into d from public.sign_docs where id = p_doc and owner = p_owner for update;
  if not found or d.status <> 'draft' then return 'state'; end if;
  if d.updated_at <> p_seen then return 'changed'; end if;
  if (select count(*) from public.sign_docs where owner = p_owner and sent_at > now() - interval '1 day') >= 20 then return 'limit'; end if;
  insert into public.sign_signers (doc, no, key, me, name, org, email, step, step_at)
    select d.id, n, x->>'key', coalesce((x->>'me')::boolean, false), trim(x->>'name'), trim(coalesce(x->>'org', '')), trim(coalesce(x->>'email', '')), case when d.ord = 'all' or n = 1 then 'sent' else 'wait' end, now() from jsonb_array_elements(d.signers) with ordinality as t(x, n);
  update public.sign_docs set status = 'going', from_name = p_name, from_org = p_org, sent_at = now(), due_at = (((now() at time zone 'Asia/Seoul')::date + d.days + 1)::timestamp at time zone 'Asia/Seoul') - interval '1 second' where id = d.id;
  perform public.sign_log(d.id, '보냄', p_name, '', p_ip, p_ua); return 'ok';
end $$;
-- 확인 코드 새로 만들기: 1분에 한 번, 하루 10번
create function public.sign_code(p_signer uuid, p_hash text) returns jsonb language plpgsql set search_path = '' as $$
declare s public.sign_signers; t date := (now() at time zone 'Asia/Seoul')::date; begin
  select * into s from public.sign_signers where id = p_signer for update;
  if s.lock_until > now() then return jsonb_build_object('r', 'locked', 'min', ceil(extract(epoch from s.lock_until - now()) / 60)); end if;
  if s.code_at > now() - interval '60 seconds' then return jsonb_build_object('r', 'wait', 'sec', ceil(60 - extract(epoch from now() - s.code_at))); end if;
  if s.code_day = t and s.code_n >= 10 then return jsonb_build_object('r', 'day'); end if;
  update public.sign_signers set code_hash = p_hash, code_at = now(), code_tries = 0, code_day = t, code_n = case when code_day = t then code_n + 1 else 1 end where id = p_signer;
  return jsonb_build_object('r', 'ok');
end $$;
-- 코드(또는 보낸 사람 로그인)를 확인하고 계약서를 연다. 5번 틀리면 30분 잠근다
create function public.sign_enter(p_signer uuid, p_hash text, p_login boolean, p_session text, p_ip text, p_ua text) returns jsonb language plpgsql set search_path = '' as $$
declare s public.sign_signers; d public.sign_docs; begin
  select g.* into d from public.sign_docs g join public.sign_signers x on x.doc = g.id where x.id = p_signer for update of g;
  select * into s from public.sign_signers where id = p_signer for update;
  if d.status <> 'going' or d.due_at < now() or s.step not in ('sent', 'viewed') then return jsonb_build_object('r', 'state'); end if;
  if not p_login then
    if s.lock_until > now() then return jsonb_build_object('r', 'locked', 'min', ceil(extract(epoch from s.lock_until - now()) / 60)); end if;
    if s.code_hash is null or s.code_at < now() - interval '10 minutes' then return jsonb_build_object('r', 'old'); end if;
    if s.code_hash <> p_hash then
      if s.code_tries >= 4 then update public.sign_signers set code_tries = 0, code_hash = null, lock_until = now() + interval '30 minutes' where id = s.id; perform public.sign_log(s.doc, '코드 잠금', s.name, '5번 틀림', p_ip, p_ua); return jsonb_build_object('r', 'locked', 'min', 30); end if;
      update public.sign_signers set code_tries = code_tries + 1 where id = s.id; return jsonb_build_object('r', 'bad', 'left', 4 - s.code_tries);
    end if;
  end if;
  update public.sign_signers set code_hash = null, code_tries = 0, lock_until = null, session_hash = p_session, session_until = now() + interval '2 hours', consent_at = now(), step_at = case when step = 'sent' then now() else step_at end, step = 'viewed' where id = s.id;
  perform public.sign_log(s.doc, case when p_login then '열람' else '코드 확인' end, s.name, case when p_login then '로그인 확인, 전자서명 동의' else '메일 코드, 전자서명 동의' end, p_ip, p_ua);
  if not p_login then perform public.sign_log(s.doc, '열람', s.name, '', p_ip, p_ua); end if;
  return jsonb_build_object('r', 'ok');
end $$;
-- 서명 제출. 모두 끝나면 완료, 순서대로면 다음 사람 차례로 넘긴다
create function public.sign_finish(p_signer uuid, p_signature text, p_ip text, p_ua text) returns jsonb language plpgsql set search_path = '' as $$
declare s public.sign_signers; d public.sign_docs; nx uuid; begin
  select g.* into d from public.sign_docs g join public.sign_signers x on x.doc = g.id where x.id = p_signer for update of g;
  select * into s from public.sign_signers where id = p_signer;
  if d.status <> 'going' or d.due_at < now() or s.step <> 'viewed' or s.consent_at is null then return jsonb_build_object('r', 'state'); end if;
  update public.sign_signers set step = 'signed', step_at = now(), signature = p_signature, session_hash = null where id = s.id;
  perform public.sign_log(d.id, '서명', s.name, case when s.me then '로그인 확인' else '메일 코드 확인' end, p_ip, p_ua);
  if not exists (select 1 from public.sign_signers where doc = d.id and step <> 'signed') then
    update public.sign_docs set status = 'done', ended_at = now() where id = d.id; perform public.sign_log(d.id, '완료', '시스템', '', '', ''); return jsonb_build_object('r', 'ok', 'done', true);
  end if;
  if d.ord = 'seq' then select id into nx from public.sign_signers where doc = d.id and step = 'wait' order by no limit 1; update public.sign_signers set step = 'sent', step_at = now() where id = nx; end if;
  return jsonb_build_object('r', 'ok', 'done', false, 'next', nx);
end $$;
create function public.sign_decline(p_signer uuid, p_why text, p_ip text, p_ua text) returns jsonb language plpgsql set search_path = '' as $$
declare s public.sign_signers; d public.sign_docs; begin
  select g.* into d from public.sign_docs g join public.sign_signers x on x.doc = g.id where x.id = p_signer for update of g;
  select * into s from public.sign_signers where id = p_signer;
  if d.status <> 'going' or d.due_at < now() or s.step not in ('sent', 'viewed') then return jsonb_build_object('r', 'state'); end if;
  update public.sign_signers set step = 'declined', step_at = now(), session_hash = null where id = s.id;
  update public.sign_docs set status = 'declined', why = p_why, ended_at = now() where id = d.id;
  perform public.sign_log(d.id, '거절', s.name, p_why, p_ip, p_ua); return jsonb_build_object('r', 'ok');
end $$;
create function public.sign_void(p_doc uuid, p_owner uuid, p_ip text, p_ua text) returns text language plpgsql set search_path = '' as $$
declare d public.sign_docs; begin
  select * into d from public.sign_docs where id = p_doc and owner = p_owner for update;
  if not found or d.status <> 'going' then return 'state'; end if;
  update public.sign_docs set status = 'void', ended_at = now() where id = d.id; update public.sign_signers set session_hash = null, code_hash = null where doc = d.id;
  perform public.sign_log(d.id, '보내기 취소', d.from_name, '', p_ip, p_ua); return 'ok';
end $$;
do $$ declare f text; begin
  foreach f in array array['sign_log(uuid,text,text,text,text,text)','sign_mail_ok()','sign_send(uuid,uuid,text,text,timestamptz,text,text)','sign_code(uuid,text)','sign_enter(uuid,text,boolean,text,text,text)','sign_finish(uuid,text,text,text)','sign_decline(uuid,text,text,text)','sign_void(uuid,uuid,text,text)','sign_no_edit()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
  end loop; end $$;
