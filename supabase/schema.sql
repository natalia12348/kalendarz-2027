create table if not exists public.kalendarz_docs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path text not null,
  data jsonb not null,
  primary key (user_id, path)
);

alter table public.kalendarz_docs enable row level security;

drop policy if exists "own rows" on public.kalendarz_docs;
create policy "own rows" on public.kalendarz_docs
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.kalendarz_docs to authenticated;
