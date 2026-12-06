-- =====================================================================
-- Unsere Küche: Grundgerüst der Datenbank
-- Prinzip wie beim Finanzplaner: Alles ist zu, bis wir es gezielt öffnen.
--   1. Jede Tabelle hat Row Level Security (RLS): man sieht nur den eigenen Haushalt.
--   2. Rechte (GRANT) werden einzeln vergeben, nur an eingeloggte Nutzer.
--   3. Haushalt gründen und beitreten geht nur über Funktionen, die selbst nachprüfen.
-- Einspielen: Inhalt dieser Datei im Supabase-Dashboard unter "SQL Editor" einfügen und "Run".
-- =====================================================================

-- ---------- Haushalt ----------

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Unsere Küche' check (char_length(name) between 1 and 40),
  -- 6 Zeichen, damit der zweite Mensch beitreten kann
  invite_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
-- Jeder Mensch gehört zu genau einem Haushalt (hält alles einfach)
create unique index household_members_one_per_user on public.household_members(user_id);

-- ---------- Rezepte ----------
-- Zutaten als Liste im Format [{"name":"Feta","amount":200,"unit":"g"}, ...]
-- Der Supermarkt-Bereich wird NICHT gespeichert, sondern beim Anzeigen erraten
-- (bzw. aus cat_overrides genommen). So wirken bessere Regeln auch für alte Rezepte.

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  source text not null default 'eigen' check (source in ('insta', 'tiktok', 'web', 'eigen')),
  source_url text check (source_url is null or (char_length(source_url) <= 500 and source_url ~ '^https?://')),
  minutes smallint check (minutes is null or minutes between 1 and 1440),
  portions smallint not null default 2 check (portions between 1 and 50),
  emoji text not null default '🍽️' check (char_length(emoji) <= 8),
  color text not null default '#FFF1C7' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  ingredients jsonb not null default '[]' check (jsonb_typeof(ingredients) = 'array' and jsonb_array_length(ingredients) <= 80),
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recipes_household on public.recipes(household_id, created_at desc);

-- ---------- Einkaufsliste ----------

-- Rezepte auf der Liste. Ein Rezept steht höchstens einmal drauf, Portionen werden addiert.
create table public.list_recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  portions smallint not null check (portions between 1 and 100),
  added_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (household_id, recipe_id)
);

-- Einzelne Sachen, die jemand dazuschreibt ("Klopapier", "1 l Hafermilch")
create table public.list_extras (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  amount numeric(10,2) check (amount is null or (amount > 0 and amount < 1000000)),
  unit text not null default '' check (char_length(unit) <= 20),
  added_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Zustand einer Zeile der Liste. Schlüssel = "name klein|einheit", z. B. "feta|g".
--   done   = im Wagen (abgehakt)
--   hidden = schon gekauft und weggeräumt, taucht nicht mehr auf
create table public.list_marks (
  household_id uuid not null references public.households(id) on delete cascade,
  item_key text not null check (char_length(item_key) between 1 and 110),
  state text not null check (state in ('done', 'hidden')),
  primary key (household_id, item_key)
);

-- "Feta liegt bei uns im Kühlregal": gemerkte Korrekturen der Bereiche
create table public.cat_overrides (
  household_id uuid not null references public.households(id) on delete cascade,
  name_key text not null check (char_length(name_key) between 1 and 80),
  cat text not null check (cat in ('obst','brot','kuehl','fleisch','trocken','konserven','gewuerze','asia','snacks','getraenke','tk','haushalt','sonst')),
  primary key (household_id, name_key)
);

-- Reihenfolge der Gänge pro Laden
create table public.store_orders (
  household_id uuid not null references public.households(id) on delete cascade,
  store text not null check (store in ('REWE', 'Aldi Süd', 'Edeka', 'Lidl')),
  aisles text[] not null check (cardinality(aisles) between 1 and 20),
  primary key (household_id, store)
);

-- ---------- Hilfsfunktion: Gehöre ich zu diesem Haushalt? ----------

create function public.is_household_member(hid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid())
  );
$$;

-- ---------- Row Level Security ----------

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.recipes enable row level security;
alter table public.list_recipes enable row level security;
alter table public.list_extras enable row level security;
alter table public.list_marks enable row level security;
alter table public.cat_overrides enable row level security;
alter table public.store_orders enable row level security;

create policy "Mitglieder sehen ihren Haushalt" on public.households
  for select to authenticated using (public.is_household_member(id));
create policy "Mitglieder ändern ihren Haushalt" on public.households
  for update to authenticated using (public.is_household_member(id)) with check (public.is_household_member(id));

create policy "Mitglieder sehen Mitbewohner" on public.household_members
  for select to authenticated using (public.is_household_member(household_id));
create policy "Eigenen Namen ändern" on public.household_members
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Alles Weitere: lesen und schreiben erlaubt, aber nur im eigenen Haushalt
create policy "Haushalt verwaltet Rezepte" on public.recipes
  for all to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "Haushalt verwaltet Liste" on public.list_recipes
  for all to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "Haushalt verwaltet Extras" on public.list_extras
  for all to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "Haushalt verwaltet Haken" on public.list_marks
  for all to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "Haushalt verwaltet Bereiche" on public.cat_overrides
  for all to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "Haushalt verwaltet Läden" on public.store_orders
  for all to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));

-- Rezepte auf der Liste müssen aus dem eigenen Haushalt stammen
create function public.list_recipe_same_household()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.recipes r where r.id = new.recipe_id and r.household_id = new.household_id) then
    raise exception 'Rezept gehört nicht zu diesem Haushalt';
  end if;
  return new;
end;
$$;
create trigger list_recipes_check before insert or update on public.list_recipes
  for each row execute function public.list_recipe_same_household();

-- updated_at bei Rezepten automatisch setzen
create function public.touch_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger recipes_touch before update on public.recipes
  for each row execute function public.touch_updated_at();

-- ---------- Rechte: nur eingeloggte Nutzer, nur das Nötige ----------

grant select on public.households to authenticated;
grant update (name) on public.households to authenticated;
grant select on public.household_members to authenticated;
grant update (display_name) on public.household_members to authenticated;
grant select, insert, delete on public.recipes to authenticated;
grant update (title, source, source_url, minutes, portions, emoji, color, ingredients, steps) on public.recipes to authenticated;
grant select, insert, update, delete on public.list_recipes, public.list_extras, public.list_marks,
  public.cat_overrides, public.store_orders to authenticated;

-- ---------- Funktionen: Haushalt gründen und beitreten ----------

create function public.create_household(p_display_name text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  hid uuid;
begin
  if auth.uid() is null then raise exception 'Nicht eingeloggt'; end if;
  if exists (select 1 from public.household_members where user_id = auth.uid()) then
    raise exception 'Du bist schon in einem Haushalt';
  end if;
  insert into public.households default values returning id into hid;
  insert into public.household_members (household_id, user_id, display_name)
    values (hid, auth.uid(), trim(p_display_name));
  return hid;
end;
$$;

-- Mit Einladungscode beitreten (höchstens 2 Personen pro Haushalt)
create function public.join_household(p_code text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  hid uuid;
begin
  if auth.uid() is null then raise exception 'Nicht eingeloggt'; end if;
  if exists (select 1 from public.household_members where user_id = auth.uid()) then
    raise exception 'Du bist schon in einem Haushalt';
  end if;
  select id into hid from public.households where invite_code = upper(trim(p_code));
  if hid is null then raise exception 'Code nicht gefunden'; end if;
  if (select count(*) from public.household_members where household_id = hid) >= 2 then
    raise exception 'Dieser Haushalt ist schon voll';
  end if;
  insert into public.household_members (household_id, user_id, display_name)
    values (hid, auth.uid(), trim(p_display_name));
  return hid;
end;
$$;

-- Postgres erlaubt Funktionen standardmäßig JEDEM. Das drehen wir um.
revoke execute on function public.is_household_member(uuid) from public, anon;
revoke execute on function public.create_household(text) from public, anon;
revoke execute on function public.join_household(text, text) from public, anon;
revoke execute on function public.list_recipe_same_household() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;

-- ---------- Live-Updates: Abbys Eintrag erscheint sofort auf Max' Handy ----------
alter publication supabase_realtime add table
  public.recipes, public.list_recipes, public.list_extras, public.list_marks,
  public.cat_overrides, public.store_orders, public.household_members;
