-- ============================================================================
-- GCC Members Portal — Supabase Storage Buckets & RLS Policies
-- Run this script in the Supabase Dashboard -> SQL Editor
-- Fixes: "new row violates row level security policy" on file uploads
-- ============================================================================

-- 1. Ensure required storage buckets exist
insert into storage.buckets (id, name, public)
values ('receipts-and-attachments', 'receipts-and-attachments', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('club-media', 'club-media', true)
on conflict (id) do update set public = true;

-- 2. Policies for 'receipts-and-attachments' (Expense bills & Donation proofs)
drop policy if exists "GCC approved members view receipts" on storage.objects;
create policy "GCC approved members view receipts"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'receipts-and-attachments'
    and public.get_my_role() in ('member', 'admin', 'super_admin')
  );

drop policy if exists "GCC admins upload receipts" on storage.objects;
create policy "GCC admins upload receipts"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipts-and-attachments'
    and public.get_my_role() in ('admin', 'super_admin')
  );

drop policy if exists "GCC admins update receipts" on storage.objects;
create policy "GCC admins update receipts"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'receipts-and-attachments'
    and public.get_my_role() in ('admin', 'super_admin')
  )
  with check (
    bucket_id = 'receipts-and-attachments'
    and public.get_my_role() in ('admin', 'super_admin')
  );

drop policy if exists "GCC admins delete receipts" on storage.objects;
create policy "GCC admins delete receipts"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'receipts-and-attachments'
    and public.get_my_role() in ('admin', 'super_admin')
  );

-- 3. Policies for 'club-media' (Public post images & Annual Report PDFs)
drop policy if exists "GCC public view club media" on storage.objects;
create policy "GCC public view club media"
  on storage.objects for select
  to public
  using (bucket_id = 'club-media');

drop policy if exists "GCC admins upload club media" on storage.objects;
create policy "GCC admins upload club media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'club-media'
    and public.get_my_role() in ('admin', 'super_admin')
  );

drop policy if exists "GCC admins update club media" on storage.objects;
create policy "GCC admins update club media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'club-media'
    and public.get_my_role() in ('admin', 'super_admin')
  )
  with check (
    bucket_id = 'club-media'
    and public.get_my_role() in ('admin', 'super_admin')
  );

drop policy if exists "GCC admins delete club media" on storage.objects;
create policy "GCC admins delete club media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'club-media'
    and public.get_my_role() in ('admin', 'super_admin')
  );
