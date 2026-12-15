import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Star, ThumbsUp, Bug, Lightbulb, MessageCircle, Check, RotateCcw, TriangleAlert } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fullDate, localPhone } from '../../lib/format';
import { useToast } from '../../context/Overlays';
import { Button, Chips, Spinner } from '../../components/ui';
import { PageTitle, Panel } from './AdminLayout';

const TABS = [
  { key: 'NOUVEAU', label: 'À traiter' },
  { key: 'TRAITE', label: 'Traités' },
  { key: 'ERREURS', label: 'Erreurs de l’app' },
];

const KINDS = {
  AVIS: { label: 'Avis', icon: ThumbsUp, cls: 'bg-emerald-50 text-emerald-700' },
  PROBLEME: { label: 'Problème', icon: Bug, cls: 'bg-rose-50 text-rose-700' },
  IDEE: { label: 'Idée', icon: Lightbulb, cls: 'bg-sky-50 text-sky-700' },
};

/** Lien WhatsApp vers le client, pour lui répondre directement. */
const replyLink = (phone, name) => {
  const local = localPhone(phone);
  if (local.length !== 8) return null;
  return `https://wa.me/226${local}?text=${encodeURIComponent(`Bonjour ${name || ''}, c’est l’équipe Kodapay. Merci pour votre message : `)}`;
};

function FeedbackItem({ f, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const k = KINDS[f.kind] || KINDS.AVIS;
  const Icon = k.icon;
  const p = f.profile || {};
  const reply = replyLink(p.phone, p.full_name?.split(' ')[0]);

  const toggle = async () => {
    setBusy(true);
    try {
      await adminApi.setFeedbackStatus(f.id, f.status !== 'TRAITE');
      toast.success(f.status === 'TRAITE' ? 'Rouvert' : 'Marqué comme traité');
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2 py-1 rounded-full ${k.cls}`}>
          <Icon className="w-3.5 h-3.5" aria-hidden="true" /> {k.label}
        </span>
        {f.rating && (
          <span className="flex" aria-label={`${f.rating} sur 5`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} className={`w-4 h-4 ${n <= f.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} aria-hidden="true" />
            ))}
          </span>
        )}
        <span className="text-xs text-slate-400 ml-auto">{fullDate(f.created_at)}</span>
      </div>
      {f.message ? (
        <p className="text-[15px] text-slate-800 mt-3 whitespace-pre-line">{f.message}</p>
      ) : (
        <p className="text-sm text-slate-400 italic mt-3">Pas de commentaire</p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4 text-sm">
        <Link to={`/admin/users/${f.user_id}`} className="font-semibold text-slate-700 hover:underline">
          {p.full_name || p.email || 'Client'}
        </Link>
        {f.page && <span className="text-xs text-slate-400">depuis {f.page}</span>}
        <span className="flex gap-2 ml-auto">
          {reply && (
            <a href={reply} target="_blank" rel="noreferrer" className="h-9 px-3.5 rounded-xl text-[13px] font-semibold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 inline-flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4" /> Répondre
            </a>
          )}
          <Button size="sm" variant="outline" loading={busy} onClick={toggle}>
            {f.status === 'TRAITE' ? (
              <>
                <RotateCcw className="w-4 h-4" /> Rouvrir
              </>
            ) : (
              <>
                <Check className="w-4 h-4" /> Traité
              </>
            )}
          </Button>
        </span>
      </div>
    </li>
  );
}

function Errors() {
  const { data, loading } = useLoad(() => adminApi.errors(), []);
  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }
  if (!data?.length) return <p className="text-sm text-slate-400 text-center py-16">Aucune erreur enregistrée 🎉</p>;
  return (
    <ul className="divide-y divide-slate-50">
      {data.map((e) => (
        <li key={e.id} className="p-5">
          <div className="flex items-start gap-3">
            <TriangleAlert className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 break-words">{e.message}</p>
              <p className="text-xs text-slate-400 mt-1">
                {fullDate(e.created_at)} · {e.page || '?'} · {e.user_id ? 'client connecté' : 'visiteur'}
              </p>
              {e.stack && (
                <details className="mt-2">
                  <summary className="text-xs font-semibold text-slate-500 cursor-pointer">Détail technique</summary>
                  <pre className="mt-2 text-[11px] text-slate-500 bg-slate-50 rounded-xl p-3 overflow-x-auto whitespace-pre-wrap">{e.stack}</pre>
                </details>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Feedback() {
  const { refreshStats } = useOutletContext();
  const [tab, setTab] = useState('NOUVEAU');
  const list = useLoad(() => (tab === 'ERREURS' ? Promise.resolve([]) : adminApi.feedback(tab)), [tab]);

  const onDone = () => Promise.all([list.reload(), refreshStats()]);

  return (
    <>
      <PageTitle title="Retours clients" subtitle="Avis, problèmes et idées envoyés depuis l’app, et plantages remontés automatiquement" />
      <div className="mb-5">
        <Chips options={TABS} value={tab} onChange={setTab} />
      </div>
      <Panel>
        {tab === 'ERREURS' ? (
          <Errors />
        ) : list.loading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : !list.data?.length ? (
          <p className="text-sm text-slate-400 text-center py-16">{tab === 'NOUVEAU' ? 'Tout est traité 🎉' : 'Aucun retour traité'}</p>
        ) : (
          <ul className="divide-y divide-slate-50">
            {list.data.map((f) => (
              <FeedbackItem key={f.id} f={f} onDone={onDone} />
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
