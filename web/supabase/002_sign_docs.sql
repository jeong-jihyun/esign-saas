-- 사인함(PRJ-0119) 2단계. 운영 DB에 반영됨(sign_002_docs, 2026-12-29).
create table public.sign_docs (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft')),
  title text not null check (char_length(title) between 1 and 100),
  file_name text not null check (char_length(file_name) between 1 and 200),
  file_path text not null unique check (char_length(file_path) <= 120),
  file_size int not null check (file_size between 1 and 20971520),
  file_hash text not null check (file_hash ~ '^[0-9a-f]{64}$'),
  pages int not null check (pages between 1 and 100),
  ord text not null default 'seq' check (ord in ('seq','all')),
  cc text not null default '' check (char_length(cc) <= 200),
  days int not null default 7 check (days between 1 and 90),
  message text not null default '' check (char_length(message) <= 500),
  remind boolean not null default true,
  signers jsonb not null default '[]' check (jsonb_typeof(signers) = 'array' and pg_column_size(signers) <= 8000),
  fields jsonb not null default '[]' check (jsonb_typeof(fields) = 'array' and pg_column_size(fields) <= 60000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (split_part(file_path, '/', 1) = owner::text)
);
comment on table public.sign_docs is '사인함(PRJ-0119) 계약서. 지금은 작성 중(draft)만 있다. 본인만 읽고 쓴다';
create index sign_docs_owner on public.sign_docs (owner, updated_at desc);
alter table public.sign_docs enable row level security;
revoke all on public.sign_docs from anon, authenticated;
grant select, delete on public.sign_docs to authenticated;
-- 상태(status)는 화면에서 바꿀 수 없다. 보내기는 3단계에서 서버가 한다.
grant insert (id, title, file_name, file_path, file_size, file_hash, pages, ord, cc, days, message, remind, signers, fields, updated_at) on public.sign_docs to authenticated;
grant update (title, file_name, file_path, file_size, file_hash, pages, ord, cc, days, message, remind, signers, fields, updated_at) on public.sign_docs to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('sign-docs', 'sign-docs', false, 20971520, array['application/pdf']);

-- 무료 저장 공간을 여러 앱이 함께 쓰므로 한 사람이 60개까지만 올린다
create function public.sign_room() returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects where bucket_id = 'sign-docs' and (storage.foldername(name))[1] = (select auth.uid())::text) < 60
     and (select count(*) from public.sign_docs where owner = (select auth.uid())) < 60
$$;
revoke all on function public.sign_room() from public, anon;
grant execute on function public.sign_room() to authenticated;

create policy sign_docs_select on public.sign_docs for select to authenticated using (owner = (select auth.uid()));
create policy sign_docs_insert on public.sign_docs for insert to authenticated with check (owner = (select auth.uid()) and (select public.sign_room()));
create policy sign_docs_update on public.sign_docs for update to authenticated using (owner = (select auth.uid()) and status = 'draft') with check (owner = (select auth.uid()) and status = 'draft');
create policy sign_docs_delete on public.sign_docs for delete to authenticated using (owner = (select auth.uid()) and status = 'draft');

create policy "sign-docs read" on storage.objects for select to authenticated using (bucket_id = 'sign-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "sign-docs add" on storage.objects for insert to authenticated with check (bucket_id = 'sign-docs' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.sign_room()));
create policy "sign-docs delete" on storage.objects for delete to authenticated using (bucket_id = 'sign-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
