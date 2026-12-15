-- =====================================================================
--  KODAPAY — Migration 002 : back-office et vérification d'identité
-- ---------------------------------------------------------------------
--  À exécuter APRÈS schema.sql, dans Supabase > SQL Editor.
--  Non destructif : aucune donnée existante n'est supprimée.
--
--  Puis, pour vous nommer administrateur :
--    update public.profiles set role = 'ADMIN' where email = 'votre@email.com';
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Nouvelles colonnes et réglages
-- ---------------------------------------------------------------------
alter table public.profiles
  add column if not exists role   text not null default 'USER'   check (role in ('USER', 'ADMIN')),
  add column if not exists status text not null default 'ACTIVE' check (status in ('ACTIVE', 'SUSPENDED')),
  add column if not exists suspension_reason text;

alter table public.app_settings
  add column if not exists kyc_required_for_cards boolean not null default true;

-- ---------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------
create table if not exists public.kyc_submissions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  doc_type          text not null check (doc_type in ('CNIB', 'PASSPORT')),
  birth_date        date not null,
  front_path        text not null,
  back_path         text,
  selfie_path       text not null,
  status            text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  rejection_reason  text,
  reviewed_by       uuid references public.profiles (id),
  reviewed_at       timestamptz,
  created_at        timestamptz not null default now()
);
create index if not exists kyc_status_idx on public.kyc_submissions (status, created_at);
create index if not exists kyc_user_idx on public.kyc_submissions (user_id, created_at desc);

-- Journal des actions administrateur (qui a fait quoi, quand) : obligatoire pour un service financier
create table if not exists public.admin_actions (
  id           uuid primary key default gen_random_uuid(),
  admin_id     uuid not null references public.profiles (id),
  action       text not null,
  target_user  uuid references public.profiles (id) on delete set null,
  details      jsonb not null default '{}',
  created_at   timestamptz not null default now()
);
create index if not exists admin_actions_idx on public.admin_actions (created_at desc);

-- ---------------------------------------------------------------------
-- 3. Fonctions de contrôle
-- ---------------------------------------------------------------------
create or replace function public._is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN' and status = 'ACTIVE');
$$;

-- Toutes les opérations passent par _uid() : un compte suspendu est bloqué partout
create or replace function public._uid() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid := auth.uid(); v_status text;
begin
  if v is null then raise exception 'Session expirée, reconnectez-vous'; end if;
  select status into v_status from public.profiles where id = v;
  if v_status = 'SUSPENDED' then raise exception 'Compte suspendu. Contactez le support Kodapay.'; end if;
  return v;
end $$;

-- Création de carte réservée aux comptes vérifiés (si le réglage est actif)
create or replace function public._check_card_kyc() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select kyc_required_for_cards from public.app_settings where id = 1)
     and (select kyc_status from public.profiles where id = new.user_id) <> 'VERIFIED' then
    raise exception 'Vérifiez votre identité pour créer une carte';
  end if;
  return new;
end $$;

drop trigger if exists cards_require_kyc on public.cards;
create trigger cards_require_kyc before insert on public.cards
  for each row execute function public._check_card_kyc();

-- ---------------------------------------------------------------------
-- 4. Sécurité des tables
-- ---------------------------------------------------------------------
alter table public.kyc_submissions enable row level security;
alter table public.admin_actions   enable row level security;

revoke all on public.kyc_submissions, public.admin_actions from anon, authenticated;
grant select on public.kyc_submissions, public.admin_actions to authenticated;

drop policy if exists "mes vérifications"           on public.kyc_submissions;
drop policy if exists "admin : vérifications"        on public.kyc_submissions;
drop policy if exists "admin : journal"              on public.admin_actions;
drop policy if exists "admin : profils"              on public.profiles;
drop policy if exists "admin : cartes"               on public.cards;
drop policy if exists "admin : transactions"         on public.transactions;

create policy "mes vérifications"     on public.kyc_submissions for select to authenticated using (user_id = auth.uid());
create policy "admin : vérifications" on public.kyc_submissions for select to authenticated using (public._is_admin());
create policy "admin : journal"       on public.admin_actions   for select to authenticated using (public._is_admin());
create policy "admin : profils"       on public.profiles        for select to authenticated using (public._is_admin());
create policy "admin : cartes"        on public.cards           for select to authenticated using (public._is_admin());
create policy "admin : transactions"  on public.transactions    for select to authenticated using (public._is_admin());

-- ---------------------------------------------------------------------
-- 5. Stockage privé des pièces d'identité
--    Chaque utilisateur dépose dans son dossier « <son id>/… », ne peut rien
--    modifier ni supprimer ensuite ; seuls lui et les admins peuvent lire.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kyc', 'kyc', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "kyc : dépôt dans mon dossier" on storage.objects;
drop policy if exists "kyc : lecture"                on storage.objects;

create policy "kyc : dépôt dans mon dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "kyc : lecture" on storage.objects for select to authenticated
  using (bucket_id = 'kyc' and ((storage.foldername(name))[1] = auth.uid()::text or public._is_admin()));

-- ---------------------------------------------------------------------
-- 6. RPC utilisateur : soumettre sa vérification
-- ---------------------------------------------------------------------
create or replace function public.submit_kyc(
  p_doc_type text, p_birth_date date, p_front text, p_back text, p_selfie text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := public._uid();
  v_prefix text := v_uid::text || '/';
  v_id     uuid;
  p        text;
begin
  if p_doc_type not in ('CNIB', 'PASSPORT') then raise exception 'Type de document invalide'; end if;
  if p_birth_date is null or p_birth_date > (current_date - interval '18 years') then
    raise exception 'Vous devez avoir au moins 18 ans';
  end if;
  if p_doc_type = 'CNIB' and p_back is null then raise exception 'Le verso de la CNIB est requis'; end if;

  -- Les fichiers doivent exister et appartenir à l'utilisateur
  foreach p in array array_remove(array[p_front, p_back, p_selfie], null) loop
    if left(p, length(v_prefix)) <> v_prefix
       or not exists (select 1 from storage.objects where bucket_id = 'kyc' and name = p) then
      raise exception 'Photo manquante, recommencez l''envoi';
    end if;
  end loop;

  if (select kyc_status from public.profiles where id = v_uid) = 'VERIFIED' then
    raise exception 'Votre identité est déjà vérifiée';
  end if;
  if exists (select 1 from public.kyc_submissions where user_id = v_uid and status = 'PENDING') then
    raise exception 'Une vérification est déjà en cours d''examen';
  end if;

  insert into public.kyc_submissions (user_id, doc_type, birth_date, front_path, back_path, selfie_path)
  values (v_uid, p_doc_type, p_birth_date, p_front, p_back, p_selfie)
  returning id into v_id;

  update public.profiles set kyc_status = 'PENDING' where id = v_uid;
  perform public._notify(v_uid, 'Vérification envoyée',
    'Vos documents sont en cours d''examen. Vous serez notifié dès qu''ils seront validés.', 'INFO');
  return jsonb_build_object('submission_id', v_id);
end $$;

-- ---------------------------------------------------------------------
-- 7. RPC administrateur
-- ---------------------------------------------------------------------
create or replace function public._require_admin() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public._uid();
begin
  if not public._is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  return v;
end $$;

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today timestamptz := date_trunc('day', now());
begin
  perform public._require_admin();
  return jsonb_build_object(
    'users',            (select count(*) from public.profiles),
    'verified',         (select count(*) from public.profiles where kyc_status = 'VERIFIED'),
    'suspended',        (select count(*) from public.profiles where status = 'SUSPENDED'),
    'pending_kyc',      (select count(*) from public.kyc_submissions where status = 'PENDING'),
    'balance_fcfa',     (select coalesce(sum(balance_fcfa), 0) from public.profiles),
    'active_cards',     (select count(*) from public.cards where status <> 'TERMINATED'),
    'cards_usd',        (select coalesce(sum(balance_usd), 0) from public.cards where status <> 'TERMINATED'),
    'tx_today',         (select count(*) from public.transactions where created_at >= v_today),
    'deposits_today',   (select coalesce(sum(amount_fcfa), 0) from public.transactions
                          where created_at >= v_today and type = 'DEPOSIT' and status = 'SUCCESS'),
    'withdrawals_today',(select coalesce(sum(amount_fcfa), 0) from public.transactions
                          where created_at >= v_today and type = 'WITHDRAWAL' and status = 'SUCCESS'),
    'fees_today',       (select coalesce(sum(fee_fcfa), 0) from public.transactions
                          where created_at >= v_today and status = 'SUCCESS')
  );
end $$;

create or replace function public.admin_review_kyc(p_submission uuid, p_approve boolean, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_admin uuid := public._require_admin(); s public.kyc_submissions;
begin
  select * into s from public.kyc_submissions where id = p_submission for update;
  if not found then raise exception 'Demande introuvable'; end if;
  if s.status <> 'PENDING' then raise exception 'Cette demande a déjà été traitée'; end if;
  if not p_approve and length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Indiquez le motif du refus';
  end if;

  update public.kyc_submissions
     set status = case when p_approve then 'APPROVED' else 'REJECTED' end,
         rejection_reason = case when p_approve then null else trim(p_reason) end,
         reviewed_by = v_admin, reviewed_at = now()
   where id = s.id;

  update public.profiles set kyc_status = case when p_approve then 'VERIFIED' else 'UNVERIFIED' end
   where id = s.user_id;

  if p_approve then
    perform public._notify(s.user_id, 'Identité vérifiée ✅',
      'Votre compte est vérifié. Vous pouvez maintenant créer vos cartes virtuelles.', 'SUCCESS');
  else
    perform public._notify(s.user_id, 'Vérification refusée',
      'Motif : ' || trim(p_reason) || '. Vous pouvez envoyer de nouveaux documents depuis votre compte.', 'WARNING');
  end if;

  insert into public.admin_actions (admin_id, action, target_user, details)
  values (v_admin, case when p_approve then 'KYC_APPROVED' else 'KYC_REJECTED' end, s.user_id,
          jsonb_build_object('submission_id', s.id, 'reason', p_reason));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_set_user_status(p_user uuid, p_suspend boolean, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_admin uuid := public._require_admin();
begin
  if p_user = v_admin then raise exception 'Vous ne pouvez pas modifier votre propre compte'; end if;
  if p_suspend and length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Indiquez le motif de la suspension'; end if;

  update public.profiles
     set status = case when p_suspend then 'SUSPENDED' else 'ACTIVE' end,
         suspension_reason = case when p_suspend then trim(p_reason) else null end
   where id = p_user;
  if not found then raise exception 'Utilisateur introuvable'; end if;

  -- Une suspension gèle aussi toutes les cartes actives
  if p_suspend then
    update public.cards set status = 'FROZEN' where user_id = p_user and status = 'ACTIVE';
  end if;

  perform public._notify(p_user,
    case when p_suspend then 'Compte suspendu' else 'Compte réactivé' end,
    case when p_suspend then 'Votre compte a été suspendu. Contactez le support Kodapay.'
         else 'Votre compte est de nouveau actif. Vos cartes restent gelées : dégelez-les depuis l''app.' end,
    case when p_suspend then 'WARNING' else 'INFO' end);

  insert into public.admin_actions (admin_id, action, target_user, details)
  values (v_admin, case when p_suspend then 'USER_SUSPENDED' else 'USER_REACTIVATED' end, p_user,
          jsonb_build_object('reason', p_reason));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------
-- 8. Droits d'exécution
-- ---------------------------------------------------------------------
revoke execute on function public._check_card_kyc(), public._require_admin() from public, anon, authenticated;
revoke execute on function public._uid() from public, anon, authenticated;
-- _is_admin est utilisée par les règles de lecture : elle doit rester appelable
revoke execute on function public._is_admin() from public, anon;
grant execute on function public._is_admin() to authenticated;

revoke execute on function
  public.submit_kyc(text, date, text, text, text),
  public.admin_stats(),
  public.admin_review_kyc(uuid, boolean, text),
  public.admin_set_user_status(uuid, boolean, text)
from public, anon;

grant execute on function
  public.submit_kyc(text, date, text, text, text),
  public.admin_stats(),
  public.admin_review_kyc(uuid, boolean, text),
  public.admin_set_user_status(uuid, boolean, text)
to authenticated;
