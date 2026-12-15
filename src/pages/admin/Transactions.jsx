import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { describeTx } from '../../lib/transactions';
import { fcfa, shortDate, time } from '../../lib/format';
import { Field, Spinner } from '../../components/ui';
import { Badge, PageTitle, Panel } from './AdminLayout';

const TYPES = [
  ['', 'Tous les types'],
  ['DEPOSIT', 'Dépôts'],
  ['WITHDRAWAL', 'Retraits'],
  ['TRANSFER_OUT', 'Transferts'],
  ['CARD_CREATION', 'Créations de carte'],
  ['CARD_FUNDING', 'Recharges de carte'],
  ['CARD_UNLOAD', 'Retraits de carte'],
  ['CARD_PAYMENT', 'Paiements par carte'],
];

/** Tableau d'opérations réutilisé dans le tableau de bord et la fiche utilisateur. */
export function TxTable({ rows, loading, showUser = true }) {
  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }
  if (!rows?.length) return <p className="text-sm text-slate-400 text-center py-10">Aucune opération</p>;

  return (
    <>
      {/* Mobile : une carte par opération */}
      <ul className="md:hidden divide-y divide-slate-50">
        {rows.map((tx) => {
          const d = describeTx(tx);
          return (
            <li key={tx.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900 truncate">{d.title}</span>
                  <span className="block text-xs text-slate-400">
                    {shortDate(tx.created_at)} · {time(tx.created_at)} · <span className="font-mono">{tx.reference}</span>
                  </span>
                </span>
                <span className={`text-sm font-bold tabular-nums whitespace-nowrap ${d.tone === 'credit' ? 'text-emerald-600' : 'text-slate-900'}`}>
                  {d.sign}
                  {d.amount}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <Badge value={tx.status} />
                {Number(tx.fee_fcfa) > 0 && <span className="text-xs text-slate-400">Frais {fcfa(tx.fee_fcfa)}</span>}
                {showUser && (
                  <Link to={`/admin/users/${tx.user_id}`} className="ml-auto text-xs font-semibold text-emerald-700">
                    Voir le client
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="hidden md:block overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100">
            <th className="font-semibold px-5 py-3">Date</th>
            <th className="font-semibold px-5 py-3">Opération</th>
            {showUser && <th className="font-semibold px-5 py-3">Client</th>}
            <th className="font-semibold px-5 py-3 text-right">Montant</th>
            <th className="font-semibold px-5 py-3 text-right">Frais</th>
            <th className="font-semibold px-5 py-3">Statut</th>
            <th className="font-semibold px-5 py-3">Référence</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {rows.map((tx) => {
            const d = describeTx(tx);
            return (
              <tr key={tx.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3 whitespace-nowrap text-slate-500">
                  {shortDate(tx.created_at)} · {time(tx.created_at)}
                </td>
                <td className="px-5 py-3">
                  <span className="font-semibold text-slate-900">{d.title}</span>
                  {tx.description && tx.description !== d.title && (
                    <span className="block text-xs text-slate-400 truncate max-w-[260px]">{tx.description}</span>
                  )}
                </td>
                {showUser && (
                  <td className="px-5 py-3">
                    <Link to={`/admin/users/${tx.user_id}`} className="text-emerald-700 font-semibold hover:underline">
                      Voir
                    </Link>
                  </td>
                )}
                <td
                  className={`px-5 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                    d.tone === 'credit' ? 'text-emerald-600' : 'text-slate-900'
                  }`}
                >
                  {d.sign}
                  {d.amount}
                </td>
                <td className="px-5 py-3 text-right tabular-nums text-slate-500 whitespace-nowrap">
                  {Number(tx.fee_fcfa) ? fcfa(tx.fee_fcfa) : '—'}
                </td>
                <td className="px-5 py-3">
                  <Badge value={tx.status} />
                </td>
                <td className="px-5 py-3 font-mono text-xs text-slate-500">{tx.reference}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </>
  );
}

export default function Transactions() {
  const [type, setType] = useState('');
  const [reference, setReference] = useState('');
  const { data, loading } = useLoad(() => adminApi.transactions({ type, reference }), [type, reference]);

  return (
    <>
      <PageTitle
        title="Transactions"
        subtitle="Les 100 dernières opérations, tous clients confondus"
        right={
          <div className="flex flex-wrap gap-3">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              aria-label="Type d’opération"
              className="h-[52px] px-4 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700"
            >
              {TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <Field
              icon={Search}
              placeholder="Référence (KP…)"
              aria-label="Rechercher une référence"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="w-56"
            />
          </div>
        }
      />
      <Panel>
        <TxTable rows={data} loading={loading} />
      </Panel>
    </>
  );
}
