import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fcfa, shortDate } from '../../lib/format';
import { Field, Spinner } from '../../components/ui';
import { Badge, PageTitle, Panel } from './AdminLayout';

export default function Users() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { data, loading } = useLoad(() => adminApi.users(search), [search]);

  return (
    <>
      <PageTitle
        title="Utilisateurs"
        subtitle="Recherche par nom, téléphone ou email"
        right={
          <Field
            icon={Search}
            placeholder="Rechercher…"
            aria-label="Rechercher un utilisateur"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72"
          />
        }
      />
      <Panel>
        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : !data?.length ? (
          <p className="text-sm text-slate-400 text-center py-10">Aucun utilisateur trouvé</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="font-semibold px-5 py-3">Client</th>
                  <th className="font-semibold px-5 py-3">Téléphone</th>
                  <th className="font-semibold px-5 py-3 text-right">Solde</th>
                  <th className="font-semibold px-5 py-3">Identité</th>
                  <th className="font-semibold px-5 py-3">Compte</th>
                  <th className="font-semibold px-5 py-3">Inscrit le</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {data.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => navigate(`/admin/users/${u.id}`)}
                    className="cursor-pointer hover:bg-slate-50/60"
                  >
                    <td className="px-5 py-3">
                      <span className="font-semibold text-slate-900">{u.full_name || 'Sans nom'}</span>
                      {u.role === 'ADMIN' && <span className="ml-2 text-[10px] font-bold text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded">ADMIN</span>}
                      <span className="block text-xs text-slate-400">{u.email}</span>
                    </td>
                    <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{u.phone || '—'}</td>
                    <td className="px-5 py-3 text-right font-bold tabular-nums whitespace-nowrap">{fcfa(u.balance_fcfa)}</td>
                    <td className="px-5 py-3">
                      <Badge value={u.kyc_status} />
                    </td>
                    <td className="px-5 py-3">
                      <Badge value={u.status} />
                    </td>
                    <td className="px-5 py-3 text-slate-500 whitespace-nowrap">{shortDate(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
