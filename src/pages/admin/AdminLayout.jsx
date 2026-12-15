import { useState } from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import { LayoutDashboard, Users, BadgeCheck, ArrowLeftRight, ArrowLeft } from 'lucide-react';
import { Logo } from '../auth/AuthLayout';
import { Button, Field } from '../../components/ui';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';

const NAV = [
  { to: '/admin', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Utilisateurs', icon: Users },
  { to: '/admin/kyc', label: 'Vérifications', icon: BadgeCheck, badge: 'pending_kyc' },
  { to: '/admin/transactions', label: 'Transactions', icon: ArrowLeftRight },
];

export default function AdminLayout() {
  const stats = useLoad(() => adminApi.stats(), []);

  return (
    <div className="h-[100dvh] flex flex-col lg:flex-row bg-slate-50">
      <aside className="lg:w-64 shrink-0 bg-emerald-950 text-white flex lg:flex-col">
        <div className="hidden lg:block px-6 py-6">
          <Logo light size="text-xl" />
          <p className="text-xs text-emerald-200/60 mt-2 font-semibold uppercase tracking-widest">Back-office</p>
        </div>
        <nav className="flex lg:flex-col flex-1 overflow-x-auto px-2 lg:px-3 py-2 gap-1">
          {NAV.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition ${
                  isActive ? 'bg-white/10 text-white' : 'text-emerald-100/70 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="flex-1">{label}</span>
              {badge && stats.data?.[badge] > 0 && (
                <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-amber-400 text-amber-950 text-xs font-bold flex items-center justify-center">
                  {stats.data[badge]}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <Link
          to="/"
          className="hidden lg:flex items-center gap-2 m-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-100/70 hover:bg-white/5 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Retour à l’app
        </Link>
      </aside>
      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-5 lg:p-8">
          <Outlet context={{ refreshStats: stats.reload }} />
        </div>
      </main>
    </div>
  );
}

export function PageTitle({ title, subtitle, right }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

const BADGES = {
  VERIFIED: ['Vérifié', 'bg-emerald-50 text-emerald-700'],
  PENDING: ['En attente', 'bg-amber-50 text-amber-700'],
  UNVERIFIED: ['Non vérifié', 'bg-slate-100 text-slate-600'],
  APPROVED: ['Approuvé', 'bg-emerald-50 text-emerald-700'],
  REJECTED: ['Refusé', 'bg-rose-50 text-rose-700'],
  ACTIVE: ['Actif', 'bg-emerald-50 text-emerald-700'],
  SUSPENDED: ['Suspendu', 'bg-rose-50 text-rose-700'],
  FROZEN: ['Gelée', 'bg-sky-50 text-sky-700'],
  TERMINATED: ['Supprimée', 'bg-slate-100 text-slate-500'],
  SUCCESS: ['Réussi', 'bg-emerald-50 text-emerald-700'],
  FAILED: ['Échoué', 'bg-rose-50 text-rose-700'],
};

export function Badge({ value }) {
  const [label, cls] = BADGES[value] || [value, 'bg-slate-100 text-slate-600'];
  return <span className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${cls}`}>{label}</span>;
}

export function Panel({ title, right, children, className = '' }) {
  return (
    <section className={`bg-white rounded-2xl border border-slate-100 ${className}`}>
      {title && (
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-bold text-slate-900">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** Fenêtre de confirmation avec motif obligatoire (refus de KYC, suspension…). */
export function ReasonDialog({ open, title, text, confirmLabel, danger, suggestions = [], onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await onConfirm(reason);
      setReason('');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/50" onClick={onClose} />
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl animate-slide-down"
      >
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        {text && <p className="text-sm text-slate-500 mt-1">{text}</p>}
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setReason(s)}
                className="h-8 px-3 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <Field className="mt-4" label="Motif" value={reason} onChange={(e) => setReason(e.target.value)} error={error} autoFocus />
        <div className="flex gap-2 mt-6">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} className="flex-1" loading={loading} disabled={reason.trim().length < 5}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}
