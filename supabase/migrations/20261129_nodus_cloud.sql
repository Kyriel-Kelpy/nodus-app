-- NODUS Cloud: private ZIP backup vault. Apply in Supabase SQL editor.
create table if not exists public.cloud_backups (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  size_bytes bigint not null,
  counts jsonb not null,
  created_at timestamptz not null default now(),
  constraint cloud_backup_size check (size_bytes > 0 and size_bytes <= 104857600),
  constraint cloud_backup_counts check (
    jsonb_typeof(counts) = 'object' and
    counts ?& array['workspaces','cards','relations','images'] and
    (counts->>'workspaces') ~ '^[0-9]+$' and
    (counts->>'cards') ~ '^[0-9]+$' and
    (counts->>'relations') ~ '^[0-9]+$' and
    (counts->>'images') ~ '^[0-9]+$'
  ),
  constraint cloud_backup_path check (storage_path = user_id::text || '/' || id::text || '.zip'),
  constraint cloud_backup_filename check (file_name ~ '^nodus-backup-[0-9]{4}-[0-9]{2}-[0-9]{2}\.zip$')
);

alter table public.cloud_backups enable row level security;
drop policy if exists "users read own cloud backups" on public.cloud_backups;
drop policy if exists "users insert own cloud backups" on public.cloud_backups;
drop policy if exists "users delete own cloud backups" on public.cloud_backups;
create policy "users read own cloud backups" on public.cloud_backups for select to authenticated using (auth.uid() = user_id);
create policy "users insert own cloud backups" on public.cloud_backups for insert to authenticated with check (auth.uid() = user_id);
create policy "users delete own cloud backups" on public.cloud_backups for delete to authenticated using (auth.uid() = user_id);

-- Serialize inserts per account so concurrent clients cannot exceed five archives.
create or replace function public.enforce_cloud_backup_quota()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if (select count(*) from public.cloud_backups where user_id = new.user_id) >= 5 then
    raise exception 'NODUS_CLOUD_QUOTA: maximum of five archives';
  end if;
  if new.user_id <> auth.uid() then raise exception 'NODUS_CLOUD_OWNER'; end if;
  return new;
end;
$$;
drop trigger if exists cloud_backup_quota_before_insert on public.cloud_backups;
create trigger cloud_backup_quota_before_insert before insert on public.cloud_backups
for each row execute function public.enforce_cloud_backup_quota();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nodus-backups', 'nodus-backups', false, 104857600, array['application/zip'])
on conflict (id) do update set public = false, file_size_limit = 104857600, allowed_mime_types = array['application/zip'];

drop policy if exists "users read own nodus archives" on storage.objects;
drop policy if exists "users upload own nodus archives" on storage.objects;
drop policy if exists "users delete own nodus archives" on storage.objects;
create policy "users read own nodus archives" on storage.objects for select to authenticated
using (bucket_id = 'nodus-backups' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users upload own nodus archives" on storage.objects for insert to authenticated
with check (bucket_id = 'nodus-backups' and (storage.foldername(name))[1] = auth.uid()::text and name ~ ('^' || auth.uid()::text || '/[0-9a-f-]+\.zip$'));
create policy "users delete own nodus archives" on storage.objects for delete to authenticated
using (bucket_id = 'nodus-backups' and (storage.foldername(name))[1] = auth.uid()::text);
