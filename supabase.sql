-- Esegui questo script nell'SQL Editor del tuo progetto Supabase.
create table if not exists public.paroliamo_rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  host_key text not null,
  status text not null default 'lobby',
  round_no integer not null default 0,
  groups jsonb,
  letters jsonb,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.paroliamo_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.paroliamo_rooms(id) on delete cascade,
  player_key text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique(room_id, player_key)
);
create table if not exists public.paroliamo_words (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.paroliamo_rooms(id) on delete cascade,
  round_no integer not null,
  player_key text not null,
  word text not null,
  points integer not null,
  created_at timestamptz not null default now(),
  unique(room_id, round_no, player_key, word)
);
alter table public.paroliamo_rooms enable row level security;
alter table public.paroliamo_players enable row level security;
alter table public.paroliamo_words enable row level security;
-- Policy iniziali per una classe chiusa tramite codice. Prima di un uso pubblico,
-- aggiungere autenticazione e controlli server-side (vedi README).
create policy "rooms readable" on public.paroliamo_rooms for select to anon using (true);
create policy "rooms create" on public.paroliamo_rooms for insert to anon with check (true);
create policy "rooms update" on public.paroliamo_rooms for update to anon using (true) with check (true);
create policy "players readable" on public.paroliamo_players for select to anon using (true);
create policy "players join" on public.paroliamo_players for insert to anon with check (true);
create policy "players update" on public.paroliamo_players for update to anon using (true) with check (true);
create policy "words readable" on public.paroliamo_words for select to anon using (true);
create policy "words add" on public.paroliamo_words for insert to anon with check (true);
alter publication supabase_realtime add table public.paroliamo_rooms;
alter publication supabase_realtime add table public.paroliamo_players;
alter publication supabase_realtime add table public.paroliamo_words;