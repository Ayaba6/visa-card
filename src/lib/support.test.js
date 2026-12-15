import { describe, expect, it, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: { rpc: vi.fn() } }));
const { supportMessage, whatsappLink, SUPPORT_WHATSAPP } = await import('./support');

describe('support WhatsApp', () => {
  it('ouvre le bon numéro avec un message encodé', () => {
    const url = whatsappLink('Bonjour & merci');
    expect(url).toBe(`https://wa.me/${SUPPORT_WHATSAPP}?text=Bonjour%20%26%20merci`);
    expect(SUPPORT_WHATSAPP).toBe('22678008245');
  });

  it('pré-remplit la référence et le compte quand on les connaît', () => {
    const msg = supportMessage({ email: 'awa@mail.bf', reference: 'KP123' });
    expect(msg).toContain('Opération concernée : KP123');
    expect(msg).toContain('Mon compte : awa@mail.bf');
    expect(supportMessage()).not.toContain('Opération');
  });
});
