import { describe, expect, it } from 'vitest';
import { computeSignature, verifySignature } from './signature';

const secret = 'whsec_test_secret';
const body = '{"id":"evt_1","type":"collection.succeeded"}';
const now = 1_800_000_000;

async function header(ts: number, b = body, s = secret) {
  return `t=${ts},v1=${await computeSignature(s, String(ts), b)}`;
}

describe('signature des webhooks Monerails', () => {
  it('accepte une signature valide et récente', async () => {
    expect(await verifySignature(body, await header(now), secret, now)).toBe(true);
  });

  it('accepte la nouvelle signature pendant une rotation de secret', async () => {
    const h = `t=${now},v1=${'0'.repeat(64)},v1=${await computeSignature(secret, String(now), body)}`;
    expect(await verifySignature(body, h, secret, now)).toBe(true);
  });

  it('refuse un corps modifié', async () => {
    expect(await verifySignature(body.replace('succeeded', 'failed'), await header(now), secret, now)).toBe(false);
  });

  it('refuse un mauvais secret', async () => {
    expect(await verifySignature(body, await header(now, body, 'whsec_autre'), secret, now)).toBe(false);
  });

  it('refuse une signature de plus de 5 minutes', async () => {
    expect(await verifySignature(body, await header(now - 301), secret, now)).toBe(false);
  });

  it('refuse un en-tête absent ou malformé', async () => {
    expect(await verifySignature(body, null, secret, now)).toBe(false);
    expect(await verifySignature(body, 'v1=abc', secret, now)).toBe(false);
  });
});
