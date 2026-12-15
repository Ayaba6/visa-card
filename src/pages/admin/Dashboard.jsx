import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Users,
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  BadgeCheck,
  CreditCard,
  Wallet,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fcfa, usd } from '../../lib/format';
import { countBetween, dailyFlows, delta, periodStart, totals } from '../../lib/adminStats';
import { Chips, Spinner } from '../../components/ui';
import { Panel } from './AdminLayout';
import { TxTable } from './Transactions';
import FlowChart from './FlowChart';

const PERIODS = [
  { key: 7, label: '7 jours' },
  { key: 30, label: '30 jours' },
];

const DAY = 864e5;

function Delta({ value }) {
  if (value == null) return <span className="text-xs text-slate-400">Pas de période de comparaison</span>;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-xs">
      <span className={`inline-flex items-center gap-1 font-bold whitespace-nowrap ${up ? 'text-emerald-700' : 'text-rose-600'}`}>
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        {up ? '+' : ''}
        {Math.round(value)}&nbsp;%
      </span>
      <span className="text-slate-400 whitespace-nowrap">vs période précédente</span>
    </span>
  );
}

/** Indicateur principal : titre, grande valeur, évolution. */
function Kpi({ icon: Icon, label, value, change, sub }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] min-w-0">
      <div className="flex items-center gap-2 text-[13px] sm:text-sm font-semibold text-slate-500">
        <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4" aria-hidden="true" />
        </span>
        <span className="truncate">{label}</span>
      </div>
      <p className="text-lg sm:text-[26px] leading-tight font-extrabold text-slate-900 tabular-nums mt-3 sm:mt-4 truncate">{value}</p>
      <div className="mt-1.5 min-h-[18px]">{change !== undefined ? <Delta value={change} /> : <span className="text-xs text-slate-400">{sub}</span>}</div>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value, tone = 'slate', to }) {
  const tones = { slate: 'text-slate-600 bg-slate-50', amber: 'text-amber-700 bg-amber-50', rose: 'text-rose-600 bg-rose-50' };
  const body = (
    <div className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50/60 transition">
      <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${tones[tone]}`}>
        <Icon className="w-4 h-4" aria-hidden="true" />
      </span>
      <span className="flex-1 text-sm text-slate-600">{label}</span>
      <span className="text-sm font-bold text-slate-900 tabular-nums">{value}</span>
      {to && <ChevronRight className="w-4 h-4 text-slate-300" />}
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

export default function Dashboard() {
  const { stats: s } = useOutletContext();
  const [days, setDays] = useState(7);

  // On charge 2 périodes pour comparer la période actuelle à la précédente.
  // shortcut: agrégation côté navigateur (≤ 2000 opérations) ; passer à une fonction SQL quand le volume grandit.
  const since = useMemo(() => periodStart(days * 2).toISOString(), [days]);
  const txs = useLoad(() => adminApi.transactions({ since, limit: 2000 }), [since]);
  const signups = useLoad(() => adminApi.signupsSince(since), [since]);
  const recent = useLoad(() => adminApi.transactions({ limit: 8 }), []);
  const pendingKyc = useLoad(() => adminApi.kycList('PENDING'), []);

  const view = useMemo(() => {
    if (!txs.data) return null;
    const now = new Date(Date.now() + 1000);
    const cur = periodStart(days);
    const prev = new Date(cur.getTime() - days * DAY);
    const c = totals(txs.data, cur, now);
    const p = totals(txs.data, prev, cur);
    const dates = (signups.data || []).map((x) => x.created_at);
    const su = { cur: countBetween(dates, cur, now), prev: countBetween(dates, prev, cur) };
    return { c, p, su, rows: dailyFlows(txs.data, days) };
  }, [txs.data, signups.data, days]);

  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-sm text-slate-500 first-letter:uppercase">{today}</p>
          {/* Sur mobile, le titre est déjà dans la barre du haut */}
          <h1 className="hidden lg:block text-[28px] font-extrabold text-slate-900 tracking-tight">Tableau de bord</h1>
        </div>
        <Chips options={PERIODS} value={days} onChange={setDays} />
      </div>

      {!view ? (
        <div className="flex justify-center py-24">
          <Spinner />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            <Kpi icon={ArrowDownLeft} label="Dépôts" value={fcfa(view.c.deposits)} change={delta(view.c.deposits, view.p.deposits)} />
            <Kpi icon={ArrowUpRight} label="Retraits" value={fcfa(view.c.withdrawals)} change={delta(view.c.withdrawals, view.p.withdrawals)} />
            <Kpi icon={Coins} label="Frais encaissés" value={fcfa(view.c.fees)} change={delta(view.c.fees, view.p.fees)} />
            <Kpi icon={Users} label="Nouveaux clients" value={view.su.cur} change={delta(view.su.cur, view.su.prev)} />
          </div>

          <div className="grid lg:grid-cols-3 gap-6 mt-6 items-start">
            <Panel title="Flux Mobile Money" className="lg:col-span-2">
              <div className="p-5">
                <FlowChart rows={view.rows} />
              </div>
            </Panel>

            <div className="space-y-6">
              <Panel
                title="À traiter"
                right={
                  pendingKyc.data?.length > 0 && (
                    <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full">{pendingKyc.data.length}</span>
                  )
                }
              >
                {pendingKyc.loading ? (
                  <div className="flex justify-center py-6">
                    <Spinner className="w-5 h-5" />
                  </div>
                ) : pendingKyc.data?.length ? (
                  <ul className="divide-y divide-slate-50">
                    {pendingKyc.data.slice(0, 4).map((k) => (
                      <li key={k.id}>
                        <Link to="/admin/kyc" className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/60">
                          <BadgeCheck className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm font-semibold text-slate-900 truncate">{k.profile?.full_name || 'Sans nom'}</span>
                            <span className="block text-xs text-slate-400">Vérification d’identité</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-slate-300" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="flex items-center gap-2 px-5 py-5 text-sm text-slate-500">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Rien en attente
                  </p>
                )}
              </Panel>

              <Panel title="En un coup d’œil">
                {s ? (
                  <div className="divide-y divide-slate-50">
                    <MiniStat icon={Wallet} label="Soldes clients" value={fcfa(s.balance_fcfa)} />
                    <MiniStat icon={CreditCard} label="Cartes actives" value={`${s.active_cards} · ${usd(s.cards_usd)}`} />
                    <MiniStat icon={Users} label="Clients vérifiés" value={`${s.verified} / ${s.users}`} to="/admin/users" />
                    <MiniStat icon={ShieldAlert} label="Comptes suspendus" value={s.suspended} tone={s.suspended ? 'rose' : 'slate'} />
                  </div>
                ) : (
                  <div className="flex justify-center py-6">
                    <Spinner className="w-5 h-5" />
                  </div>
                )}
              </Panel>
            </div>
          </div>

          <Panel
            title="Dernières opérations"
            className="mt-6"
            right={
              <Link to="/admin/transactions" className="text-sm font-semibold text-emerald-700 hover:underline">
                Tout voir
              </Link>
            }
          >
            <TxTable rows={recent.data} loading={recent.loading} />
          </Panel>
        </>
      )}
    </>
  );
}
