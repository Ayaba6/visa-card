// Fonction serveur « monerails-webhook » : reçoit les événements signés de Monerails.
// À déployer SANS vérification JWT (Monerails n'a pas de session Supabase) : la sécurité
// repose sur la signature HMAC vérifiée ci-dessous.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { verifySignature } from '../_shared/signature.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

type Event = {
  id: string;
  type: string;
  data: { object: { client_reference?: string | null; failure_message?: string | null; status?: string } };
};

async function call(fn: string, args: Record<string, unknown>) {
  const { error } = await admin.rpc(fn, args);
  if (error) throw new Error(`${fn} : ${error.message}`);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Méthode non autorisée', { status: 405 });

  // Corps BRUT : la signature porte sur les octets reçus, pas sur un JSON re-sérialisé
  const raw = await req.text();
  const ok = await verifySignature(raw, req.headers.get('Monerail-Signature'), Deno.env.get('MONERAILS_WEBHOOK_SECRET') ?? '');
  if (!ok) return new Response('Signature invalide', { status: 400 });

  const event = JSON.parse(raw) as Event;
  const obj = event.data?.object ?? {};
  // client_reference = identifiant (UUID) de notre transaction ; autre chose = opération hors Kodapay, ignorée
  const ref = /^[0-9a-f-]{36}$/i.test(obj.client_reference ?? '') ? obj.client_reference : null;

  try {
    switch (event.type) {
      case 'collection.succeeded':
        if (ref) await call('mr_complete_deposit', { p_tx: ref, p_success: true });
        break;
      case 'collection.failed':
      case 'collection.expired':
        if (ref) await call('mr_complete_deposit', { p_tx: ref, p_success: false, p_reason: obj.failure_message ?? event.type });
        break;
      case 'payout.succeeded':
        if (ref) await call('mr_complete_withdraw', { p_tx: ref, p_success: true });
        break;
      case 'payout.failed':
        if (ref) await call('mr_complete_withdraw', { p_tx: ref, p_success: false, p_reason: obj.failure_message ?? 'failed' });
        break;
      default:
        // Événements des cartes : traités en phase 2
        break;
    }
    // Les fonctions SQL sont idempotentes ; l'enregistrement sert de journal des événements reçus
    await admin.rpc('mr_record_event', { p_id: event.id, p_type: event.type });
    return new Response('ok', { status: 200 });
  } catch (err) {
    // 500 : Monerails réessaiera (1 min, 5 min, 30 min…)
    console.error('webhook', event.type, event.id, err);
    return new Response('Erreur de traitement', { status: 500 });
  }
});
