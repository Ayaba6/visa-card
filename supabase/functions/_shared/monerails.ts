// Client minimal de l'API Monerails (https://docs.monerails.com).
// Le mode test ou production dépend uniquement de la clé (mr_test_… / mr_live_…).

const BASE_URL = 'https://api.monerails.com/v1';

/** Codes opérateurs Monerails pour le Burkina Faso (XOF, pays BF). */
export const OPERATOR_CODES: Record<string, string> = {
  'Orange Money': 'ORANGE',
  'Moov Money': 'MOOV',
  Wave: 'WAVE',
};

/** « 70 12 34 56 », « +22670123456 »… → « 22670123456 » (format international attendu par Monerails). */
export function toBurkinaPhone(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const local = digits.slice(-8);
  if (local.length !== 8) throw new Error('Numéro de téléphone invalide');
  return `226${local}`;
}

export class MonerailsError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
  /** 5xx, 409, 429 ou réseau : l'issue est inconnue, on peut réessayer avec la même clé d'idempotence. */
  get retryable() {
    return this.status === 0 || this.status === 409 || this.status === 429 || this.status >= 500;
  }
}

export async function monerails<T = Record<string, unknown>>(
  path: string,
  { method = 'GET', body, idempotencyKey }: { method?: string; body?: unknown; idempotencyKey?: string } = {},
): Promise<{ status: number; data: T }> {
  const key = Deno.env.get('MONERAILS_API_KEY');
  if (!key) throw new MonerailsError(500, 'config', 'Clé Monerails absente côté serveur');

  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
    'Accept-Language': 'fr',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (err) {
    throw new MonerailsError(0, 'network', `Monerails injoignable : ${(err as Error).message}`);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string } }).error || {};
    throw new MonerailsError(res.status, e.code || 'unknown', e.message || `Erreur Monerails ${res.status}`);
  }
  return { status: res.status, data: data as T };
}
