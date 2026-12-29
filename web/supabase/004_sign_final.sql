-- 사인함(PRJ-0119) 4단계: 완료본 PDF, 지문, 내려받기 링크
alter table public.sign_docs add column final_path text unique, add column final_size int, add column body_hash text, add column final_hash text, add column sealed_at timestamptz, add column seal_key text, add column seal_at timestamptz;
create table public.sign_copies (
  id uuid primary key default gen_random_uuid(), doc uuid not null references public.sign_docs(id) on delete cascade, name text not null, email text not null, token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  until timestamptz not null default now() + interval '30 days', mail_ok boolean, mailed_at timestamptz, got_at timestamptz
);
create unique index sign_copies_one on public.sign_copies (doc, lower(email));
comment on table public.sign_copies is '사인함 완료본 내려받기 링크(30일). 링크 값은 서버만 읽는다';
alter table public.sign_copies enable row level security;
revoke all on public.sign_copies from anon, authenticated;
grant select (id, doc, name, email, until, mail_ok, mailed_at, got_at) on public.sign_copies to authenticated;
create policy sign_copies_select on public.sign_copies for select to authenticated using (exists (select 1 from public.sign_docs d where d.id = doc and d.owner = (select auth.uid())));

-- 완료본도 지울 수 없게 하고, 60개 한도에는 세지 않는다
create or replace function public.sign_file_free(p text) returns boolean language sql stable security definer set search_path = '' as $$ select not exists (select 1 from public.sign_docs where (file_path = p and status <> 'draft') or final_path = p) $$;
create or replace function public.sign_room() returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects where bucket_id = 'sign-docs' and (storage.foldername(name))[1] = (select auth.uid())::text and name not like '%/final-%') < 60
     and (select count(*) from public.sign_docs where owner = (select auth.uid())) < 60
$$;
-- 완료본 만들기는 한 번에 하나만. 1분이 지나도록 끝나지 않으면 다시 할 수 있다
create function public.sign_seal_start(p_doc uuid, p_key text) returns text language plpgsql set search_path = '' as $$
declare d public.sign_docs; begin
  select * into d from public.sign_docs where id = p_doc for update;
  if not found or d.status <> 'done' then return 'state'; end if; if d.sealed_at is not null then return 'sealed'; end if; if d.seal_at > now() - interval '60 seconds' then return 'busy'; end if;
  update public.sign_docs set seal_key = p_key, seal_at = now() where id = p_doc; return 'ok';
end $$;
create function public.sign_seal_end(p_doc uuid, p_key text, p_path text, p_size int, p_body text, p_final text, p_owner_mail text) returns text language plpgsql set search_path = '' as $$
declare d public.sign_docs; begin
  select * into d from public.sign_docs where id = p_doc for update;
  if not found or d.sealed_at is not null or d.seal_key is distinct from p_key then return 'state'; end if;
  update public.sign_docs set final_path = p_path, final_size = p_size, body_hash = p_body, final_hash = p_final, sealed_at = now(), seal_key = null where id = p_doc;
  insert into public.sign_copies (doc, name, email) select p_doc, name, email from public.sign_signers where doc = p_doc and email <> '' order by no on conflict do nothing;
  if d.cc <> '' then insert into public.sign_copies (doc, name, email) values (p_doc, '참조', trim(d.cc)) on conflict do nothing; end if;
  if p_owner_mail <> '' then insert into public.sign_copies (doc, name, email) values (p_doc, d.from_name, p_owner_mail) on conflict do nothing; end if;
  perform public.sign_log(p_doc, '완료본 만듦', '시스템', '', '', ''); return 'ok';
end $$;
do $$ declare f text; begin foreach f in array array['sign_seal_start(uuid,text)','sign_seal_end(uuid,text,text,int,text,text,text)'] loop
  execute format('revoke all on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f); end loop; end $$;
-- 한 번용 열쇠는 보낸 사람도 읽을 수 없다. 읽을 수 있으면 완료본을 다른 파일로 바꿔칠 수 있다
do $$ declare c text; begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into c from information_schema.columns where table_schema = 'public' and table_name = 'sign_docs' and column_name <> 'seal_key';
  revoke select on public.sign_docs from authenticated; execute format('grant select (%s) on public.sign_docs to authenticated', c);
end $$;
