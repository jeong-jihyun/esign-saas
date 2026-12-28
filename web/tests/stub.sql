do $$ begin create role anon; create role authenticated; create role service_role bypassrls; exception when duplicate_object then null; end $$; create schema auth; create schema extensions; create extension pgcrypto schema extensions; create schema storage;
grant usage on schema auth, storage, public to anon, authenticated, service_role;
create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select (current_setting('request.jwt.claims',true)::json->>'sub')::uuid $$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(id uuid default gen_random_uuid(), bucket_id text,name text); alter table storage.objects enable row level security; grant all on storage.objects to authenticated, service_role;
create function storage.foldername(n text) returns text[] language sql immutable as $$ select string_to_array(regexp_replace(n,'/[^/]*$',''),'/') $$;
alter default privileges in schema public grant all on tables to service_role;
grant usage on schema extensions to service_role, authenticated;
