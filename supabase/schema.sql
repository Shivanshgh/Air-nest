-- Apply in Supabase SQL editor. Auth users own one household; members and actions
-- inherit household access through RLS. Community aggregates contain no member detail.
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default '', city text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  house_type text not null, cooking_fuel text not null, commute_mode text not null,
  language text not null default 'en' check (language in ('en','hi')),
  created_at timestamptz not null default now()
);
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households(id) on delete cascade,
  age_group text not null, vulnerability_flags text[] not null default '{}'
);
create table if not exists public.actions_log (
  id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households(id) on delete cascade,
  action_id text not null, completed_at timestamptz not null default now(), exposure_saved numeric, co2_saved_kg numeric
);
create unique index if not exists actions_log_once_per_day on public.actions_log (household_id, action_id, ((completed_at at time zone 'UTC')::date));
create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(), name text not null, challenge text not null,
  co2_saved_kg numeric not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  primary key (community_id, household_id)
);

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.actions_log enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
create policy "owners manage own household" on public.households for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners manage own members" on public.members for all using (exists (select 1 from public.households h where h.id = household_id and h.owner_id = auth.uid())) with check (exists (select 1 from public.households h where h.id = household_id and h.owner_id = auth.uid()));
create policy "owners manage own action history" on public.actions_log for all using (exists (select 1 from public.households h where h.id = household_id and h.owner_id = auth.uid())) with check (exists (select 1 from public.households h where h.id = household_id and h.owner_id = auth.uid()));
-- Community membership has no public row policy; aggregate reads should be exposed via a vetted RPC.
