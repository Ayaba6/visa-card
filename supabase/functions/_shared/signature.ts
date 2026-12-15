// Vérification de la signature des webhooks Monerails (algorithme documenté sur docs.monerails.com/webhooks) :
// en-tête « Monerail-Signature: t=<secondes>,v1=<hex>[,v1=<hex>] »,
// signature = HMAC-SHA256( t + "." + corps brut, secret complet « whsec_… » ), en hexadécimal.
// Fonction pure (Web Crypto), utilisable dans Deno comme dans les tests Node.

const TOLERANCE_SECONDS = 300;

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Comparaison en temps constant, pour ne pas révéler la signature attendue. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function computeSignature(secret: string, timestamp: string, rawBody: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(`${timestamp}.${rawBody}`)));
}

export async function verifySignature(
  rawBody: string,
  header: string | null,
  secret: string,
  now: number = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  let ts = '';
  const signatures: string[] = [];
  for (const item of (header || '').split(',')) {
    const i = item.indexOf('=');
    if (i <= 0) continue;
    const k = item.slice(0, i).trim();
    const v = item.slice(i + 1).trim().toLowerCase();
    if (k === 't') ts = v;
    if (k === 'v1') signatures.push(v);
  }
  if (!/^\d+$/.test(ts) || !signatures.length || !secret) return false;
  if (Math.abs(now - Number(ts)) > TOLERANCE_SECONDS) return false;

  const expected = await computeSignature(secret, ts, rawBody);
  return signatures.some((sig) => safeEqual(sig, expected));
}
