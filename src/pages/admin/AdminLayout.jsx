import { useState } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, BadgeCheck, ArrowLeftRight, ArrowLeft, Menu, X, LogOut } from 'lucide-react';
import { Logo } from '../auth/AuthLayout';
import { Button, Field } from '../../components/ui';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { useAuth } from '../../context/AuthContext';
import { initials } from '../../lib/format';

const NAV = [
  { to: '/admin', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Utilisateurs', icon: Users },
  { to: '/admin/kyc', label: 'Vérifications', icon: BadgeCheck, badge: 'pending_kyc' },
  { to: '/admin/transactions', label: 'Transactions', icon: ArrowLeftRight },
];

function SidebarContent({ stats, onNavigate }) {
  const { profile, user, signOut } = useAuth();
  return (
    <>
      <div className="px-6 pt-6 pb-5">
        <Logo light size="text-xl" />
        <p className="text-[11px] text-emerald-200/50 mt-2 font-bold uppercase tracking-[0.2em]">Back-office</p>
      </div>
      <nav className="flex-1 px-3 space-y-1" aria-label="Back-office">
        {NAV.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                isActive ? 'bg-white/10 text-white' : 'text-emerald-100/65 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-emerald-400" aria-hidden="true" />}
                <Icon className="w-[18px] h-[18px]" />
                <span className="flex-1">{label}</span>
                {badge && stats?.[badge] > 0 && (
                  <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-amber-400 text-amber-950 text-xs font-bold flex items-center justify-center">
                    {stats[badge]}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="p-3 space-y-1 border-t border-white/10">
        <Link
          to="/"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-100/65 hover:bg-white/5 hover:text-white"
        >
          <ArrowLeft className="w-[18px] h-[18px]" /> Retour à l’app
        </Link>
        <div className="flex items-center gap-3 px-3 py-2.5">
          <span className="w-9 h-9 rounded-full bg-emerald-400 text-emerald-950 text-sm font-extrabold flex items-center justify-center shrink-0">
            {initials(profile?.full_name || user?.email)}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-semibold text-white truncate">{profile?.full_name || 'Administrateur'}</span>
            <span className="block text-xs text-emerald-100/50 truncate">{user?.email}</span>
          </span>
          <button onClick={signOut} className="p-2 rounded-lg text-emerald-100/60 hover:bg-white/10 hover:text-white" aria-label="Se déconnecter">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}

export default function AdminLayout() {
  const stats = useLoad(() => adminApi.stats(), []);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const current = [...NAV].reverse().find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

  return (
    <div className="h-[100dvh] flex bg-slate-50">
      {/* Ordinateur : menu fixe */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-emerald-950">
        <SidebarContent stats={stats.data} />
      </aside>

      {/* Mobile / tablette : tiroir */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-slate-950/50 animate-fade-in" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] flex flex-col bg-emerald-950 shadow-2xl animate-slide-right" role="dialog" aria-modal="true" aria-label="Menu">
            <button
              onClick={() => setMenuOpen(false)}
              className="absolute top-5 right-4 p-2 rounded-lg text-emerald-100/70 hover:bg-white/10"
              aria-label="Fermer le menu"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent stats={stats.data} onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden shrink-0 h-14 px-3 flex items-center gap-2 bg-white border-b border-slate-100">
          <button onClick={() => setMenuOpen(true)} className="p-2 rounded-lg text-slate-700 hover:bg-slate-100" aria-label="Ouvrir le menu">
            <Menu className="w-5 h-5" />
          </button>
          <span className="flex-1 font-bold text-slate-900 truncate">{current?.label || 'Back-office'}</span>
          {stats.data?.pending_kyc > 0 && (
            <Link to="/admin/kyc" className="flex items-center gap-1.5 h-8 px-3 rounded-full bg-amber-50 text-amber-800 text-xs font-bold">
              <BadgeCheck className="w-3.5 h-3.5" /> {stats.data.pending_kyc}
            </Link>
          )}
        </header>
        <main className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
            <Outlet context={{ refreshStats: stats.reload, stats: stats.data }} />
          </div>
        </main>
      </div>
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
