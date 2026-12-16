-- Sổ chi: chạy toàn bộ file này một lần trong Supabase > SQL Editor > New query > Run

create table if not exists public.tx (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  amt bigint not null check (amt > 0),
  dir text not null check (dir in ('in','out')),
  cat text not null,
  note text,
  src text,
  ts bigint not null,
  bal bigint,
  bank_note text,
  created_at timestamptz not null default now()
);
create index if not exists tx_user_ts on public.tx (user_id, ts desc);

create table if not exists public.rules (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null,
  cat text not null,
  primary key (user_id, key)
);

create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  budgets jsonb not null default '{}'::jsonb,
  ingest_token text unique,
  cats jsonb,
  last_ingest jsonb
);
alter table public.settings add column if not exists last_ingest jsonb;

-- Mỗi người chỉ thấy và sửa được dữ liệu của chính mình
alter table public.tx enable row level security;
alter table public.rules enable row level security;
alter table public.settings enable row level security;

drop policy if exists "own tx" on public.tx;
create policy "own tx" on public.tx for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own rules" on public.rules;
create policy "own rules" on public.rules for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own settings" on public.settings;
create policy "own settings" on public.settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Quyền truy cập API cho người dùng đã đăng nhập và máy chủ
grant select, insert, update, delete on public.tx, public.rules, public.settings to authenticated;
grant all on public.tx, public.rules, public.settings to service_role;

-- Bật realtime để điện thoại và máy tính cập nhật tức thì
alter table public.tx replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.tx; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.settings; exception when duplicate_object then null; end;
end $$;
alter table public.settings add column if not exists cats jsonb;
alter table public.settings add column if not exists last_ai jsonb;
alter table public.tx add column if not exists acct text;
alter table public.settings add column if not exists accts jsonb;
alter table public.settings add column if not exists ingest_log jsonb;
