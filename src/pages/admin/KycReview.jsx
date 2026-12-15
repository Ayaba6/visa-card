import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Check, X, ImageOff, ExternalLink } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fullDate } from '../../lib/format';
import { useToast } from '../../context/Overlays';
import { Button, Chips, Spinner } from '../../components/ui';
import { Badge, PageTitle, Panel, ReasonDialog } from './AdminLayout';

const TABS = [
  { key: 'PENDING', label: 'En attente' },
  { key: 'APPROVED', label: 'Approuvées' },
  { key: 'REJECTED', label: 'Refusées' },
];

const REJECT_REASONS = [
  'Photo floue ou illisible',
  'Document expiré',
  'Le selfie ne correspond pas au document',
  'Nom différent du compte',
  'Document incomplet (recto/verso)',
];

const age = (birth) => Math.floor((Date.now() - new Date(birth)) / (365.25 * 864e5));

/** Photo d'un document, chargée via un lien signé valable 10 minutes. */
function DocImage({ path, label }) {
  const { data: url, loading, error } = useLoad(() => adminApi.kycImage(path), [path]);
  if (!path) return null;
  return (
    <figure>
      <figcaption className="text-xs font-semibold text-slate-500 mb-1.5">{label}</figcaption>
      <div className="relative aspect-[4/3] rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center">
        {loading ? (
          <Spinner />
        ) : error || !url ? (
          <ImageOff className="w-6 h-6 text-slate-400" />
        ) : (
          <a href={url} target="_blank" rel="noreferrer" className="group absolute inset-0">
            <img src={url} alt={label} className="w-full h-full object-contain bg-slate-900" />
            <span className="absolute top-2 right-2 bg-white/90 rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition">
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </a>
        )}
      </div>
    </figure>
  );
}

function Review({ submission, onDone }) {
  const toast = useToast();
  const [approving, setApproving] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const p = submission.profile || {};
  const pending = submission.status === 'PENDING';

  const approve = async () => {
    setApproving(true);
    try {
      await adminApi.reviewKyc(submission.id, true);
      toast.success('Identité validée');
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setApproving(false);
    }
  };

  return (
    <Panel className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">{p.full_name || 'Sans nom'}</h2>
          <p className="text-sm text-slate-500">
            {p.phone || '—'} · {p.email}
          </p>
          <Link to={`/admin/users/${submission.user_id}`} className="text-sm font-semibold text-emerald-700">
            Voir la fiche client →
          </Link>
        </div>
        <Badge value={submission.status} />
      </div>

      <dl className="grid grid-cols-3 gap-4 mt-5 text-sm">
        <div>
          <dt className="text-xs text-slate-400">Document</dt>
          <dd className="font-semibold">{submission.doc_type === 'CNIB' ? 'CNIB' : 'Passeport'}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Naissance</dt>
          <dd className="font-semibold">
            {new Date(submission.birth_date).toLocaleDateString('fr-FR')} ({age(submission.birth_date)} ans)
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Envoyé le</dt>
          <dd className="font-semibold">{fullDate(submission.created_at)}</dd>
        </div>
      </dl>

      <div className="grid sm:grid-cols-3 gap-4 mt-6">
        <DocImage path={submission.front_path} label={submission.doc_type === 'CNIB' ? 'Recto' : 'Page photo'} />
        <DocImage path={submission.back_path} label="Verso" />
        <DocImage path={submission.selfie_path} label="Selfie" />
      </div>

      <p className="text-xs text-slate-400 mt-4">
        Vérifiez : nom identique au compte, document valide et lisible, visage du selfie identique à la photo du document.
      </p>

      {submission.rejection_reason && (
        <p className="mt-4 text-sm bg-rose-50 text-rose-700 rounded-xl px-4 py-3">Motif du refus : {submission.rejection_reason}</p>
      )}

      {pending && (
        <div className="flex gap-3 mt-6 pt-6 border-t border-slate-100">
          <Button variant="danger" className="flex-1" onClick={() => setRejectOpen(true)}>
            <X className="w-4 h-4" /> Refuser
          </Button>
          <Button className="flex-1" loading={approving} onClick={approve}>
            <Check className="w-4 h-4" /> Valider l’identité
          </Button>
        </div>
      )}

      <ReasonDialog
        open={rejectOpen}
        title="Refuser la vérification"
        text="Le client verra ce motif et pourra renvoyer des documents."
        confirmLabel="Refuser"
        danger
        suggestions={REJECT_REASONS}
        onConfirm={async (reason) => {
          await adminApi.reviewKyc(submission.id, false, reason);
          toast.info('Vérification refusée');
          onDone();
        }}
        onClose={() => setRejectOpen(false)}
      />
    </Panel>
  );
}

export default function KycReview() {
  const { refreshStats } = useOutletContext();
  const [tab, setTab] = useState('PENDING');
  const [selectedId, setSelectedId] = useState(null);
  const list = useLoad(() => adminApi.kycList(tab), [tab]);

  // Sélectionne automatiquement la première demande de la liste
  const items = list.data || [];
  const selected = items.find((k) => k.id === selectedId) || items[0];
  const changeTab = (t) => {
    setTab(t);
    setSelectedId(null);
  };

  const onDone = async () => {
    setSelectedId(null);
    await Promise.all([list.reload(), refreshStats()]);
  };

  return (
    <>
      <PageTitle title="Vérifications d’identité" subtitle="Les demandes les plus anciennes sont traitées en premier" />
      <div className="mb-5">
        <Chips options={TABS} value={tab} onChange={changeTab} />
      </div>

      {list.loading ? (
        <div className="flex justify-center py-24">
          <Spinner />
        </div>
      ) : !items.length ? (
        <Panel className="py-16 text-center text-sm text-slate-400">
          {tab === 'PENDING' ? 'Aucune demande en attente 🎉' : 'Aucune demande'}
        </Panel>
      ) : (
        <div className="grid lg:grid-cols-[280px_1fr] gap-6 items-start">
          <Panel>
            <ul className="divide-y divide-slate-50">
              {items.map((k) => (
                <li key={k.id}>
                  <button
                    onClick={() => setSelectedId(k.id)}
                    className={`w-full text-left px-4 py-3 transition ${
                      selected?.id === k.id ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="block text-sm font-semibold text-slate-900 truncate">{k.profile?.full_name || 'Sans nom'}</span>
                    <span className="block text-xs text-slate-400">{fullDate(k.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
          {selected && <Review key={selected.id} submission={selected} onDone={onDone} />}
        </div>
      )}
    </>
  );
}
