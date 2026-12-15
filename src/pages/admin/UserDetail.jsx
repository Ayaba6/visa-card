import { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fcfa, fullDate, usd } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/Overlays';
import { Button, Spinner } from '../../components/ui';
import { Badge, Panel, ReasonDialog } from './AdminLayout';
import { TxTable } from './Transactions';

function Info({ label, children }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="text-sm font-semibold text-slate-900 mt-0.5 break-all">{children}</p>
    </div>
  );
}

export default function UserDetail() {
  const { id } = useParams();
  const { refreshStats } = useOutletContext();
  const { user: me } = useAuth();
  const toast = useToast();
  const profile = useLoad(() => adminApi.user(id), [id]);
  const cards = useLoad(() => adminApi.userCards(id), [id]);
  const kyc = useLoad(() => adminApi.userKyc(id), [id]);
  const txs = useLoad(() => adminApi.transactions({ userId: id }), [id]);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (profile.loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    );
  }
  const u = profile.data;
  if (!u) return <p className="text-slate-500">Utilisateur introuvable.</p>;

  const suspended = u.status === 'SUSPENDED';
  const refresh = () => Promise.all([profile.reload(), cards.reload(), refreshStats()]);

  const reactivate = async () => {
    setBusy(true);
    try {
      await adminApi.setUserStatus(u.id, false);
      await refresh();
      toast.success('Compte réactivé');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Link to="/admin/users" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800 mb-4">
        <ArrowLeft className="w-4 h-4" /> Utilisateurs
      </Link>

      <Panel className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">{u.full_name || 'Sans nom'}</h1>
            <div className="flex gap-2 mt-2">
              <Badge value={u.kyc_status} />
              <Badge value={u.status} />
            </div>
          </div>
          {u.id !== me?.id &&
            (suspended ? (
              <Button variant="outline" loading={busy} onClick={reactivate}>
                <CheckCircle2 className="w-4 h-4" /> Réactiver le compte
              </Button>
            ) : (
              <Button variant="danger" onClick={() => setSuspendOpen(true)}>
                <Ban className="w-4 h-4" /> Suspendre le compte
              </Button>
            ))}
        </div>

        {suspended && u.suspension_reason && (
          <p className="mt-4 text-sm bg-rose-50 text-rose-700 rounded-xl px-4 py-3">Motif de suspension : {u.suspension_reason}</p>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 mt-6 pt-6 border-t border-slate-100">
          <Info label="Solde">{fcfa(u.balance_fcfa)}</Info>
          <Info label="Téléphone">{u.phone || '—'}</Info>
          <Info label="Email">{u.email || '—'}</Info>
          <Info label="Inscrit le">{fullDate(u.created_at)}</Info>
        </div>
      </Panel>

      <div className="grid lg:grid-cols-2 gap-6 mt-6">
        <Panel title={`Cartes (${cards.data?.length ?? 0})`}>
          <ul className="divide-y divide-slate-50">
            {(cards.data || []).map((c) => (
              <li key={c.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span>
                  <span className="font-semibold text-slate-900">{c.label}</span>
                  <span className="block text-xs text-slate-400">
                    {c.brand} •••• {c.last4} · {c.holder_name}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-bold tabular-nums">{usd(c.balance_usd)}</span>
                  <Badge value={c.status} />
                </span>
              </li>
            ))}
            {!cards.data?.length && <li className="text-sm text-slate-400 text-center py-8">Aucune carte</li>}
          </ul>
        </Panel>

        <Panel title="Vérifications d’identité">
          <ul className="divide-y divide-slate-50">
            {(kyc.data || []).map((k) => (
              <li key={k.id} className="px-5 py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    {k.doc_type === 'CNIB' ? 'CNIB' : 'Passeport'} · {fullDate(k.created_at)}
                  </span>
                  <Badge value={k.status} />
                </div>
                {k.rejection_reason && <p className="text-xs text-rose-600 mt-1">Motif : {k.rejection_reason}</p>}
              </li>
            ))}
            {!kyc.data?.length && <li className="text-sm text-slate-400 text-center py-8">Aucune demande</li>}
          </ul>
          {kyc.data?.some((k) => k.status === 'PENDING') && (
            <div className="px-5 pb-4">
              <Link to="/admin/kyc" className="text-sm font-semibold text-emerald-700">
                Examiner la demande en attente →
              </Link>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Opérations" className="mt-6">
        <TxTable rows={txs.data} loading={txs.loading} showUser={false} />
      </Panel>

      <ReasonDialog
        open={suspendOpen}
        title={`Suspendre ${u.full_name || 'ce compte'} ?`}
        text="Toutes ses opérations seront bloquées et ses cartes gelées. Le client sera notifié."
        confirmLabel="Suspendre"
        danger
        suggestions={['Activité suspecte', 'Fraude signalée', 'Documents falsifiés', 'Demande du client']}
        onConfirm={async (reason) => {
          await adminApi.setUserStatus(u.id, true, reason);
          await refresh();
        }}
        onClose={() => setSuspendOpen(false)}
      />
    </>
  );
}
