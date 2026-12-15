-- =====================================================================
-- Garagem Pro — estrutura do banco (rode uma vez no SQL Editor do Supabase)
-- Tabelas, segurança (RLS), tempo real e funções do administrador.
-- Pode ser executado de novo sem apagar dados.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Perfis (um por usuário do Auth)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'user' check (role in ('admin', 'user')),
  is_test boolean not null default false,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active);
$$;

create or replace function public.has_access()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and active and (expires_at is null or expires_at > now())
  );
$$;

-- Cria o perfil automaticamente; o e-mail do administrador geral vira admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    case when lower(new.email) = 'francdenisbr@gmail.com' then 'admin' else 'user' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Veículos
-- ---------------------------------------------------------------------
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('moto', 'carro')),
  brand text not null,
  model text not null,
  version text,
  year int not null,
  color text not null default '',
  color_hex text,
  plate text not null default '',
  owner_name text not null default '',
  current_km int not null default 0,
  fuel_tank numeric,
  purchase_date date,
  photo_url text,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Abastecimentos
-- ---------------------------------------------------------------------
create table if not exists public.fuelings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  date date not null default current_date,
  km int not null,
  liters numeric not null check (liters > 0),
  price_per_liter numeric not null check (price_per_liter > 0),
  total numeric not null,
  fuel_type text not null default 'gasolina_comum',
  full_tank boolean not null default true,
  station text,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Manutenções (trocas, revisões, peças, acessórios...)
-- item_key liga o registro a um item do plano de manutenção / revisão
-- ---------------------------------------------------------------------
create table if not exists public.maintenances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  date date not null default current_date,
  km int not null default 0,
  category text not null default 'outro',
  item_key text,
  title text not null,
  description text,
  cost numeric not null default 0,
  shop text,
  next_km int,
  next_date date,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Outros gastos (IPVA, seguro, licenciamento, lavagem, multas...)
-- ---------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehicle_id uuid references public.vehicles (id) on delete cascade,
  date date not null default current_date,
  category text not null default 'outro',
  description text,
  amount numeric not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists fuelings_vehicle_idx on public.fuelings (vehicle_id, km);
create index if not exists maintenances_vehicle_idx on public.maintenances (vehicle_id, date);
create index if not exists expenses_vehicle_idx on public.expenses (vehicle_id, date);

-- ---------------------------------------------------------------------
-- Segurança: cada usuário só vê e altera os próprios dados,
-- e só enquanto o acesso estiver ativo e dentro da validade.
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.fuelings enable row level security;
alter table public.maintenances enable row level security;
alter table public.expenses enable row level security;

drop policy if exists "perfil: ver o próprio ou admin" on public.profiles;
create policy "perfil: ver o próprio ou admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

do $$
declare t text;
begin
  foreach t in array array['vehicles', 'fuelings', 'maintenances', 'expenses'] loop
    execute format('drop policy if exists "dono: acesso total" on public.%I', t);
    execute format(
      'create policy "dono: acesso total" on public.%I for all
         using (user_id = auth.uid() and public.has_access())
         with check (user_id = auth.uid() and public.has_access())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Tempo real
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['vehicles', 'fuelings', 'maintenances', 'expenses', 'profiles'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Funções do administrador
-- ---------------------------------------------------------------------

-- Função interna (não exposta para o app): cria usuário já confirmado.
create or replace function public._create_user(
  p_email text, p_password text, p_name text,
  p_role text default 'user', p_expires_at timestamptz default null, p_is_test boolean default false
) returns uuid
language plpgsql security definer set search_path = public, extensions, auth as $$
declare uid uuid;
begin
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'A senha precisa ter pelo menos 6 caracteres';
  end if;
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is not null then
    raise exception 'Já existe um usuário com o e-mail %', p_email;
  end if;
  uid := gen_random_uuid();
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
    lower(p_email), extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_name), now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), uid, uid::text,
    jsonb_build_object('sub', uid::text, 'email', lower(p_email), 'email_verified', true),
    'email', now(), now(), now()
  );
  update public.profiles
     set full_name = p_name,
         role = case when lower(p_email) = 'francdenisbr@gmail.com' then 'admin' else coalesce(p_role, 'user') end,
         expires_at = p_expires_at,
         is_test = coalesce(p_is_test, false)
   where id = uid;
  return uid;
end;
$$;
revoke all on function public._create_user(text, text, text, text, timestamptz, boolean) from public, anon, authenticated;

create or replace function public.admin_create_user(
  p_email text, p_password text, p_name text,
  p_role text default 'user', p_expires_at timestamptz default null, p_is_test boolean default false
) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador pode criar usuários'; end if;
  return public._create_user(p_email, p_password, p_name, p_role, p_expires_at, p_is_test);
end;
$$;

create or replace function public.admin_list_users()
returns table (
  id uuid, email text, full_name text, role text, is_test boolean, active boolean,
  expires_at timestamptz, created_at timestamptz, last_sign_in_at timestamptz, vehicles bigint
)
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'Acesso negado'; end if;
  return query
    select p.id, p.email, p.full_name, p.role, p.is_test, p.active, p.expires_at, p.created_at,
           u.last_sign_in_at, (select count(*) from public.vehicles v where v.user_id = p.id)
      from public.profiles p
      join auth.users u on u.id = p.id
     order by p.created_at desc;
end;
$$;

create or replace function public.admin_update_user(
  p_id uuid, p_name text, p_role text, p_active boolean, p_expires_at timestamptz, p_is_test boolean
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Acesso negado'; end if;
  if p_id = auth.uid() and (p_role <> 'admin' or not p_active) then
    raise exception 'Você não pode remover o próprio acesso de administrador';
  end if;
  update public.profiles
     set full_name = p_name, role = p_role, active = p_active, expires_at = p_expires_at, is_test = p_is_test
   where id = p_id;
end;
$$;

create or replace function public.admin_set_password(p_id uuid, p_password text)
returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.is_admin() then raise exception 'Acesso negado'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'A senha precisa ter pelo menos 6 caracteres'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_id;
end;
$$;

create or replace function public.admin_delete_user(p_id uuid)
returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'Acesso negado'; end if;
  if p_id = auth.uid() then raise exception 'Você não pode excluir a própria conta'; end if;
  delete from auth.users where id = p_id;
end;
$$;

grant execute on function public.admin_create_user(text, text, text, text, timestamptz, boolean) to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_update_user(uuid, text, text, boolean, timestamptz, boolean) to authenticated;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.has_access() to authenticated;
