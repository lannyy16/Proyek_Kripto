create table public.public_keys (
  id uuid primary key default gen_random_uuid(),
  owner_name text not null,
  identity_info text not null,
  public_key_jwk jsonb not null check (not (public_key_jwk ? 'd')),
  fingerprint text not null unique,
  created_at timestamptz not null default now()
);
alter table public.public_keys enable row level security;
create policy "public read" on public.public_keys for select to anon, authenticated using (true);
create policy "public insert" on public.public_keys for insert to anon, authenticated with check (true);
grant select, insert on public.public_keys to anon, authenticated;
