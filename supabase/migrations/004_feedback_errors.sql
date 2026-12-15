-- =====================================================================
--  KODAPAY — Migration 004 : écoute des utilisateurs
-- ---------------------------------------------------------------------
--  À exécuter dans Supabase > SQL Editor. Non destructif.
--  - feedback   : avis, problèmes et idées envoyés depuis l'app
--  - app_errors : plantages remontés automatiquement par l'app
--  Les deux ne sont lisibles que par les administrateurs.
-- =====================================================================

create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('AVIS', 'PROBLEME', 'IDEE')),
  rating      int check (rating between 1 and 5),
  message     text not null default '',
  page        text,
  status      text not null default 'NOUVEAU' check (status in ('NOUVEAU', 'TRAITE')),
  handled_by  uuid references public.profiles (id),
  handled_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists feedback_status_idx on public.feedback (status, created_at desc);

create table if not exists public.app_errors (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,
  message     text not null,
  stack       text,
  page        text,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index if not exists app_errors_created_idx on public.app_errors (created_at desc);

alter table public.feedback   enable row level security;
alter table public.app_errors enable row level security;
revoke all on public.feedback, public.app_errors from anon, authenticated;
grant select on public.feedback, public.app_errors to authenticated;

drop policy if exists "admin : avis"    on public.feedback;
drop policy if exists "admin : erreurs" on public.app_errors;
create policy "admin : avis"    on public.feedback   for select to authenticated using (public._is_admin());
create policy "admin : erreurs" on public.app_errors for select to authenticated using (public._is_admin());

-- Envoi d'un avis par un client connecté
create or replace function public.submit_feedback(p_kind text, p_rating int, p_message text, p_page text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public._uid(); v_id uuid;
begin
  if p_kind not in ('AVIS', 'PROBLEME', 'IDEE') then raise exception 'Type invalide'; end if;
  if p_rating is not null and (p_rating < 1 or p_rating > 5) then raise exception 'Note invalide'; end if;
  if p_kind <> 'AVIS' and length(trim(coalesce(p_message, ''))) < 5 then
    raise exception 'Décrivez votre demande en quelques mots';
  end if;
  -- Anti-abus : 10 envois maximum par heure et par client
  if (select count(*) from public.feedback where user_id = v_uid and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Trop d''envois, réessayez plus tard';
  end if;
  insert into public.feedback (user_id, kind, rating, message, page)
  values (v_uid, p_kind, p_rating, left(trim(coalesce(p_message, '')), 2000), left(p_page, 200))
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

-- Remontée d'un plantage (aussi avant connexion : l'utilisateur peut être anonyme)
create or replace function public.log_client_error(p_message text, p_stack text, p_page text, p_user_agent text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Anti-abus : au plus 200 erreurs enregistrées par heure, toutes sources confondues
  if (select count(*) from public.app_errors where created_at > now() - interval '1 hour') >= 200 then
    return;
  end if;
  insert into public.app_errors (user_id, message, stack, page, user_agent)
  values (auth.uid(), left(coalesce(p_message, '?'), 500), left(p_stack, 4000), left(p_page, 200), left(p_user_agent, 300));
end $$;

-- Un admin marque un avis comme traité (ou le rouvre)
create or replace function public.admin_set_feedback_status(p_id uuid, p_handled boolean)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_admin uuid := public._require_admin();
begin
  update public.feedback
     set status = case when p_handled then 'TRAITE' else 'NOUVEAU' end,
         handled_by = case when p_handled then v_admin end,
         handled_at = case when p_handled then now() end
   where id = p_id;
  if not found then raise exception 'Avis introuvable'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Statistiques du tableau de bord : + avis non traités et erreurs des dernières 24 h
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today timestamptz := date_trunc('day', now());
begin
  perform public._require_admin();
  return jsonb_build_object(
    'users',            (select count(*) from public.profiles where role = 'USER'),
    'verified',         (select count(*) from public.profiles where role = 'USER' and kyc_status = 'VERIFIED'),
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
                          where created_at >= v_today and status = 'SUCCESS'),
    'feedback_new',     (select count(*) from public.feedback where status = 'NOUVEAU'),
    'errors_24h',       (select count(*) from public.app_errors where created_at > now() - interval '24 hours')
  );
end $$;

revoke execute on function
  public.submit_feedback(text, int, text, text),
  public.admin_set_feedback_status(uuid, boolean)
from public, anon;
grant execute on function
  public.submit_feedback(text, int, text, text),
  public.admin_set_feedback_status(uuid, boolean)
to authenticated;

revoke execute on function public.log_client_error(text, text, text, text) from public;
grant execute on function public.log_client_error(text, text, text, text) to anon, authenticated;
