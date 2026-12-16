-- Запустите этот файл один раз в SQL Editor своего проекта Supabase.
create table if not exists public.predictions (
    id uuid primary key default gen_random_uuid(),
    match_id integer not null check (match_id > 0),
    name text not null check (name = btrim(name) and char_length(name) between 2 and 40),
    home_score integer not null check (home_score between 0 and 30),
    away_score integer not null check (away_score between 0 and 30),
    created_at timestamptz not null default now()
);

create index if not exists predictions_created_at_idx
    on public.predictions (created_at desc, id desc);

-- Браузер обращается к нашему API, а не напрямую к таблице.
alter table public.predictions enable row level security;
revoke all on table public.predictions from anon, authenticated;
grant select, insert on table public.predictions to service_role;
