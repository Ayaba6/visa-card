-- =====================================================================
--  KODAPAY — Nettoyage ponctuel du compte administrateur
-- ---------------------------------------------------------------------
--  ⚠️  SUPPRIME DÉFINITIVEMENT les cartes, opérations et notifications
--  du compte indiqué ci-dessous, et remet son solde à 0.
--  À exécuter une seule fois dans Supabase > SQL Editor.
--  Vérifiez l'email avant de lancer.
-- =====================================================================

do $$
declare
  v_email text := 'admin@kodapay.com';
  v_id    uuid;
  v_cards int;
  v_tx    int;
begin
  select id into v_id from public.profiles where email = v_email and role = 'ADMIN';
  if v_id is null then
    raise exception 'Aucun compte ADMIN avec l''email %', v_email;
  end if;

  delete from public.transactions where user_id = v_id;
  get diagnostics v_tx = row_count;
  delete from public.cards where user_id = v_id;          -- card_secrets supprimés en cascade
  get diagnostics v_cards = row_count;
  delete from public.notifications where user_id = v_id;
  update public.profiles set balance_fcfa = 0 where id = v_id;

  raise notice 'Compte % nettoyé : % carte(s) et % opération(s) supprimées', v_email, v_cards, v_tx;
end $$;
