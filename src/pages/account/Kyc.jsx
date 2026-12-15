import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, Camera, Clock, IdCard, BookUser, ShieldCheck, TriangleAlert, Check, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/Overlays';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { compressImage } from '../../lib/image';
import { fullDate } from '../../lib/format';
import { Button, EmptyState, Field, FullScreenLoader, Notice } from '../../components/ui';
import { FormPage, Section } from '../wallet/shared';

const DOCS = [
  { key: 'CNIB', label: 'CNIB', text: 'Carte nationale d’identité', icon: IdCard },
  { key: 'PASSPORT', label: 'Passeport', text: 'Page avec la photo', icon: BookUser },
];

/** Zone de prise de photo : ouvre l'appareil photo sur mobile, l'explorateur sur ordinateur. */
function PhotoInput({ label, hint, capture, value, onChange }) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!value) return setPreview(null);
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  return (
    <label className="block cursor-pointer">
      <span className="block text-[13px] font-semibold text-slate-700 mb-1.5">{label}</span>
      <span
        className={`relative flex items-center justify-center h-40 rounded-2xl border-2 border-dashed overflow-hidden transition ${
          value ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 bg-white hover:border-emerald-300'
        }`}
      >
        {preview ? (
          <>
            <img src={preview} alt={label} className="absolute inset-0 w-full h-full object-cover" />
            <span className="absolute bottom-2 right-2 flex items-center gap-1 bg-white/95 text-emerald-700 text-xs font-bold px-2.5 py-1 rounded-full shadow">
              <Check className="w-3.5 h-3.5" strokeWidth={3} /> Changer
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-2 text-slate-500 text-center px-6">
            <span className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </span>
            <span className="text-sm font-semibold">Prendre une photo</span>
            {hint && <span className="text-xs text-slate-400">{hint}</span>}
          </span>
        )}
      </span>
      <input
        type="file"
        accept="image/*"
        capture={capture}
        className="sr-only"
        onChange={(e) => e.target.files?.[0] && onChange(e.target.files[0])}
      />
    </label>
  );
}

function StatusView({ icon: Icon, tone, title, text, children }) {
  const tones = {
    success: 'bg-emerald-50 text-emerald-600',
    pending: 'bg-amber-50 text-amber-600',
    error: 'bg-rose-50 text-rose-600',
  };
  return (
    <div className="flex flex-col items-center text-center pt-10 px-4">
      <span className={`w-16 h-16 rounded-3xl flex items-center justify-center ${tones[tone]}`}>
        <Icon className="w-8 h-8" />
      </span>
      <h2 className="text-xl font-extrabold text-slate-900 mt-5">{title}</h2>
      <p className="text-sm text-slate-500 mt-2 max-w-[300px]">{text}</p>
      {children && <div className="w-full mt-8">{children}</div>}
    </div>
  );
}

export default function Kyc() {
  const navigate = useNavigate();
  const toast = useToast();
  const { profile, user, refreshProfile } = useAuth();
  const latest = useLoad(() => api.latestKyc(), []);
  const [retry, setRetry] = useState(false);

  const [docType, setDocType] = useState('CNIB');
  const [birthDate, setBirthDate] = useState('');
  const [front, setFront] = useState(null);
  const [back, setBack] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  if (latest.loading) return <FullScreenLoader />;

  const status = profile?.kyc_status;
  const rejected = latest.data?.status === 'REJECTED' && status === 'UNVERIFIED';
  const needsBack = docType === 'CNIB';
  const valid = birthDate && front && selfie && (!needsBack || back);

  const submit = async () => {
    setError('');
    try {
      setProgress('Préparation des photos…');
      const [f, b, s] = await Promise.all([
        compressImage(front),
        needsBack ? compressImage(back) : null,
        compressImage(selfie),
      ]);
      setProgress('Envoi sécurisé…');
      const [frontPath, backPath, selfiePath] = await Promise.all([
        api.uploadKycFile(user.id, 'recto', f),
        b ? api.uploadKycFile(user.id, 'verso', b) : null,
        api.uploadKycFile(user.id, 'selfie', s),
      ]);
      await api.submitKyc({ docType, birthDate, front: frontPath, back: backPath, selfie: selfiePath });
      await refreshProfile();
      await latest.reload();
      setRetry(false);
      toast.success('Documents envoyés');
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress('');
    }
  };

  let content;
  if (status === 'VERIFIED') {
    content = (
      <StatusView icon={BadgeCheck} tone="success" title="Identité vérifiée" text="Votre compte est vérifié. Toutes les fonctionnalités de Kodapay sont débloquées.">
        <Button size="lg" className="w-full" onClick={() => navigate('/cards/new')}>
          Créer une carte
        </Button>
      </StatusView>
    );
  } else if (status === 'PENDING') {
    content = (
      <StatusView
        icon={Clock}
        tone="pending"
        title="Vérification en cours"
        text={`Documents envoyés le ${latest.data ? fullDate(latest.data.created_at) : '—'}. Nous les examinons, vous recevrez une notification.`}
      />
    );
  } else if (rejected && !retry) {
    content = (
      <StatusView icon={TriangleAlert} tone="error" title="Vérification refusée" text={`Motif : ${latest.data.rejection_reason}`}>
        <Button size="lg" className="w-full" onClick={() => setRetry(true)}>
          <RefreshCw className="w-4 h-4" /> Envoyer de nouveaux documents
        </Button>
      </StatusView>
    );
  }

  if (content) {
    return <FormPage title="Vérification d’identité">{content}</FormPage>;
  }

  if (!user) return <EmptyState icon={ShieldCheck} title="Session expirée" />;

  return (
    <FormPage
      title="Vérification d’identité"
      footer={
        <Button size="lg" className="w-full" disabled={!valid} loading={!!progress} onClick={submit}>
          {progress || 'Envoyer mes documents'}
        </Button>
      }
    >
      <div className="mt-2 flex items-start gap-3 bg-white border border-slate-100 rounded-2xl p-4">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <p className="text-sm text-slate-600">
          La loi nous oblige à vérifier l’identité de nos clients. Vos documents sont chiffrés et visibles uniquement par
          l’équipe de vérification Kodapay.
        </p>
      </div>

      <Section title="Document">
        <div className="grid grid-cols-2 gap-2">
          {DOCS.map(({ key, label, text, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setDocType(key)}
              aria-pressed={docType === key}
              className={`rounded-2xl border-2 p-3 text-left transition ${
                docType === key ? 'border-emerald-600 bg-emerald-50/60' : 'border-slate-100 bg-white'
              }`}
            >
              <Icon className="w-5 h-5 text-emerald-700" />
              <span className="block font-bold text-slate-900 mt-2">{label}</span>
              <span className="block text-xs text-slate-500">{text}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section>
        <Field
          label="Date de naissance"
          type="date"
          value={birthDate}
          max={new Date(Date.now() - 18 * 365.25 * 864e5).toISOString().slice(0, 10)}
          onChange={(e) => setBirthDate(e.target.value)}
          hint="Telle qu’elle figure sur le document"
        />
      </Section>

      <Section title="Photos du document">
        <div className="space-y-3">
          <PhotoInput label={needsBack ? 'Recto' : 'Page photo'} hint="Bien à plat, lisible, sans reflet" capture="environment" value={front} onChange={setFront} />
          {needsBack && <PhotoInput label="Verso" capture="environment" value={back} onChange={setBack} />}
        </div>
      </Section>

      <Section title="Selfie">
        <PhotoInput label="Votre visage" hint="De face, bien éclairé, sans lunettes ni chapeau" capture="user" value={selfie} onChange={setSelfie} />
      </Section>

      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
    </FormPage>
  );
}
