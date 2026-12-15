-- =====================================================================
--  KODAPAY — Migration 005 : dépôts et retraits Mobile Money réels (Monerails)
-- ---------------------------------------------------------------------
--  À exécuter dans Supabase > SQL Editor. Non destructif.
--
--  Principe : un dépôt est d'abord créé « en attente » (aucun crédit).
--  Le solde n'est crédité qu'à la réception du webhook « collection.succeeded »
--  signé par Monerails. Un retrait débite le solde tout de suite et le
--  rembourse si Monerails annonce l'échec du versement.
--
--  Ces fonctions ne sont appelables QUE par les fonctions serveur (clé
--  service_role) : jamais depuis le navigateur.
--
--  Pour basculer : update public.app_settings set payment_provider = 'MONERAILS';
--  Pour revenir à la démo : update public.app_settings set payment_provider = 'SIMULATION';
-- =====================================================================

alter table public.app_settings
  add column if not exists payment_provider text not null default 'SIMULATION'
    check (payment_provider in ('SIMULATION', 'MONERAILS'));

alter table public.transactions
  add column if not exists provider_ref text;
create unique index if not exists transactions_provider_ref_idx
  on public.transactions (provider_ref) where provider_ref is not null;

-- Événements webhook déjà traités : Monerails peut renvoyer le même événement plusieurs fois
create table if not exists public.provider_events (
  id           text primary key,
  type         text not null,
  received_at  timestamptz not null default now()
);
alter table public.provider_events enable row level security;
revoke all on public.provider_events from anon, authenticated;

-- ---------------------------------------------------------------------
-- Les anciennes RPC simulées sont refusées dès que Monerails est actif
-- ---------------------------------------------------------------------
create or replace function public.wallet_deposit(p_amount bigint, p_operator text, p_phone text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public._uid(); s public.app_settings; v_tx uuid;
begin
  select * into s from public.app_settings where id = 1;
  if not s.simulation_mode or s.payment_provider <> 'SIMULATION' then
    raise exception 'Les dépôts passent désormais par Mobile Money : mettez l''application à jour';
  end if;
  if p_operator not in ('Orange Money', 'Moov Money', 'Wave') then raise exception 'Opérateur invalide'; end if;
  if public._norm_phone(p_phone) is null then raise exception 'Numéro de téléphone invalide'; end if;
  if p_amount is null or p_amount < s.min_deposit_fcfa then
    raise exception 'Montant minimum : % FCFA', public._fmt(s.min_deposit_fcfa);
  end if;
  if p_amount > s.max_deposit_fcfa then
    raise exception 'Montant maximum : % FCFA', public._fmt(s.max_deposit_fcfa);
  end if;

  update public.profiles set balance_fcfa = balance_fcfa + p_amount where id = v_uid;

  insert into public.transactions (user_id, type, direction, amount_fcfa, operator, phone, description)
  values (v_uid, 'DEPOSIT', 'CREDIT', p_amount, p_operator, public._norm_phone(p_phone), 'Dépôt ' || p_operator)
  returning id into v_tx;

  perform public._notify(v_uid, 'Dépôt reçu',
    format('%s FCFA ont été crédités sur votre solde via %s.', public._fmt(p_amount), p_operator), 'SUCCESS');
  return jsonb_build_object('transaction_id', v_tx);
end $$;

create or replace function public._block_simulated_withdraw() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Un retrait simulé (sans référence Monerails) est refusé quand Monerails est actif
  if new.type = 'WITHDRAWAL' and new.provider_ref is null and new.status = 'SUCCESS'
     and (select payment_provider from public.app_settings where id = 1) <> 'SIMULATION' then
    raise exception 'Les retraits passent désormais par Mobile Money : mettez l''application à jour';
  end if;
  return new;
end $$;

drop trigger if exists transactions_block_simulated_withdraw on public.transactions;
create trigger transactions_block_simulated_withdraw before insert on public.transactions
  for each row execute function public._block_simulated_withdraw();

-- ---------------------------------------------------------------------
-- Contrôles communs
-- ---------------------------------------------------------------------
create or replace function public._client_check(p_user uuid) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = p_user;
  if not found then raise exception 'Compte introuvable'; end if;
  if p.status = 'SUSPENDED' then raise exception 'Compte suspendu. Contactez le support Kodapay.'; end if;
  if p.role = 'ADMIN' then raise exception 'Un compte administrateur ne peut pas effectuer d''opérations clients'; end if;
  return p;
end $$;

-- ---------------------------------------------------------------------
-- Dépôt : création en attente, puis confirmation par webhook
-- ---------------------------------------------------------------------
create or replace function public.mr_start_deposit(p_user uuid, p_amount bigint, p_operator text, p_phone text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.app_settings; p public.profiles; v_tx uuid;
begin
  select * into s from public.app_settings where id = 1;
  if s.payment_provider <> 'MONERAILS' then raise exception 'Mobile Money réel non activé'; end if;
  p := public._client_check(p_user);
  if p_operator not in ('Orange Money', 'Moov Money', 'Wave') then raise exception 'Opérateur invalide'; end if;
  if public._norm_phone(p_phone) is null then raise exception 'Numéro de téléphone invalide'; end if;
  if p_amount is null or p_amount < s.min_deposit_fcfa then
    raise exception 'Montant minimum : % FCFA', public._fmt(s.min_deposit_fcfa);
  end if;
  if p_amount > s.max_deposit_fcfa then
    raise exception 'Montant maximum : % FCFA', public._fmt(s.max_deposit_fcfa);
  end if;
  -- Anti-abus : 5 dépôts en attente maximum par client
  if (select count(*) from public.transactions
       where user_id = p_user and type = 'DEPOSIT' and status = 'PENDING') >= 5 then
    raise exception 'Vous avez déjà plusieurs dépôts en attente de validation';
  end if;

  insert into public.transactions (user_id, type, direction, amount_fcfa, operator, phone, status, description)
  values (p_user, 'DEPOSIT', 'CREDIT', p_amount, p_operator, public._norm_phone(p_phone), 'PENDING', 'Dépôt ' || p_operator)
  returning id into v_tx;

  return jsonb_build_object('transaction_id', v_tx, 'customer_name', coalesce(nullif(p.full_name, ''), 'Client Kodapay'));
end $$;

create or replace function public.mr_attach_ref(p_tx uuid, p_ref text) returns void
language sql security definer set search_path = public as $$
  update public.transactions set provider_ref = p_ref where id = p_tx and provider_ref is null;
$$;

-- Appelée par le webhook (ou en cas d'échec immédiat). Idempotente : n'agit que sur un dépôt en attente.
create or replace function public.mr_complete_deposit(p_tx uuid, p_success boolean, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.transactions;
begin
  select * into t from public.transactions where id = p_tx and type = 'DEPOSIT' for update;
  if not found then return jsonb_build_object('ignored', 'introuvable'); end if;
  if t.status <> 'PENDING' then return jsonb_build_object('ignored', 'déjà traité'); end if;

  if p_success then
    update public.profiles set balance_fcfa = balance_fcfa + t.amount_fcfa where id = t.user_id;
    update public.transactions set status = 'SUCCESS' where id = t.id;
    perform public._notify(t.user_id, 'Dépôt reçu',
      format('%s FCFA ont été crédités sur votre solde via %s.', public._fmt(t.amount_fcfa), t.operator), 'SUCCESS');
  else
    update public.transactions
       set status = 'FAILED', description = 'Dépôt non abouti' || coalesce(' : ' || left(p_reason, 120), '')
     where id = t.id;
    perform public._notify(t.user_id, 'Dépôt non abouti',
      format('Votre dépôt de %s FCFA via %s n''a pas abouti. Aucun montant n''a été débité.',
             public._fmt(t.amount_fcfa), t.operator), 'WARNING');
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------
-- Retrait : débit immédiat, remboursement si le versement échoue
-- ---------------------------------------------------------------------
create or replace function public.mr_start_withdraw(p_user uuid, p_amount bigint, p_operator text, p_phone text, p_pin text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.app_settings; p public.profiles; v_fee bigint; v_err text; v_tx uuid;
begin
  select * into s from public.app_settings where id = 1;
  if s.payment_provider <> 'MONERAILS' then raise exception 'Mobile Money réel non activé'; end if;
  p := public._client_check(p_user);
  if p_operator not in ('Orange Money', 'Moov Money', 'Wave') then raise exception 'Opérateur invalide'; end if;
  if public._norm_phone(p_phone) is null then raise exception 'Numéro de téléphone invalide'; end if;
  if p_amount is null or p_amount < s.min_withdraw_fcfa then
    raise exception 'Montant minimum : % FCFA', public._fmt(s.min_withdraw_fcfa);
  end if;
  v_fee := ceil(p_amount * s.withdraw_fee_percent / 100);

  v_err := public._check_pin(p_user, p_pin);
  if v_err is not null then return jsonb_build_object('error', v_err); end if;

  update public.profiles set balance_fcfa = balance_fcfa - (p_amount + v_fee)
   where id = p_user and balance_fcfa >= p_amount + v_fee;
  if not found then
    raise exception 'Solde insuffisant (% FCFA nécessaires, frais inclus)', public._fmt(p_amount + v_fee);
  end if;

  -- Référence provisoire unique : remplacée par l'identifiant Monerails dès sa réponse
  insert into public.transactions (user_id, type, direction, amount_fcfa, fee_fcfa, operator, phone, status, description, provider_ref)
  values (p_user, 'WITHDRAWAL', 'DEBIT', p_amount, v_fee, p_operator, public._norm_phone(p_phone), 'PENDING',
          'Retrait vers ' || p_operator, 'pending:' || gen_random_uuid())
  returning id into v_tx;

  return jsonb_build_object('transaction_id', v_tx, 'customer_name', coalesce(nullif(p.full_name, ''), 'Client Kodapay'));
end $$;

create or replace function public.mr_set_withdraw_ref(p_tx uuid, p_ref text) returns void
language sql security definer set search_path = public as $$
  update public.transactions set provider_ref = p_ref where id = p_tx and provider_ref like 'pending:%';
$$;

create or replace function public.mr_complete_withdraw(p_tx uuid, p_success boolean, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.transactions;
begin
  select * into t from public.transactions where id = p_tx and type = 'WITHDRAWAL' for update;
  if not found then return jsonb_build_object('ignored', 'introuvable'); end if;
  if t.status <> 'PENDING' then return jsonb_build_object('ignored', 'déjà traité'); end if;

  if p_success then
    update public.transactions set status = 'SUCCESS' where id = t.id;
    perform public._notify(t.user_id, 'Retrait effectué',
      format('%s FCFA envoyés sur %s (%s).', public._fmt(t.amount_fcfa), t.operator, t.phone), 'SUCCESS');
  else
    update public.profiles set balance_fcfa = balance_fcfa + t.amount_fcfa + t.fee_fcfa where id = t.user_id;
    update public.transactions
       set status = 'FAILED', description = 'Retrait non abouti, remboursé' || coalesce(' : ' || left(p_reason, 120), '')
     where id = t.id;
    perform public._notify(t.user_id, 'Retrait non abouti',
      format('Votre retrait de %s FCFA n''a pas abouti : %s FCFA (frais compris) ont été remboursés sur votre solde.',
             public._fmt(t.amount_fcfa), public._fmt(t.amount_fcfa + t.fee_fcfa)), 'WARNING');
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Enregistre un événement webhook ; renvoie false s'il a déjà été traité
create or replace function public.mr_record_event(p_id text, p_type text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into public.provider_events (id, type) values (p_id, p_type);
  return true;
exception when unique_violation then
  return false;
end $$;

-- ---------------------------------------------------------------------
-- Droits : réservés aux fonctions serveur (service_role)
-- ---------------------------------------------------------------------
revoke execute on function
  public._client_check(uuid),
  public._block_simulated_withdraw(),
  public.mr_start_deposit(uuid, bigint, text, text),
  public.mr_attach_ref(uuid, text),
  public.mr_complete_deposit(uuid, boolean, text),
  public.mr_start_withdraw(uuid, bigint, text, text, text),
  public.mr_set_withdraw_ref(uuid, text),
  public.mr_complete_withdraw(uuid, boolean, text),
  public.mr_record_event(text, text)
from public, anon, authenticated;

grant execute on function
  public.mr_start_deposit(uuid, bigint, text, text),
  public.mr_attach_ref(uuid, text),
  public.mr_complete_deposit(uuid, boolean, text),
  public.mr_start_withdraw(uuid, bigint, text, text, text),
  public.mr_set_withdraw_ref(uuid, text),
  public.mr_complete_withdraw(uuid, boolean, text),
  public.mr_record_event(text, text)
to service_role;
