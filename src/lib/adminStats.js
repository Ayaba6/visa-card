/** Agrégats du tableau de bord admin, calculés à partir des transactions (fonctions pures, testées). */

const DAY = 864e5;

/** Minuit (heure locale) du jour de `d`. */
export const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

/** Début de la période de `days` jours se terminant aujourd'hui (inclus). */
export const periodStart = (days, now = new Date()) => new Date(startOfDay(now).getTime() - (days - 1) * DAY);

const ok = (t) => t.status === 'SUCCESS';

/** Une ligne par jour : dépôts et retraits réussis (FCFA), de la date la plus ancienne à aujourd'hui. */
export function dailyFlows(txs, days, now = new Date()) {
  const start = periodStart(days, now);
  const rows = Array.from({ length: days }, (_, i) => ({ date: new Date(start.getTime() + i * DAY), deposits: 0, withdrawals: 0 }));
  for (const t of txs) {
    if (!ok(t)) continue;
    const i = Math.floor((startOfDay(t.created_at) - start) / DAY);
    if (i < 0 || i >= days) continue;
    if (t.type === 'DEPOSIT') rows[i].deposits += Number(t.amount_fcfa) || 0;
    if (t.type === 'WITHDRAWAL') rows[i].withdrawals += Number(t.amount_fcfa) || 0;
  }
  return rows;
}

/** Totaux d'une plage [from, to[ : volumes, frais, nombre d'opérations et de cartes créées. */
export function totals(txs, from, to) {
  const r = { deposits: 0, withdrawals: 0, fees: 0, count: 0, cards: 0 };
  for (const t of txs) {
    const d = new Date(t.created_at);
    if (d < from || d >= to || !ok(t)) continue;
    r.count += 1;
    r.fees += Number(t.fee_fcfa) || 0;
    if (t.type === 'DEPOSIT') r.deposits += Number(t.amount_fcfa) || 0;
    if (t.type === 'WITHDRAWAL') r.withdrawals += Number(t.amount_fcfa) || 0;
    if (t.type === 'CARD_CREATION') r.cards += 1;
  }
  return r;
}

/** Évolution en % entre deux valeurs ; null quand la période précédente est vide (pas de % trompeur). */
export const delta = (current, previous) => (previous ? ((current - previous) / previous) * 100 : null);

/** Compte les dates (ex. inscriptions) dans [from, to[. */
export const countBetween = (dates, from, to) => dates.filter((d) => new Date(d) >= from && new Date(d) < to).length;
