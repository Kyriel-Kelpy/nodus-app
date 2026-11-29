-- NODUS Cloud: migration idempotente pour le coffre ZIP privé.
-- Compatible avec la table existante (file_size, app_version, format_version).

-- La table existante est conservée : aucune suppression ni recréation, aucune donnée supprimée.
create table if not exists public.cloud_backups (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  file_size bigint not null,
  app_version text null,
  format_version integer not null default 1,
  counts jsonb not null,
  created_at timestamptz not null default now()
);

-- Le client Cloud actuel utilise size_bytes. Conserver file_size pour compatibilité,
-- et synchroniser les deux colonnes via le trigger ci-dessous.
alter table public.cloud_backups add column if not exists size_bytes bigint;
alter table public.cloud_backups alter column format_version set default 1;
update public.cloud_backups set size_bytes = file_size where size_bytes is null;
alter table public.cloud_backups alter column size_bytes set not null;

-- Contraintes ajoutées de manière idempotente, sans toucher aux contraintes existantes.
do $$ begin
  if not exists (select 1 from pg_catalog.pg_constraint where conrelid = 'public.cloud_backups'::regclass and conname = 'nodus_cloud_backup_size_bytes_check') then
    alter table public.cloud_backups add constraint nodus_cloud_backup_size_bytes_check check (size_bytes > 0 and size_bytes <= 104857600);
  end if;
  if not exists (select 1 from pg_catalog.pg_constraint where conrelid = 'public.cloud_backups'::regclass and conname = 'nodus_cloud_backup_file_size_check') then
    alter table public.cloud_backups add constraint nodus_cloud_backup_file_size_check check (file_size > 0 and file_size <= 104857600);
  end if;
  if not exists (select 1 from pg_catalog.pg_constraint where conrelid = 'public.cloud_backups'::regclass and conname = 'nodus_cloud_backup_counts_check') then
    alter table public.cloud_backups add constraint nodus_cloud_backup_counts_check check (
      pg_catalog.jsonb_typeof(counts) = 'object' and
      counts ?& array['workspaces','cards','relations','images'] and
      (counts->>'workspaces') ~ '^[0-9]+$' and
      (counts->>'cards') ~ '^[0-9]+$' and
      (counts->>'relations') ~ '^[0-9]+$' and
      (counts->>'images') ~ '^[0-9]+$'
    );
  end if;
  if not exists (select 1 from pg_catalog.pg_constraint where conrelid = 'public.cloud_backups'::regclass and conname = 'nodus_cloud_backup_path_check') then
    alter table public.cloud_backups add constraint nodus_cloud_backup_path_check check (storage_path = user_id::text || '/' || id::text || '.zip');
  end if;
  if not exists (select 1 from pg_catalog.pg_constraint where conrelid = 'public.cloud_backups'::regclass and conname = 'nodus_cloud_backup_filename_check') then
    alter table public.cloud_backups add constraint nodus_cloud_backup_filename_check check (file_name ~ '^nodus-backup-[0-9]{4}-[0-9]{2}-[0-9]{2}\.zip$');
  end if;
end $$;

-- Synchronise les noms de taille attendus par les versions historiques et actuelles.
create or replace function public.nodus_sync_cloud_backup_size()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog
as $$
begin
  if tg_op = 'INSERT' then
    if new.size_bytes is null then new.size_bytes := new.file_size; end if;
    new.file_size := new.size_bytes;
  elsif new.size_bytes is distinct from old.size_bytes then
    new.file_size := new.size_bytes;
  elsif new.file_size is distinct from old.file_size then
    new.size_bytes := new.file_size;
  else
    new.file_size := new.size_bytes;
  end if;
  return new;
end;
$$;
revoke all on function public.nodus_sync_cloud_backup_size() from public, anon, authenticated;
drop trigger if exists nodus_cloud_backup_size_sync on public.cloud_backups;
create trigger nodus_cloud_backup_size_sync before insert or update of size_bytes, file_size on public.cloud_backups
for each row execute function public.nodus_sync_cloud_backup_size();

alter table public.cloud_backups enable row level security;

-- Privilèges explicites : RLS reste la barrière ligne par ligne.
revoke all on table public.cloud_backups from anon, public;
grant select, insert, delete on table public.cloud_backups to authenticated;

create unique index if not exists nodus_cloud_backups_storage_path_uidx
  on public.cloud_backups (storage_path);

-- Supprimer les six politiques préexistantes et les noms créés par les migrations précédentes.
drop policy if exists "Users can create their own backups" on public.cloud_backups;
drop policy if exists "Users can view their own backups" on public.cloud_backups;
drop policy if exists "Users can delete their own backups" on public.cloud_backups;
drop policy if exists "users read own cloud backups" on public.cloud_backups;
drop policy if exists "users insert own cloud backups" on public.cloud_backups;
drop policy if exists "users delete own cloud backups" on public.cloud_backups;
create policy "NODUS cloud backups select own" on public.cloud_backups for select to authenticated
using (user_id = (select auth.uid()));
create policy "NODUS cloud backups insert own" on public.cloud_backups for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "NODUS cloud backups delete own" on public.cloud_backups for delete to authenticated
using (user_id = (select auth.uid()));

-- Quota sérialisé par utilisateur. SECURITY DEFINER permet au trigger de compter
-- les lignes même sous RLS; le propriétaire doit être auth.uid(). search_path verrouillé.
create or replace function public.enforce_nodus_cloud_backup_quota()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if new.user_id is distinct from auth.uid() then
    raise exception 'NODUS_CLOUD_OWNER' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 0));
  if (select pg_catalog.count(*) from public.cloud_backups where user_id = new.user_id) >= 5 then
    raise exception 'NODUS_CLOUD_QUOTA: maximum of five archives' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_nodus_cloud_backup_quota() from public, anon, authenticated;
drop trigger if exists cloud_backup_quota_before_insert on public.cloud_backups;
create trigger cloud_backup_quota_before_insert before insert on public.cloud_backups
for each row execute function public.enforce_nodus_cloud_backup_quota();

-- Bucket privé : 100 Mio maximum et ZIP uniquement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nodus-backups', 'nodus-backups', false, 104857600, array['application/zip'])
on conflict (id) do update set public = false, file_size_limit = 104857600, allowed_mime_types = array['application/zip'];

-- Remplacer explicitement les anciennes politiques Storage (permissives = OR cumulatif).
drop policy if exists "Users can upload their own backups" on storage.objects;
drop policy if exists "Users can download their own backups" on storage.objects;
drop policy if exists "Users can delete their own backups" on storage.objects;
drop policy if exists "users read own nodus archives" on storage.objects;
drop policy if exists "users upload own nodus archives" on storage.objects;
drop policy if exists "users delete own nodus archives" on storage.objects;
create policy "NODUS backups storage select own" on storage.objects for select to authenticated
using (bucket_id = 'nodus-backups' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "NODUS backups storage insert own" on storage.objects for insert to authenticated
with check (
  bucket_id = 'nodus-backups' and
  (storage.foldername(name))[1] = (select auth.uid())::text and
  name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]+\.zip$')
);
create policy "NODUS backups storage delete own" on storage.objects for delete to authenticated
using (bucket_id = 'nodus-backups' and (storage.foldername(name))[1] = (select auth.uid())::text);
