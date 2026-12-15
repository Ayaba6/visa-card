import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, ShieldCheck, Building2 } from 'lucide-react';
import { LEGAL_DOCS, LAST_UPDATE } from '../content/legal';
import { Logo } from './auth/AuthLayout';

const TABS = [
  { key: 'cgu', label: 'Conditions d’utilisation', short: 'CGU', icon: FileText },
  { key: 'confidentialite', label: 'Confidentialité', short: 'Confidentialité', icon: ShieldCheck },
  { key: 'mentions', label: 'Mentions légales', short: 'Mentions', icon: Building2 },
];

/** Pages légales, lisibles par tout le monde (connecté ou non) : /legal/cgu, /legal/confidentialite, /legal/mentions. */
export default function Legal() {
  const { doc } = useParams();
  const navigate = useNavigate();
  const d = LEGAL_DOCS[doc];
  if (!d) return <Navigate to="/legal/cgu" replace />;

  return (
    <div className="h-[100dvh] overflow-y-auto bg-slate-50">
      <header className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-3">
          <button
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
            className="p-2 -ml-2 rounded-full text-slate-700 hover:bg-slate-100"
            aria-label="Retour"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Link to="/" aria-label="Accueil Kodapay">
            <Logo size="text-lg" />
          </Link>
        </div>
        <nav className="max-w-3xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto no-scrollbar" aria-label="Documents légaux">
          {TABS.map(({ key, label, short, icon: Icon }) => (
            <Link
              key={key}
              to={`/legal/${key}`}
              replace
              aria-current={doc === key ? 'page' : undefined}
              className={`flex items-center gap-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition ${
                doc === key ? 'border-emerald-600 text-emerald-800' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="sm:hidden">{short}</span>
              <span className="hidden sm:inline">{label}</span>
            </Link>
          ))}
        </nav>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">{d.title}</h1>
        <p className="text-slate-500 mt-2">{d.summary}</p>
        <p className="text-xs text-slate-400 mt-3">Dernière mise à jour : {LAST_UPDATE}</p>

        <div className="mt-8 bg-white rounded-3xl border border-slate-100 p-6 sm:p-8 space-y-8">
          {d.sections.map((s) => (
            <section key={s.title}>
              <h2 className="text-lg font-bold text-slate-900">{s.title}</h2>
              {s.body?.map((p) => (
                <p key={p} className="text-[15px] text-slate-600 leading-relaxed mt-3">
                  {p}
                </p>
              ))}
              {s.list && (
                <ul className="mt-3 space-y-2">
                  {s.list.map((li) => (
                    <li key={li} className="flex gap-3 text-[15px] text-slate-600 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2.5 shrink-0" aria-hidden="true" />
                      {li}
                    </li>
                  ))}
                </ul>
              )}
              {s.after?.map((p) => (
                <p key={p} className="text-[15px] text-slate-600 leading-relaxed mt-3">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
