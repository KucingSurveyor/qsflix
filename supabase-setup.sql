-- QSflix: jadual progress pemain. Jalankan sekali dalam Supabase > SQL Editor.
create table if not exists public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  display_name text,
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

-- setiap pemain hanya boleh baca dan ubah progress sendiri
create policy "baca progress sendiri" on public.progress
  for select using (auth.uid() = user_id);
create policy "simpan progress sendiri" on public.progress
  for insert with check (auth.uid() = user_id);
create policy "kemas kini progress sendiri" on public.progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ULASAN GAME: jalankan bahagian ini sekali (selepas bahagian progress di atas)
create table if not exists public.reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lab text not null check (lab in ('wblff', 'site-clearance')),
  rating int not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 500),
  display_name text check (char_length(display_name) <= 40),
  created_at timestamptz not null default now(),
  unique (user_id, lab)
);

alter table public.reviews enable row level security;

-- semua orang boleh baca ulasan; hanya pemain yang log masuk boleh tulis ulasan sendiri
create policy "semua boleh baca ulasan" on public.reviews
  for select using (true);
create policy "tulis ulasan sendiri" on public.reviews
  for insert with check (auth.uid() = user_id);
create policy "ubah ulasan sendiri" on public.reviews
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "padam ulasan sendiri" on public.reviews
  for delete using (auth.uid() = user_id);
