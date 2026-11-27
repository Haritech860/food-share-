-- FOODSHARE SUPABASE SETUP
-- Run in Supabase Dashboard > SQL Editor > New query.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  role text not null default 'donor' check (role in ('donor','receiver','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.profiles(id) on delete cascade,
  donor_name text not null,
  food_type text not null,
  quantity integer not null check(quantity > 0),
  location text not null,
  available_until text,
  contact text not null,
  notes text,
  status text not null default 'available' check(status in ('available','claimed','completed')),
  claimed_by uuid references public.profiles(id),
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists donations_status_created_idx on public.donations(status,created_at desc);
create index if not exists donations_donor_idx on public.donations(donor_id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=''
as $$
declare requested_role text;
begin
  requested_role:=coalesce(new.raw_user_meta_data->>'role','donor');
  if requested_role not in ('donor','receiver') then requested_role:='donor'; end if;
  insert into public.profiles(id,full_name,email,role)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new.email,requested_role)
  on conflict(id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_foodshare_admin()
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin');
$$;

alter table public.profiles enable row level security;
alter table public.donations enable row level security;
drop policy if exists "profile_read_self_admin" on public.profiles;
create policy "profile_read_self_admin" on public.profiles for select to authenticated
using(id=(select auth.uid()) or public.is_foodshare_admin());
-- Repair profiles for Auth users created before the signup trigger was installed.
insert into public.profiles(id,full_name,email,role)
select u.id,coalesce(u.raw_user_meta_data->>'full_name',''),u.email,'donor'
from auth.users u left join public.profiles p on p.id=u.id where p.id is null
on conflict(id) do nothing;

drop policy if exists "profile_update_admin_only" on public.profiles;
create policy "profile_update_admin_only" on public.profiles for update to authenticated
using(public.is_foodshare_admin()) with check(public.is_foodshare_admin());

drop policy if exists "donations_read_available_owner_admin" on public.donations;
create policy "donations_read_available_owner_admin" on public.donations for select
using(status='available' or donor_id=(select auth.uid()) or claimed_by=(select auth.uid()) or public.is_foodshare_admin());

drop policy if exists "donors_insert_own_donations" on public.donations;
create policy "donors_insert_own_donations" on public.donations for insert to authenticated
with check(donor_id=(select auth.uid()) and exists(
  select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('donor','admin')
));

drop policy if exists "receivers_claim_or_admin_update" on public.donations;
create policy "receivers_claim_or_admin_update" on public.donations for update to authenticated
using(
  public.is_foodshare_admin() or (
    exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='receiver')
    and (status='available' and donor_id<>(select auth.uid()) or status='claimed' and claimed_by=(select auth.uid()))
  )
)
with check(
  public.is_foodshare_admin() or (
    exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='receiver')
    and ((status='claimed' and claimed_by=(select auth.uid())) or (status='completed' and claimed_by=(select auth.uid())))
  )
);

grant usage on schema public to anon,authenticated;
grant select on public.donations to anon,authenticated;
grant insert,update on public.donations to authenticated;
grant select,update on public.profiles to authenticated;

-- After registering your own account, promote it to admin:
-- update public.profiles set role='admin' where email='YOUR_EMAIL@example.com';
