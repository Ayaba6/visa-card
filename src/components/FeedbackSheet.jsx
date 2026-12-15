import { useState } from 'react';
import { Star, ThumbsUp, Bug, Lightbulb } from 'lucide-react';
import Sheet from './Sheet';
import { Button, Notice } from './ui';
import { api } from '../lib/api';
import { useToast } from '../context/Overlays';

const KINDS = [
  { key: 'AVIS', label: 'Mon avis', icon: ThumbsUp },
  { key: 'PROBLEME', label: 'Un problème', icon: Bug },
  { key: 'IDEE', label: 'Une idée', icon: Lightbulb },
];

/** Fenêtre « Donner mon avis » : note, type et message, lus par l'équipe dans le back-office. */
export default function FeedbackSheet({ open, onClose }) {
  const toast = useToast();
  const [kind, setKind] = useState('AVIS');
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const valid = kind === 'AVIS' ? rating > 0 : message.trim().length >= 5;

  const submit = async () => {
    setLoading(true);
    setError('');
    try {
      await api.sendFeedback({ kind, rating: kind === 'AVIS' ? rating : null, message });
      toast.success('Merci ! Votre message a bien été envoyé à l’équipe.');
      setRating(0);
      setMessage('');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Donner mon avis">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Type de message">
        {KINDS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={kind === key}
            onClick={() => setKind(key)}
            className={`rounded-2xl border-2 p-3 flex flex-col items-center gap-1.5 text-xs font-semibold transition ${
              kind === key ? 'border-emerald-600 bg-emerald-50/60 text-emerald-900' : 'border-slate-100 text-slate-600'
            }`}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {kind === 'AVIS' && (
        <div className="mt-5 text-center">
          <p className="text-sm font-semibold text-slate-700">Comment trouvez-vous Kodapay ?</p>
          <div className="flex justify-center gap-2 mt-3" role="radiogroup" aria-label="Note sur 5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} sur 5`}
                onClick={() => setRating(n)}
                className="p-1 transition active:scale-90"
              >
                <Star className={`w-9 h-9 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="block mt-5">
        <span className="block text-[13px] font-semibold text-slate-700 mb-1.5">
          {kind === 'PROBLEME' ? 'Que s’est-il passé ?' : kind === 'IDEE' ? 'Votre idée' : 'Un commentaire (facultatif)'}
        </span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, 2000))}
          rows={4}
          placeholder={kind === 'PROBLEME' ? 'Ex : mon dépôt Orange Money n’apparaît pas…' : 'Écrivez ici…'}
          className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-[15px] outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 resize-none"
        />
      </label>

      {error && (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <Button size="lg" className="w-full mt-4" disabled={!valid} loading={loading} onClick={submit}>
        Envoyer
      </Button>
      <p className="text-xs text-slate-400 text-center mt-3">Chaque message est lu par l’équipe Kodapay.</p>
    </Sheet>
  );
}
