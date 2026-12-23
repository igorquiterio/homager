-- homager: casa compartilhada, estoque e lista de compras.
--
-- Regras que vivem aqui, e não só na interface:
--   * cada pessoa participa de uma única casa, com no máximo 3 pessoas e 1 admin;
--   * ninguém lê nem altera dados de outra casa (RLS);
--   * a quantidade em estoque só muda por função, para que toda mudança vire um movimento.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  email text,
  avatar_url text
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.household_members (
  -- A chave é a pessoa: garante uma única casa por usuário.
  user_id uuid primary key references public.profiles (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now()
);
create index household_members_household_idx on public.household_members (household_id);
create unique index household_members_one_admin on public.household_members (household_id) where role = 'admin';

create table public.household_invites (
  household_id uuid primary key references public.households (id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  expires_at timestamptz not null default now() + interval '7 days'
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  brand text check (char_length(brand) <= 80),
  category text not null default 'Outros' check (char_length(category) between 1 and 40),
  unit text not null default 'pacote' check (unit in ('pacote', 'un', 'kg', 'g', 'L', 'ml')),
  -- Preenchido quando o produto é comprado em pacote e contado por dentro (16 rolos por pacote).
  units_per_package numeric(12, 3) check (units_per_package > 0),
  quantity numeric(12, 3) not null default 0 check (quantity >= 0),
  min_quantity numeric(12, 3) check (min_quantity >= 0),
  ideal_quantity numeric(12, 3),
  image_url text check (image_url like 'https://%'),
  created_at timestamptz not null default now(),
  unique (id, household_id),
  constraint products_reposicao check (
    (min_quantity is null and ideal_quantity is null)
    or (min_quantity is not null and ideal_quantity is not null and ideal_quantity > min_quantity)
  ),
  constraint products_pacote check (unit <> 'pacote' or units_per_package is null)
);
create index products_household_idx on public.products (household_id, name);

create table public.product_barcodes (
  household_id uuid not null,
  code text not null check (code ~ '^[0-9]{8,14}$'),
  product_id uuid not null,
  primary key (household_id, code),
  foreign key (product_id, household_id) references public.products (id, household_id) on delete cascade
);
create index product_barcodes_product_idx on public.product_barcodes (product_id);

-- Um lote por confirmação. request_id evita lançar duas vezes a mesma confirmação;
-- external_ref está reservado para a chave de acesso da Nota Paraná.
create table public.stock_batches (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  request_id uuid not null,
  source text not null check (source in ('manual', 'scan', 'shopping', 'nfce')),
  external_ref text,
  created_at timestamptz not null default now(),
  unique (household_id, request_id),
  unique (household_id, external_ref)
);

create table public.stock_movements (
  id bigint generated always as identity primary key,
  household_id uuid not null,
  product_id uuid not null,
  batch_id uuid references public.stock_batches (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  delta numeric(12, 3) not null,
  quantity_after numeric(12, 3) not null,
  created_at timestamptz not null default now(),
  foreign key (product_id, household_id) references public.products (id, household_id) on delete cascade
);
create index stock_movements_product_idx on public.stock_movements (product_id, id desc);
create index stock_movements_batch_idx on public.stock_movements (batch_id);

-- Só os itens manuais são gravados. Os automáticos são calculados a partir do estoque,
-- então nunca ficam desatualizados.
create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  product_id uuid,
  name text check (char_length(btrim(name)) between 1 and 120),
  quantity numeric(12, 3) not null default 1 check (quantity > 0),
  added_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (product_id, household_id) references public.products (id, household_id) on delete cascade,
  constraint shopping_items_alvo check ((product_id is null) <> (name is null)),
  unique (household_id, product_id)
);

create table public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- Funções de apoio
-- ---------------------------------------------------------------------------

create function private.my_household() returns uuid
language sql stable security definer set search_path = ''
as $$ select household_id from public.household_members where user_id = auth.uid() $$;

create function private.my_admin_household() returns uuid
language sql stable security definer set search_path = ''
as $$ select household_id from public.household_members where user_id = auth.uid() and role = 'admin' $$;

create function private.require_household() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare v_id uuid := private.my_household();
begin
  if v_id is null then raise exception 'SEM_CASA'; end if;
  return v_id;
end $$;

create function private.require_admin() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare v_id uuid := private.my_admin_household();
begin
  if v_id is null then raise exception 'SOMENTE_ADMIN'; end if;
  return v_id;
end $$;

create function private.sync_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1), ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do update
    set name = excluded.name, email = excluded.email, avatar_url = excluded.avatar_url;
  return new;
end $$;

create trigger on_auth_user_changed
  after insert or update of email, raw_user_meta_data on auth.users
  for each row execute function private.sync_profile();

create function private.enforce_member_limit() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Trava a casa: dois convites aceitos ao mesmo tempo não passam do limite.
  perform 1 from public.households where id = new.household_id for update;
  if (select count(*) from public.household_members where household_id = new.household_id) >= 3 then
    raise exception 'CASA_CHEIA';
  end if;
  return new;
end $$;

create trigger household_member_limit
  before insert on public.household_members
  for each row execute function private.enforce_member_limit();

-- ---------------------------------------------------------------------------
-- Casa e convites
-- ---------------------------------------------------------------------------

create function public.create_household(p_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  if private.my_household() is not null then raise exception 'JA_TEM_CASA'; end if;
  insert into public.households (name) values (btrim(p_name)) returning id into v_id;
  insert into public.household_members (user_id, household_id, role) values (auth.uid(), v_id, 'admin');
  return v_id;
end $$;

-- Gera um link novo e invalida o anterior.
create function public.create_invite() returns text
language plpgsql security definer set search_path = ''
as $$
declare v_household uuid := private.require_admin(); v_token text;
begin
  insert into public.household_invites (household_id) values (v_household)
  on conflict (household_id) do update
    set token = excluded.token, expires_at = excluded.expires_at
  returning token into v_token;
  return v_token;
end $$;

create function public.get_invite(p_token text) returns text
language sql stable security definer set search_path = ''
as $$
  select h.name from public.household_invites i
  join public.households h on h.id = i.household_id
  where i.token = p_token and i.expires_at > now()
$$;

create function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_household uuid; v_current uuid := private.my_household();
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  select household_id into v_household from public.household_invites
    where token = p_token and expires_at > now();
  if v_household is null then raise exception 'CONVITE_INVALIDO'; end if;
  if v_current = v_household then return v_household; end if;
  if v_current is not null then raise exception 'JA_TEM_CASA'; end if;
  insert into public.household_members (user_id, household_id) values (auth.uid(), v_household);
  return v_household;
end $$;

create function public.remove_member(p_user_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_household uuid := private.require_admin();
begin
  if p_user_id = auth.uid() then raise exception 'ADMIN_NAO_SAI'; end if;
  delete from public.household_members where user_id = p_user_id and household_id = v_household;
  -- Quem saiu ainda pode ter o link antigo.
  delete from public.household_invites where household_id = v_household;
end $$;

create function public.transfer_admin(p_user_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_household uuid := private.require_admin();
begin
  if not exists (select 1 from public.household_members where user_id = p_user_id and household_id = v_household) then
    raise exception 'PESSOA_NAO_ENCONTRADA';
  end if;
  update public.household_members set role = 'member' where user_id = auth.uid();
  update public.household_members set role = 'admin' where user_id = p_user_id;
end $$;

-- Quem mora sozinho apaga a casa ao sair; o admin de uma casa com mais gente passa o papel antes.
create function public.leave_household() returns void
language plpgsql security definer set search_path = ''
as $$
declare v_household uuid := private.require_household(); v_count int;
begin
  perform 1 from public.households where id = v_household for update;
  select count(*) into v_count from public.household_members where household_id = v_household;
  if v_count = 1 then
    delete from public.households where id = v_household;
  elsif private.my_admin_household() is not null then
    raise exception 'ADMIN_NAO_SAI';
  else
    delete from public.household_members where user_id = auth.uid();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Estoque
-- ---------------------------------------------------------------------------

-- Lança vários itens de uma vez, tudo ou nada.
-- p_items: [{ "product_id": uuid, "quantity": 2, "barcode": "789..." }]
--      ou: [{ "new": { "name", "brand", "category", "unit", "units_per_package", "image_url" }, "quantity": 2, "barcode": "789..." }]
-- Devolve os produtos que acabaram de chegar à quantidade mínima.
create function public.apply_stock_batch(
  p_request_id uuid, p_direction text, p_source text, p_items jsonb, p_external_ref text default null
) returns table (product_id uuid, name text, quantity numeric, unit text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_household uuid := private.require_household();
  v_batch uuid;
  v_item jsonb;
  v_new jsonb;
  v_product public.products;
  v_qty numeric(12, 3);
  v_after numeric(12, 3);
  v_code text;
begin
  if p_direction not in ('in', 'out') then raise exception 'DIRECAO_INVALIDA'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 200 then
    raise exception 'ITENS_INVALIDOS';
  end if;

  insert into public.stock_batches (household_id, user_id, request_id, source, external_ref)
  values (v_household, auth.uid(), p_request_id, p_source, p_external_ref)
  on conflict (household_id, request_id) do nothing
  returning id into v_batch;
  if v_batch is null then return; end if;

  -- Ordem fixa por produto evita que duas confirmações simultâneas travem uma à outra.
  for v_item in select value from jsonb_array_elements(p_items) order by value ->> 'product_id' loop
    v_qty := (v_item ->> 'quantity')::numeric;
    if v_qty is null or v_qty <= 0 then raise exception 'QUANTIDADE_INVALIDA'; end if;
    v_code := nullif(v_item ->> 'barcode', '');

    if v_item ->> 'product_id' is not null then
      select * into v_product from public.products p
        where p.id = (v_item ->> 'product_id')::uuid and p.household_id = v_household for update;
      if not found then raise exception 'PRODUTO_NAO_ENCONTRADO'; end if;
    elsif p_direction = 'in' and jsonb_typeof(v_item -> 'new') = 'object' then
      v_new := v_item -> 'new';
      insert into public.products (household_id, name, brand, category, unit, units_per_package, image_url)
      values (
        v_household, btrim(v_new ->> 'name'), nullif(btrim(v_new ->> 'brand'), ''),
        coalesce(nullif(v_new ->> 'category', ''), 'Outros'), coalesce(v_new ->> 'unit', 'pacote'),
        (v_new ->> 'units_per_package')::numeric, nullif(v_new ->> 'image_url', '')
      ) returning * into v_product;
    else
      raise exception 'PRODUTO_NAO_ENCONTRADO';
    end if;

    if v_code is not null then
      insert into public.product_barcodes (household_id, code, product_id)
      values (v_household, v_code, v_product.id) on conflict do nothing;
    end if;

    v_after := case when p_direction = 'in' then v_product.quantity + v_qty
                    else greatest(v_product.quantity - v_qty, 0) end;
    update public.products p set quantity = v_after where p.id = v_product.id;
    insert into public.stock_movements (household_id, product_id, batch_id, user_id, delta, quantity_after)
    values (v_household, v_product.id, v_batch, auth.uid(), v_after - v_product.quantity, v_after);

    if p_direction = 'in' then
      delete from public.shopping_items s where s.product_id = v_product.id;
    end if;

    if v_product.min_quantity is not null
       and v_product.quantity > v_product.min_quantity and v_after <= v_product.min_quantity then
      product_id := v_product.id; name := v_product.name; quantity := v_after; unit := v_product.unit;
      return next;
    end if;
  end loop;
end $$;

-- "Restaram X": ajusta para a quantidade contada.
create function public.set_stock(p_product_id uuid, p_quantity numeric)
returns table (product_id uuid, name text, quantity numeric, unit text)
language plpgsql security definer set search_path = ''
as $$
declare v_household uuid := private.require_household(); v_product public.products; v_after numeric(12, 3) := p_quantity;
begin
  if v_after is null or v_after < 0 then raise exception 'QUANTIDADE_INVALIDA'; end if;
  select * into v_product from public.products p
    where p.id = p_product_id and p.household_id = v_household for update;
  if not found then raise exception 'PRODUTO_NAO_ENCONTRADO'; end if;
  if v_after = v_product.quantity then return; end if;
  update public.products p set quantity = v_after where p.id = v_product.id;
  insert into public.stock_movements (household_id, product_id, user_id, delta, quantity_after)
  values (v_household, v_product.id, auth.uid(), v_after - v_product.quantity, v_after);
  if v_product.min_quantity is not null
     and v_product.quantity > v_product.min_quantity and v_after <= v_product.min_quantity then
    return query select v_product.id, v_product.name, v_after::numeric, v_product.unit;
  end if;
end $$;

-- Cria (p_id nulo) ou edita um produto, com códigos e quantidade, tudo ou nada.
-- low indica que esta edição fez o produto chegar à mínima.
create function public.save_product(p_id uuid, p_data jsonb, p_quantity numeric, p_codes text[]) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_household uuid := private.require_household(); v_id uuid := p_id; v_low boolean;
begin
  if v_id is null then
    insert into public.products (household_id, name) values (v_household, btrim(p_data ->> 'name')) returning id into v_id;
  end if;
  update public.products p set
    name = btrim(p_data ->> 'name'),
    brand = nullif(btrim(p_data ->> 'brand'), ''),
    category = p_data ->> 'category',
    unit = p_data ->> 'unit',
    units_per_package = (p_data ->> 'units_per_package')::numeric,
    min_quantity = (p_data ->> 'min_quantity')::numeric,
    ideal_quantity = (p_data ->> 'ideal_quantity')::numeric,
    image_url = nullif(p_data ->> 'image_url', '')
  where p.id = v_id and p.household_id = v_household;
  if not found then raise exception 'PRODUTO_NAO_ENCONTRADO'; end if;

  if exists (select 1 from public.product_barcodes b
             where b.household_id = v_household and b.code = any (p_codes) and b.product_id <> v_id) then
    raise exception 'CODIGO_EM_USO';
  end if;
  delete from public.product_barcodes b where b.product_id = v_id and b.code <> all (p_codes);
  insert into public.product_barcodes (household_id, code, product_id)
    select v_household, code, v_id from unnest(p_codes) code on conflict do nothing;

  select exists (select 1 from public.set_stock(v_id, p_quantity)) into v_low;
  return jsonb_build_object('id', v_id, 'low', v_low);
end $$;

-- ---------------------------------------------------------------------------
-- Notificações
-- ---------------------------------------------------------------------------

-- O mesmo celular pode trocar de conta: o aparelho passa a ser de quem ativou por último.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

-- Aparelhos dos outros moradores. Sem a chave VAPID privada do servidor, estes dados não enviam nada.
create function public.household_push_targets() returns table (endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = ''
as $$
  select s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.household_members m on m.user_id = s.user_id
  where m.household_id = private.my_household() and s.user_id <> auth.uid()
$$;

-- Remove aparelhos que o serviço de push informou como inexistentes.
create function public.drop_push_subscriptions(p_endpoints text[]) returns void
language sql security definer set search_path = ''
as $$
  delete from public.push_subscriptions s
  where s.endpoint = any (p_endpoints)
    and (s.user_id = auth.uid() or s.user_id in (
      select user_id from public.household_members where household_id = private.my_household()
    ))
$$;

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.products enable row level security;
alter table public.product_barcodes enable row level security;
alter table public.stock_batches enable row level security;
alter table public.stock_movements enable row level security;
alter table public.shopping_items enable row level security;
alter table public.push_subscriptions enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.households, public.household_members, public.household_invites,
  public.products, public.product_barcodes, public.stock_batches, public.stock_movements,
  public.shopping_items to authenticated;
grant update (name) on public.households to authenticated;
-- Criar e editar produto passa por save_product; a quantidade nunca muda direto na tabela.
grant delete on public.products to authenticated;
grant insert (household_id, product_id, name, quantity), update (quantity), delete
  on public.shopping_items to authenticated;

create policy "perfis da casa" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (
    select user_id from public.household_members where household_id = (select private.my_household())
  ));
create policy "ver a casa" on public.households for select to authenticated
  using (id = (select private.my_household()));
create policy "admin renomeia a casa" on public.households for update to authenticated
  using (id = (select private.my_admin_household())) with check (id = (select private.my_admin_household()));
create policy "ver moradores" on public.household_members for select to authenticated
  using (household_id = (select private.my_household()));
create policy "admin vê o convite" on public.household_invites for select to authenticated
  using (household_id = (select private.my_admin_household()));
create policy "ver produtos da casa" on public.products for select to authenticated
  using (household_id = (select private.my_household()));
create policy "excluir produtos da casa" on public.products for delete to authenticated
  using (household_id = (select private.my_household()));
create policy "códigos da casa" on public.product_barcodes for select to authenticated
  using (household_id = (select private.my_household()));
create policy "lotes da casa" on public.stock_batches for select to authenticated
  using (household_id = (select private.my_household()));
create policy "movimentos da casa" on public.stock_movements for select to authenticated
  using (household_id = (select private.my_household()));
create policy "lista da casa" on public.shopping_items for all to authenticated
  using (household_id = (select private.my_household())) with check (household_id = (select private.my_household()));

revoke execute on all functions in schema private from public, anon;
grant execute on function private.my_household(), private.my_admin_household() to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;

-- ---------------------------------------------------------------------------
-- Tempo real
-- ---------------------------------------------------------------------------

-- Avisa os aparelhos da casa que algo mudou. A mensagem vai vazia: cada um busca de novo
-- o que tem permissão de ver.
create function private.announce_change() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send('{}'::jsonb, 'mudou', 'casa:' || coalesce(new.household_id, old.household_id), true);
  return null;
end $$;
revoke execute on function private.announce_change() from public, anon;

create trigger announce_change after insert or update or delete on public.products
  for each row execute function private.announce_change();
create trigger announce_change after insert or update or delete on public.shopping_items
  for each row execute function private.announce_change();
create trigger announce_change after insert or update or delete on public.household_members
  for each row execute function private.announce_change();

create policy "ouvir a própria casa" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) = 'casa:' || (select private.my_household()));
