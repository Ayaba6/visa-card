// Fonction serveur « payments » : dépôts et retraits Mobile Money réels via Monerails.
// Appelée depuis l'app avec la session du client (supabase.functions.invoke).
// La clé Monerails et la clé service_role ne quittent jamais le serveur.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { monerails, MonerailsError, OPERATOR_CODES, toBurkinaPhone } from '../_shared/monerails.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

type Collection = { id: string; status: string; next_action: unknown; failure_message: string | null };
type Payout = { id: string; status: string; failure_message: string | null };

/** Appelle une fonction SQL réservée au serveur ; renvoie ses données ou lève son message d'erreur. */
async function sql<T = Record<string, unknown>>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

async function ownTransaction(userId: string, txId: string) {
  const { data } = await admin.from('transactions').select('*').eq('id', txId).eq('user_id', userId).maybeSingle();
  if (!data) throw new Error('Opération introuvable');
  return data;
}

/** Applique l'état d'un encaissement Monerails à notre dépôt (idempotent côté SQL). */
async function syncDeposit(txId: string, c: Collection) {
  if (c.status === 'succeeded') await sql('mr_complete_deposit', { p_tx: txId, p_success: true });
  if (c.status === 'failed' || c.status === 'expired') {
    await sql('mr_complete_deposit', { p_tx: txId, p_success: false, p_reason: c.failure_message ?? c.status });
  }
}

async function deposit(userId: string, b: Record<string, unknown>) {
  const amount = Math.round(Number(b.amount));
  const operator = String(b.operator);
  const started = await sql<{ transaction_id: string; customer_name: string }>('mr_start_deposit', {
    p_user: userId,
    p_amount: amount,
    p_operator: operator,
    p_phone: String(b.phone),
  });
  const txId = started.transaction_id;

  try {
    const { data: c } = await monerails<Collection>('/collections', {
      method: 'POST',
      idempotencyKey: `deposit-${txId}`,
      body: {
        amount,
        currency: 'XOF',
        country: 'BF',
        phone: toBurkinaPhone(String(b.phone)),
        operator: OPERATOR_CODES[operator],
        customer: { name: started.customer_name.slice(0, 80) },
        description: 'Dépôt Kodapay',
        client_reference: txId,
      },
    });
    await sql('mr_attach_ref', { p_tx: txId, p_ref: c.id });
    await syncDeposit(txId, c);
    return json({ transaction_id: txId, status: c.status, next_action: c.next_action });
  } catch (err) {
    if (err instanceof MonerailsError && !err.retryable) {
      // Refus définitif (numéro, opérateur, montant…) : le dépôt est marqué échoué, rien n'a été débité
      await sql('mr_complete_deposit', { p_tx: txId, p_success: false, p_reason: err.message });
      return json({ error: err.message, transaction_id: txId }, 400);
    }
    // Issue inconnue : le dépôt reste en attente, le webhook ou « refresh » tranchera
    return json({ transaction_id: txId, status: 'processing', next_action: null });
  }
}

async function depositOtp(userId: string, b: Record<string, unknown>) {
  const tx = await ownTransaction(userId, String(b.transaction_id));
  if (!tx.provider_ref || tx.status !== 'PENDING') throw new Error('Ce dépôt n’attend pas de code');
  const otp = String(b.otp || '').replace(/\D/g, '');
  if (otp.length < 4 || otp.length > 8) throw new Error('Code invalide');
  const { data: c } = await monerails<Collection>(`/collections/${tx.provider_ref}/authorize`, {
    method: 'POST',
    body: { otp },
  });
  await syncDeposit(tx.id, c);
  return json({ transaction_id: tx.id, status: c.status, next_action: c.next_action });
}

/** Relit l'état chez Monerails : filet de sécurité si un webhook tarde. */
async function refresh(userId: string, b: Record<string, unknown>) {
  const tx = await ownTransaction(userId, String(b.transaction_id));
  if (tx.status !== 'PENDING' || !tx.provider_ref || tx.provider_ref.startsWith('pending:')) {
    return json({ transaction_id: tx.id, status: tx.status.toLowerCase() });
  }
  if (tx.type === 'DEPOSIT') {
    const { data: c } = await monerails<Collection>(`/collections/${tx.provider_ref}`);
    await syncDeposit(tx.id, c);
    return json({ transaction_id: tx.id, status: c.status, next_action: c.next_action });
  }
  const { data: p } = await monerails<Payout>(`/payouts/${tx.provider_ref}`);
  await syncWithdraw(tx.id, p);
  return json({ transaction_id: tx.id, status: p.status });
}

async function syncWithdraw(txId: string, p: Payout) {
  if (p.status === 'succeeded') await sql('mr_complete_withdraw', { p_tx: txId, p_success: true });
  if (p.status === 'failed') {
    await sql('mr_complete_withdraw', { p_tx: txId, p_success: false, p_reason: p.failure_message ?? 'failed' });
  }
}

async function withdraw(userId: string, b: Record<string, unknown>) {
  const amount = Math.round(Number(b.amount));
  const operator = String(b.operator);
  const started = await sql<{ transaction_id?: string; customer_name?: string; error?: string }>('mr_start_withdraw', {
    p_user: userId,
    p_amount: amount,
    p_operator: operator,
    p_phone: String(b.phone),
    p_pin: String(b.pin ?? ''),
  });
  if (started.error) return json({ error: started.error }, 400); // mauvais PIN : rien n'a été débité
  const txId = started.transaction_id!;

  try {
    const { data: p } = await monerails<Payout>('/payouts', {
      method: 'POST',
      idempotencyKey: `withdraw-${txId}`,
      body: {
        amount,
        currency: 'XOF',
        recipient: {
          type: 'mobile_money',
          name: started.customer_name!.slice(0, 80),
          phone: toBurkinaPhone(String(b.phone)),
          operator: OPERATOR_CODES[operator],
          country: 'BF',
        },
        description: 'Retrait Kodapay',
        client_reference: txId,
      },
    });
    await sql('mr_set_withdraw_ref', { p_tx: txId, p_ref: p.id });
    await syncWithdraw(txId, p);
    return json({ transaction_id: txId, status: p.status });
  } catch (err) {
    if (err instanceof MonerailsError && !err.retryable) {
      // Refus définitif : on rembourse immédiatement le client
      await sql('mr_complete_withdraw', { p_tx: txId, p_success: false, p_reason: err.message });
      return json({ error: err.message, transaction_id: txId }, 400);
    }
    // Issue inconnue : on garde l'argent réservé, le webhook confirmera ou remboursera
    return json({ transaction_id: txId, status: 'processing' });
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405);

  // Le client est identifié par sa session Supabase : jamais par un identifiant envoyé dans le corps
  const userClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  });
  const { data: auth } = await userClient.auth.getUser();
  if (!auth.user) return json({ error: 'Session expirée, reconnectez-vous' }, 401);

  try {
    const body = await req.json();
    switch (body.action) {
      case 'deposit':
        return await deposit(auth.user.id, body);
      case 'deposit_otp':
        return await depositOtp(auth.user.id, body);
      case 'refresh':
        return await refresh(auth.user.id, body);
      case 'withdraw':
        return await withdraw(auth.user.id, body);
      default:
        return json({ error: 'Action inconnue' }, 400);
    }
  } catch (err) {
    console.error('payments', err);
    return json({ error: (err as Error).message || 'Erreur serveur' }, err instanceof MonerailsError ? 502 : 400);
  }
});
