import { Link } from 'react-router-dom';
import { Users, BadgeCheck, Wallet, CreditCard, ArrowDownLeft, ArrowUpRight, Coins, ShieldAlert } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fcfa, usd } from '../../lib/format';
import { Spinner } from '../../components/ui';
import { PageTitle, Panel } from './AdminLayout';
import { TxTable } from './Transactions';

function Stat({ icon: Icon, label, value, sub, to, tone = 'emerald' }) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    sky: 'bg-sky-50 text-sky-700',
  };
  const body = (
    <div className="bg-white rounded-2xl border border-slate-100 p-5 h-full hover:border-slate-200 transition">
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${tones[tone]}`}>
        <Icon className="w-5 h-5" />
      </span>
      <p className="text-sm text-slate-500 mt-4">{label}</p>
      <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

export default function Dashboard() {
  const { data: s, loading } = useLoad(() => adminApi.stats(), []);
  const txs = useLoad(() => adminApi.transactions({ limit: 10 }), []);

  if (loading || !s) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    );
  }

  return (
    <>
      <PageTitle title="Tableau de bord" subtitle="Vue d’ensemble de Kodapay en temps réel" />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat icon={Users} label="Utilisateurs" value={s.users} sub={`${s.verified} vérifiés`} to="/admin/users" />
        <Stat
          icon={BadgeCheck}
          label="Vérifications en attente"
          value={s.pending_kyc}
          sub="À traiter"
          to="/admin/kyc"
          tone={s.pending_kyc > 0 ? 'amber' : 'emerald'}
        />
        <Stat icon={Wallet} label="Soldes clients" value={fcfa(s.balance_fcfa)} sub="Total des portefeuilles" tone="sky" />
        <Stat icon={CreditCard} label="Cartes actives" value={s.active_cards} sub={`${usd(s.cards_usd)} chargés`} tone="sky" />
        <Stat icon={ArrowDownLeft} label="Dépôts aujourd’hui" value={fcfa(s.deposits_today)} />
        <Stat icon={ArrowUpRight} label="Retraits aujourd’hui" value={fcfa(s.withdrawals_today)} />
        <Stat icon={Coins} label="Frais encaissés aujourd’hui" value={fcfa(s.fees_today)} sub={`${s.tx_today} opérations`} />
        <Stat icon={ShieldAlert} label="Comptes suspendus" value={s.suspended} tone={s.suspended > 0 ? 'rose' : 'emerald'} />
      </div>

      <Panel
        title="Dernières opérations"
        className="mt-6"
        right={
          <Link to="/admin/transactions" className="text-sm font-semibold text-emerald-700">
            Tout voir
          </Link>
        }
      >
        <TxTable rows={txs.data} loading={txs.loading} />
      </Panel>
    </>
  );
}
