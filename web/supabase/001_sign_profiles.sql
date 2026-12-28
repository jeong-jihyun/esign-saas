-- 사인함(PRJ-0119): 보내는 사람의 이름, 회사, 저장한 서명. 공용 DB(noshow-zero)를 함께 쓰므로 이름은 모두 sign_로 시작한다.
create table public.sign_profiles (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 30),
  company text not null default '' check (char_length(company) <= 60),
  signature text check (signature is null or (char_length(signature) <= 200000 and signature ~ '^data:image/png;base64,[A-Za-z0-9+/]+=*$')),
  updated_at timestamptz not null default now()
);
comment on table public.sign_profiles is '사인함(PRJ-0119) 보내는 사람의 이름, 회사, 저장한 서명. 본인만 읽고 쓴다';
alter table public.sign_profiles enable row level security;
revoke all on public.sign_profiles from anon, authenticated;
grant select, insert, update, delete on public.sign_profiles to authenticated;
create policy sign_profiles_select on public.sign_profiles for select to authenticated using (owner = (select auth.uid()));
create policy sign_profiles_insert on public.sign_profiles for insert to authenticated with check (owner = (select auth.uid()));
create policy sign_profiles_update on public.sign_profiles for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy sign_profiles_delete on public.sign_profiles for delete to authenticated using (owner = (select auth.uid()));
