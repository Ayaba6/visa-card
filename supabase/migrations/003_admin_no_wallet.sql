-- =====================================================================
--  KODAPAY — Migration 003 : un administrateur n'a ni carte ni portefeuille
-- ---------------------------------------------------------------------
--  À exécuter dans Supabase > SQL Editor. Non destructif.
--  Les comptes ADMIN ne peuvent plus créer de carte, déposer, retirer
--  ni transférer : ils gèrent la plateforme, ils ne l'utilisent pas.
-- =====================================================================

-- Création de carte : le trigger existant refuse aussi les comptes ADMIN
create or replace function public._check_card_kyc() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select role from public.profiles where id = new.user_id) = 'ADMIN' then
    raise exception 'Un compte administrateur ne peut pas avoir de carte';
  end if;
  if (select kyc_required_for_cards from public.app_settings where id = 1)
     and (select kyc_status from public.profiles where id = new.user_id) <> 'VERIFIED' then
    raise exception 'Vérifiez votre identité pour créer une carte';
  end if;
  return new;
end $$;

-- Mouvements du portefeuille : refusés aux comptes ADMIN. Chaque opération écrit une ligne
-- dans transactions dans la même transaction SQL : bloquer l'insertion annule toute l'opération.
create or replace function public._block_admin_wallet() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.type in ('DEPOSIT', 'WITHDRAWAL', 'TRANSFER_OUT', 'CARD_FUNDING', 'CARD_PAYMENT')
     and (select role from public.profiles where id = new.user_id) = 'ADMIN' then
    raise exception 'Un compte administrateur ne peut pas effectuer d''opérations clients';
  end if;
  return new;
end $$;

revoke execute on function public._block_admin_wallet() from public, anon, authenticated;

drop trigger if exists transactions_block_admin on public.transactions;
create trigger transactions_block_admin before insert on public.transactions
  for each row execute function public._block_admin_wallet();
