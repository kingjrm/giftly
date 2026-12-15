create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  party_date timestamptz,
  status text not null default 'setup' check (status in ('setup', 'drawn')),
  organizer_token_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  access_token_hash text not null,
  assigned_to uuid references public.participants(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (event_id, name),
  unique (event_id, assigned_to) deferrable initially deferred
);

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  title text not null,
  description text not null default '',
  product_url text,
  price numeric(10, 2),
  image_path text,
  created_at timestamptz not null default now()
);

create index if not exists participants_event_id_idx on public.participants(event_id);
create unique index if not exists participants_event_name_ci_idx on public.participants(event_id, lower(name));
create index if not exists wishlist_items_participant_id_idx on public.wishlist_items(participant_id);

alter table public.events enable row level security;
alter table public.participants enable row level security;
alter table public.wishlist_items enable row level security;

-- All reads and writes go through the Next.js server using the service role key.
-- Do not add anon/authenticated policies for these tables.
grant usage on schema public to service_role;
grant all privileges on table public.events, public.participants, public.wishlist_items to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wishlist-images', 'wishlist-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.complete_secret_santa_draw(p_event_id uuid, p_assignments jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  expected_count integer;
  supplied_count integer;
begin
  perform 1 from public.events where id = p_event_id and status = 'setup' for update;
  if not found then
    raise exception 'Event is missing or has already been drawn';
  end if;

  select count(*) into expected_count from public.participants where event_id = p_event_id;
  select count(*) into supplied_count from jsonb_array_elements(p_assignments);
  if expected_count < 2 or supplied_count <> expected_count
     or (select count(distinct value->>'participant_id') from jsonb_array_elements(p_assignments)) <> expected_count
     or (select count(distinct value->>'recipient_id') from jsonb_array_elements(p_assignments)) <> expected_count
     or exists (
       select 1 from jsonb_array_elements(p_assignments) assignment
       where assignment.value->>'participant_id' = assignment.value->>'recipient_id'
          or not exists (
            select 1 from public.participants p
            where p.id::text = assignment.value->>'participant_id' and p.event_id = p_event_id
          )
          or not exists (
            select 1 from public.participants p
            where p.id::text = assignment.value->>'recipient_id' and p.event_id = p_event_id
          )
     ) then
    raise exception 'Invalid Secret Santa assignment';
  end if;

  update public.participants p
    set assigned_to = (assignment.value->>'recipient_id')::uuid
      from jsonb_array_elements(p_assignments) assignment
    where p.id::text = assignment.value->>'participant_id' and p.event_id = p_event_id;
  update public.events set status = 'drawn' where id = p_event_id;
end;
$$;

create or replace function public.reset_secret_santa_draw(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.events set status = 'setup' where id = p_event_id;
  if not found then
    raise exception 'Event not found';
  end if;
  update public.participants set assigned_to = null where event_id = p_event_id;
end;
$$;

revoke all on function public.complete_secret_santa_draw(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.reset_secret_santa_draw(uuid) from public, anon, authenticated;
grant execute on function public.complete_secret_santa_draw(uuid, jsonb) to service_role;
grant execute on function public.reset_secret_santa_draw(uuid) to service_role;
