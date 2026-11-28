-- Community RPCs keep household identities private. Apply after schema.sql.
-- All write operations derive household ownership from the authenticated Supabase user.
create table if not exists public.community_contributions (
  community_id uuid not null references public.communities(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  action_id text not null,
  action_date date not null,
  co2_saved_kg numeric not null check (co2_saved_kg > 0),
  created_at timestamptz not null default now(),
  primary key (community_id, household_id, action_id, action_date)
);

alter table public.community_contributions enable row level security;

-- Seed one default neighborhood challenge if no communities exist yet.
insert into public.communities (name, challenge)
select 'Neighbourhood Clean Air Circle', 'Metro & cleaner-commute week'
where not exists (select 1 from public.communities);

create or replace function public.community_stats(p_community_id uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'challenge', c.challenge,
    'participant_count', (select count(*) from public.community_members cm where cm.community_id = c.id),
    'action_count', (select count(*) from public.community_contributions cc where cc.community_id = c.id),
    'co2_saved_kg', coalesce((select sum(cc.co2_saved_kg) from public.community_contributions cc where cc.community_id = c.id), 0),
    'joined', case
      when auth.uid() is null then false
      else exists (
        select 1
        from public.community_members cm
        join public.households h on h.id = cm.household_id
        where cm.community_id = c.id and h.owner_id = auth.uid()
      )
    end,
    'today_contributed_actions', case
      when auth.uid() is null then '[]'::jsonb
      else coalesce(
        (
          select jsonb_agg(cc.action_id)
          from public.community_contributions cc
          join public.households h on h.id = cc.household_id
          where cc.community_id = c.id
            and h.owner_id = auth.uid()
            and cc.action_date = (now() at time zone 'UTC')::date
        ),
        '[]'::jsonb
      )
    end
  )
  from public.communities c
  where p_community_id is null or c.id = p_community_id
  order by c.created_at asc
  limit 1;
$$;

create or replace function public.community_join(p_community_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_household_id uuid;
  v_stats jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  select id into v_household_id from public.households where owner_id = auth.uid();
  if v_household_id is null then raise exception 'Save a household profile before joining.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.communities where id = p_community_id) then raise exception 'Community not found.' using errcode = 'P0001'; end if;
  insert into public.community_members (community_id, household_id)
  values (p_community_id, v_household_id) on conflict do nothing;
  v_stats := public.community_stats(p_community_id);
  return jsonb_build_object('joined', true, 'stats', v_stats);
end;
$$;

create or replace function public.community_record_action(p_community_id uuid, p_action_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_household_id uuid;
  v_action_co2 numeric;
  v_today date := (now() at time zone 'UTC')::date;
  v_row_count integer := 0;
  v_stats jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  select id into v_household_id from public.households where owner_id = auth.uid();
  if v_household_id is null then raise exception 'Household profile was not found.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.community_members where community_id = p_community_id and household_id = v_household_id) then
    raise exception 'Join this community before contributing.' using errcode = '42501';
  end if;
  select al.co2_saved_kg into v_action_co2
  from public.actions_log al
  where al.household_id = v_household_id and al.action_id = p_action_id
    and (al.completed_at at time zone 'UTC')::date = v_today
    and al.co2_saved_kg > 0
  order by al.completed_at desc limit 1;
  if v_action_co2 is null then raise exception 'No verified completed action with a CO2 estimate was found for today.' using errcode = 'P0001'; end if;
  insert into public.community_contributions (community_id, household_id, action_id, action_date, co2_saved_kg)
  values (p_community_id, v_household_id, p_action_id, v_today, v_action_co2)
  on conflict (community_id, household_id, action_id, action_date) do nothing;
  get diagnostics v_row_count = row_count;
  v_stats := public.community_stats(p_community_id);
  return jsonb_build_object('recorded', v_row_count > 0, 'duplicate', v_row_count = 0, 'stats', v_stats);
end;
$$;

revoke all on public.community_contributions from anon, authenticated;
revoke all on function public.community_stats(uuid) from public;
revoke all on function public.community_join(uuid) from public;
revoke all on function public.community_record_action(uuid, text) from public;
grant execute on function public.community_stats(uuid) to anon, authenticated;
grant execute on function public.community_join(uuid) to authenticated;
grant execute on function public.community_record_action(uuid, text) to authenticated;
