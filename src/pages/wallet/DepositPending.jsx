import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Smartphone, CheckCircle2, XCircle, Clock, ExternalLink } from 'lucide-react';
import { Button, Field, Notice, Spinner } from '../../components/ui';
import { api } from '../../lib/api';
import { fcfa } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';

const POLL_MS = 4000;
const GIVE_UP_MS = 3 * 60 * 1000;

/** Écran d'attente : le client valide le dépôt sur son téléphone, on suit l'état jusqu'au résultat. */
export default function DepositPending({ deposit, amount, operator, onRetry }) {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [status, setStatus] = useState('PENDING');
  const [nextAction, setNextAction] = useState(deposit.next_action);
  const [otp, setOtp] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [error, setError] = useState('');
  const [timedOut, setTimedOut] = useState(false);
  const ticks = useRef(0);

  // Suivi de l'état : la base (mise à jour par le webhook), et toutes les 3 vérifications, Monerails directement
  useEffect(() => {
    if (status !== 'PENDING') return;
    const started = Date.now();
    const timer = setInterval(async () => {
      ticks.current += 1;
      try {
        if (ticks.current % 3 === 0) {
          const r = await api.refreshPayment(deposit.transaction_id);
          if (r.next_action) setNextAction(r.next_action);
        }
        const s = await api.transactionStatus(deposit.transaction_id);
        if (s !== 'PENDING') {
          setStatus(s);
          if (s === 'SUCCESS') refreshProfile();
        }
      } catch {
        /* réseau instable : on réessaie au prochain tour */
      }
      if (Date.now() - started > GIVE_UP_MS) setTimedOut(true);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [status, deposit.transaction_id, refreshProfile]);

  const sendOtp = async () => {
    setOtpLoading(true);
    setError('');
    try {
      const r = await api.confirmDepositOtp(deposit.transaction_id, otp);
      setNextAction(r.next_action);
      if (r.status === 'succeeded') setStatus('SUCCESS');
      if (r.status === 'failed') setStatus('FAILED');
    } catch (err) {
      setError(err.message);
    } finally {
      setOtpLoading(false);
    }
  };

  if (status === 'SUCCESS') {
    return (
      <Result icon={CheckCircle2} tone="success" title="Dépôt reçu" text={`${fcfa(amount)} ont été ajoutés à votre solde.`}>
        <Button size="lg" className="w-full" onClick={() => navigate('/', { replace: true })}>
          Retour à l’accueil
        </Button>
      </Result>
    );
  }
  if (status === 'FAILED') {
    return (
      <Result icon={XCircle} tone="error" title="Dépôt non abouti" text="La demande n’a pas été validée. Aucun montant n’a été débité.">
        <Button size="lg" className="w-full" onClick={onRetry}>
          Réessayer
        </Button>
      </Result>
    );
  }

  const type = nextAction?.type;
  return (
    <div className="flex flex-col items-center text-center pt-8 px-2">
      <span className="relative w-20 h-20 rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
        <Smartphone className="w-9 h-9" />
        <span className="absolute -right-1 -top-1">
          <Spinner className="w-6 h-6" />
        </span>
      </span>
      <h2 className="text-xl font-extrabold text-slate-900 mt-5">Validez sur votre téléphone</h2>
      <p className="text-sm text-slate-500 mt-2 max-w-[300px]">
        {type === 'otp'
          ? `Saisissez le code reçu par SMS de ${operator} pour confirmer le dépôt de ${fcfa(amount)}.`
          : nextAction?.message || `Une demande de paiement ${operator} de ${fcfa(amount)} vous a été envoyée. Confirmez-la avec votre code secret.`}
      </p>
      {nextAction?.ussd_code && (
        <p className="text-sm text-slate-600 mt-3">
          Pas de notification ? Composez <strong className="font-mono">{nextAction.ussd_code}</strong>
        </p>
      )}

      {type === 'otp' && (
        <div className="w-full mt-6 text-left">
          <Field label="Code reçu" inputMode="numeric" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))} />
          {error && (
            <div className="mt-3">
              <Notice tone="error">{error}</Notice>
            </div>
          )}
          <Button size="lg" className="w-full mt-4" disabled={otp.length < 4} loading={otpLoading} onClick={sendOtp}>
            Confirmer
          </Button>
        </div>
      )}

      {type === 'redirect' && nextAction.url && (
        <a
          href={nextAction.url}
          target="_blank"
          rel="noreferrer"
          className="mt-6 h-12 px-6 rounded-2xl bg-emerald-600 text-white font-semibold inline-flex items-center gap-2"
        >
          Continuer le paiement <ExternalLink className="w-4 h-4" />
        </a>
      )}

      {timedOut && (
        <div className="w-full mt-6 text-left">
          <Notice tone="info">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Clock className="w-3.5 h-3.5" /> Toujours en attente
            </span>
            <br />
            Vous pouvez quitter cet écran : vous recevrez une notification dès que le dépôt sera confirmé ou annulé.
          </Notice>
          <Button variant="outline" className="w-full mt-3" onClick={() => navigate('/', { replace: true })}>
            Retour à l’accueil
          </Button>
        </div>
      )}
    </div>
  );
}

function Result({ icon: Icon, tone, title, text, children }) {
  const tones = { success: 'bg-emerald-50 text-emerald-600', error: 'bg-rose-50 text-rose-600' };
  return (
    <div className="flex flex-col items-center text-center pt-10 px-2">
      <span className={`w-20 h-20 rounded-3xl flex items-center justify-center ${tones[tone]}`}>
        <Icon className="w-10 h-10" />
      </span>
      <h2 className="text-xl font-extrabold text-slate-900 mt-5">{title}</h2>
      <p className="text-sm text-slate-500 mt-2 max-w-[300px]">{text}</p>
      <div className="w-full mt-8">{children}</div>
    </div>
  );
}
