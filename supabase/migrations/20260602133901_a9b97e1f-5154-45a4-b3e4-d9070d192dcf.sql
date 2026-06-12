-- ============ user_roles ============
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  role text not null default 'guest' check (role in ('admin','guest')),
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

alter table public.user_roles enable row level security;

-- Security definer helper to avoid recursive RLS
create or replace function public.has_role(_user_id uuid, _role text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  );
$$;

create policy "read own role or admin reads all"
  on public.user_roles for select to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

create policy "admin manages roles"
  on public.user_roles for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- ============ matches ============
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  opponent text not null,
  match_date timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled','live','finished')),
  score_brazil int not null default 0,
  score_opponent int not null default 0,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.matches to authenticated;
grant all on public.matches to service_role;

alter table public.matches enable row level security;

create policy "authenticated read matches"
  on public.matches for select to authenticated using (true);

create policy "admin writes matches"
  on public.matches for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- ============ predictions ============
create table public.predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  match_id uuid not null references public.matches(id) on delete cascade,
  score_brazil int not null check (score_brazil >= 0),
  score_opponent int not null check (score_opponent >= 0),
  first_scorer text,
  total_cards int check (total_cards is null or total_cards >= 0),
  extra_time boolean not null default false,
  points int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, match_id)
);

grant select, insert, update, delete on public.predictions to authenticated;
grant all on public.predictions to service_role;

alter table public.predictions enable row level security;

create policy "read predictions (own or admin)"
  on public.predictions for select to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

-- Allow insert/update only while the related match is still 'scheduled'
create policy "insert own prediction when match scheduled"
  on public.predictions for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.matches m where m.id = match_id and m.status = 'scheduled')
  );

create policy "update own prediction when match scheduled"
  on public.predictions for update to authenticated
  using (
    auth.uid() = user_id
    and exists (select 1 from public.matches m where m.id = match_id and m.status = 'scheduled')
  )
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.matches m where m.id = match_id and m.status = 'scheduled')
  );

create policy "delete own prediction when match scheduled"
  on public.predictions for delete to authenticated
  using (
    auth.uid() = user_id
    and exists (select 1 from public.matches m where m.id = match_id and m.status = 'scheduled')
  );

-- ============ game_events ============
create table public.game_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  event_type text not null check (event_type in ('goal_brazil','goal_opponent','yellow_card','red_card','half_time','extra_time','full_time')),
  player_name text,
  minute int,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.game_events to authenticated;
grant all on public.game_events to service_role;

alter table public.game_events enable row level security;

create policy "authenticated read events"
  on public.game_events for select to authenticated using (true);

create policy "admin writes events"
  on public.game_events for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- ============ Triggers ============

-- updated_at on predictions
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

create trigger predictions_set_updated_at
  before update on public.predictions
  for each row execute function public.set_updated_at();

-- Auto-create 'guest' role on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_roles (user_id, role)
  values (new.id, 'guest')
  on conflict (user_id) do nothing;
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Realtime
alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.predictions;
alter publication supabase_realtime add table public.game_events;