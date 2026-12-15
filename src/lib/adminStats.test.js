import { describe, expect, it } from 'vitest';
import { countBetween, dailyFlows, delta, periodStart, totals } from './adminStats';

const now = new Date(2026, 11, 15, 14, 0); // 15 déc. 2026, 14h
const at = (day, hour = 10) => new Date(2026, 11, day, hour).toISOString();
const tx = (over) => ({ type: 'DEPOSIT', status: 'SUCCESS', amount_fcfa: 1000, fee_fcfa: 0, created_at: at(15), ...over });

describe('dailyFlows', () => {
  it('range dépôts et retraits par jour, aujourd’hui inclus', () => {
    const rows = dailyFlows(
      [
        tx({ amount_fcfa: 5000, created_at: at(15) }),
        tx({ amount_fcfa: 2000, created_at: at(14) }),
        tx({ type: 'WITHDRAWAL', amount_fcfa: 1500, created_at: at(14) }),
        tx({ amount_fcfa: 9999, created_at: at(1) }), // hors période
        tx({ amount_fcfa: 7777, status: 'FAILED' }), // échoué : ignoré
      ],
      7,
      now,
    );
    expect(rows).toHaveLength(7);
    expect(rows[6]).toMatchObject({ deposits: 5000, withdrawals: 0 });
    expect(rows[5]).toMatchObject({ deposits: 2000, withdrawals: 1500 });
    expect(rows.reduce((s, r) => s + r.deposits, 0)).toBe(7000);
  });
});

describe('totals et delta', () => {
  it('cumule volumes, frais et cartes sur une plage', () => {
    const list = [
      tx({ amount_fcfa: 5000 }),
      tx({ type: 'WITHDRAWAL', amount_fcfa: 10000, fee_fcfa: 150 }),
      tx({ type: 'CARD_CREATION', amount_fcfa: 3000, fee_fcfa: 1000 }),
    ];
    const r = totals(list, periodStart(7, now), now);
    expect(r).toEqual({ deposits: 5000, withdrawals: 10000, fees: 1150, count: 3, cards: 1 });
  });

  it('ne calcule pas de % sans période de référence', () => {
    expect(delta(150, 100)).toBe(50);
    expect(delta(50, 100)).toBe(-50);
    expect(delta(10, 0)).toBeNull();
  });

  it('compte les inscriptions d’une plage', () => {
    expect(countBetween([at(15), at(14), at(1)], periodStart(7, now), now)).toBe(2);
  });
});
