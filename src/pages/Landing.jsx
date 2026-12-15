import { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Zap,
  Smartphone,
  Snowflake,
  ShieldCheck,
  Send,
  ReceiptText,
  ArrowRight,
  Check,
  ChevronDown,
  Download,
} from 'lucide-react';
import CardVisual from '../components/CardVisual';
import { useInstallPrompt } from '../lib/pwa';
import { Logo } from './auth/AuthLayout';
import { api } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { fcfa } from '../lib/format';
import { Reveal, RotatingWord, useScrollLinked } from '../lib/motion';

const ROTATING = ['Netflix', 'Amazon', 'AliExpress', 'Spotify', 'Canva', 'Udemy'];

const STATEMENT =
  'Plus besoin de compte bancaire pour payer en ligne. Votre Mobile Money suffit : rechargez, créez votre carte, payez. Vous gardez le contrôle à chaque instant.';

/** Bandeau de grands mots qui glissent horizontalement au rythme du défilement. */
function ScrollBand({ scrollerRef }) {
  const ref = useRef(null);
  useScrollLinked(scrollerRef, ref, (p, el) => {
    const [a, b] = el.children;
    a.style.transform = `translateX(${-p * 30}%)`;
    b.style.transform = `translateX(${-30 + p * 30}%)`;
  });
  const words = ['Payez', 'Rechargez', 'Gelez', 'Envoyez', 'Contrôlez'];
  const row = (outline) =>
    [...words, ...words].map((w, i) => (
      <span key={i} className="flex items-center gap-8 shrink-0">
        <span className={outline ? 'text-transparent [-webkit-text-stroke:2px_#10b981]' : 'text-emerald-950'}>{w}</span>
        <span className="w-4 h-4 rounded-full bg-amber-400 shrink-0" aria-hidden="true" />
      </span>
    ));
  return (
    <div ref={ref} className="overflow-hidden py-14 select-none" aria-hidden="true">
      <div className="flex gap-8 text-6xl lg:text-8xl font-extrabold tracking-tight whitespace-nowrap will-change-transform">{row(false)}</div>
      <div className="flex gap-8 text-6xl lg:text-8xl font-extrabold tracking-tight whitespace-nowrap mt-4 will-change-transform">{row(true)}</div>
    </div>
  );
}

/** Phrase dont les mots s'éclairent un à un pendant le défilement. */
function ScrollStatement({ scrollerRef }) {
  const ref = useRef(null);
  const words = STATEMENT.split(' ');
  useScrollLinked(scrollerRef, ref, (p, el) => {
    // La phrase s'éclaire entre 20 % et 60 % de son trajet dans l'écran
    const lit = Math.round(Math.min(1, Math.max(0, (p - 0.2) / 0.4)) * words.length);
    el.querySelectorAll('[data-w]').forEach((w, i) => {
      w.style.color = i < lit ? '#022c22' : '#cbd5e1';
    });
  });
  return (
    <section className="py-24">
      <p ref={ref} className="max-w-4xl mx-auto px-6 text-3xl lg:text-5xl font-extrabold leading-[1.2] tracking-tight text-emerald-950">
        {words.map((w, i) => (
          <span key={i} data-w className="transition-colors duration-300">
            {w}{' '}
          </span>
        ))}
      </p>
    </section>
  );
}

/** Étapes reliées par une ligne qui se remplit au défilement. */
function Steps({ scrollerRef }) {
  const ref = useRef(null);
  useScrollLinked(scrollerRef, ref, (p, el) => {
    const fill = el.querySelector('[data-fill]');
    if (fill) fill.style.transform = `scaleX(${Math.min(1, Math.max(0, (p - 0.25) / 0.35))})`;
  });
  return (
    <div ref={ref} className="relative">
      <div className="hidden md:block absolute top-9 left-[16%] right-[16%] h-1 rounded-full bg-emerald-100" aria-hidden="true">
        <div data-fill className="h-full rounded-full bg-emerald-500 origin-left scale-x-0 transition-transform duration-200" />
      </div>
      <div className="relative grid md:grid-cols-3 gap-6">
        {STEPS.map((step, i) => (
          <Reveal key={step.title} delay={i * 150} className="text-center">
            <span className="mx-auto w-[72px] h-[72px] rounded-full bg-white border-4 border-emerald-500 text-emerald-700 text-2xl font-extrabold flex items-center justify-center shadow-lg shadow-emerald-900/10">
              {i + 1}
            </span>
            <h3 className="text-lg font-bold mt-5">{step.title}</h3>
            <p className="text-slate-500 mt-2 leading-relaxed max-w-xs mx-auto">{step.text}</p>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

const HERO_CARDS = [
  { label: 'Abonnements', brand: 'MASTERCARD', holder_name: 'AWA OUEDRAOGO', last4: '7730', balance_usd: 38, color: 'midnight', expiry_month: 3, expiry_year: 2029 },
  { label: 'Shopping', brand: 'VISA', holder_name: 'AWA OUEDRAOGO', last4: '4821', balance_usd: 124.5, color: 'emerald', expiry_month: 9, expiry_year: 2029 },
];

const MERCHANTS = ['Netflix', 'Amazon', 'AliExpress', 'Spotify', 'Google Play', 'Canva', 'Apple', 'Udemy'];

const FEATURES = [
  { icon: Zap, title: 'Carte prête en 1 minute', text: 'Créez une carte Visa ou Mastercard virtuelle en dollars, directement depuis votre téléphone ou votre ordinateur.' },
  { icon: Smartphone, title: 'Rechargez par Mobile Money', text: 'Alimentez votre solde avec Orange Money, Moov Money ou Wave, puis transférez sur vos cartes.' },
  { icon: Snowflake, title: 'Gardez le contrôle', text: 'Gelez une carte en un geste, dégelez-la quand vous voulez, ou supprimez-la : le solde restant vous est remboursé.' },
  { icon: ShieldCheck, title: 'Sécurisé par code PIN', text: 'Chaque opération sensible est validée par votre code PIN. Le numéro complet et le CVV ne s’affichent qu’à votre demande.' },
  { icon: Send, title: 'Transferts entre amis', text: 'Envoyez de l’argent à un autre utilisateur Kodapay avec son simple numéro de téléphone.' },
  { icon: ReceiptText, title: 'Historique clair', text: 'Chaque dépôt, achat et recharge est enregistré avec sa référence, ses frais et son statut.' },
];

const STEPS = [
  { title: 'Créez votre compte', text: 'Nom, numéro et email : c’est gratuit et ça prend moins d’une minute.' },
  { title: 'Rechargez votre solde', text: 'Déposez des FCFA depuis votre compte Orange Money, Moov Money ou Wave.' },
  { title: 'Créez votre carte et payez', text: 'Choisissez Visa ou Mastercard, rechargez-la et payez sur vos sites préférés.' },
];

const FAQ = [
  {
    q: 'Où puis-je utiliser ma carte Kodapay ?',
    a: 'Sur les sites et applications qui acceptent les cartes Visa ou Mastercard pour les paiements en ligne : abonnements, achats, services numériques, réservations…',
  },
  {
    q: 'Dans quelle devise est ma carte ?',
    a: 'Les cartes sont en dollars américains (USD). Vous rechargez en FCFA et la conversion se fait au taux affiché dans l’application avant chaque opération.',
  },
  {
    q: 'Puis-je récupérer l’argent qui reste sur une carte ?',
    a: 'Oui. Vous pouvez retirer le solde d’une carte vers votre solde Kodapay à tout moment, ou supprimer la carte : le solde restant est alors remboursé.',
  },
  {
    q: 'Que se passe-t-il si j’oublie mon code PIN ?',
    a: 'Sur l’écran de déverrouillage, touchez « Code PIN oublié ? », confirmez votre mot de passe puis créez un nouveau code.',
  },
  {
    q: 'Puis-je utiliser Kodapay sur ordinateur ?',
    a: 'Oui. Kodapay fonctionne dans le navigateur, sur téléphone comme sur ordinateur, avec le même compte.',
  },
];

function Section({ id, eyebrow, title, subtitle, children, className = '' }) {
  return (
    <section id={id} className={`scroll-mt-20 py-20 ${className}`}>
      <div className="max-w-6xl mx-auto px-6">
        <Reveal className="max-w-2xl">
          {eyebrow && <p className="text-sm font-bold uppercase tracking-widest text-emerald-600">{eyebrow}</p>}
          <h2 className="text-3xl lg:text-4xl font-extrabold text-slate-900 mt-2 leading-tight">{title}</h2>
          {subtitle && <p className="text-lg text-slate-500 mt-3">{subtitle}</p>}
        </Reveal>
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

function PriceRow({ label, value }) {
  return (
    <li className="flex items-center justify-between gap-4 py-3 border-b border-slate-100 last:border-0">
      <span className="flex items-center gap-3 text-slate-600">
        <Check className="w-5 h-5 text-emerald-600 shrink-0" />
        {label}
      </span>
      <span className="font-bold text-slate-900 whitespace-nowrap">{value}</span>
    </li>
  );
}

/** Page de présentation affichée aux visiteurs sur ordinateur. */
export default function Landing() {
  const { data: s } = useLoad(() => api.settings(), []);
  const { installed, canPrompt, install } = useInstallPrompt();
  const scrollerRef = useRef(null);
  const progressRef = useRef(null);
  const heroCardsRef = useRef(null);

  // Barre de progression de lecture en haut de page
  useScrollLinked(scrollerRef, progressRef, (_, el) => {
    const s = scrollerRef.current;
    const p = s.scrollTop / Math.max(1, s.scrollHeight - s.clientHeight);
    el.style.transform = `scaleX(${p})`;
  });
  // Les cartes de l'accueil s'écartent et pivotent quand on descend
  useScrollLinked(scrollerRef, heroCardsRef, (p, el) => {
    const [back, front] = el.children;
    back.style.transform = `translateY(${-p * 120}px) rotate(${8 + p * 10}deg)`;
    front.style.transform = `translateY(${p * 60}px) rotate(${-4 - p * 8}deg)`;
  });

  return (
    <div ref={scrollerRef} className="h-[100dvh] overflow-y-auto overflow-x-hidden bg-white text-slate-900 scroll-smooth">
      {/* Navigation */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur border-b border-slate-100">
        <div ref={progressRef} className="absolute left-0 right-0 bottom-0 h-0.5 bg-emerald-500 origin-left scale-x-0" aria-hidden="true" />
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <Logo />
          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600">
            <a href="#fonctionnalites" className="hover:text-emerald-700">Fonctionnalités</a>
            <a href="#comment" className="hover:text-emerald-700">Comment ça marche</a>
            <a href="#tarifs" className="hover:text-emerald-700">Tarifs</a>
            <a href="#faq" className="hover:text-emerald-700">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            {!installed && canPrompt && (
              <button
                onClick={install}
                className="h-10 px-4 rounded-full text-sm font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
              >
                <Download className="w-4 h-4" /> Installer l’app
              </button>
            )}
            <Link to="/login" className="h-10 px-4 rounded-full text-sm font-semibold text-slate-700 hover:bg-slate-100 flex items-center">
              Se connecter
            </Link>
            <Link to="/register" className="h-10 px-5 rounded-full text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 flex items-center">
              Créer un compte
            </Link>
          </div>
        </div>
      </header>

      {s?.simulation_mode && (
        <div className="bg-amber-50 text-amber-800 text-sm text-center px-6 py-2 border-b border-amber-100">
          Version de démonstration : les paiements sont simulés pour le moment.
        </div>
      )}

      {/* Hero */}
      <section className="relative overflow-hidden bg-emerald-950 text-white">
        <span className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-emerald-500/20 blur-3xl" />
        <span className="absolute -bottom-48 -left-32 w-[420px] h-[420px] rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative max-w-6xl mx-auto px-6 py-20 lg:py-28 grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-semibold bg-white/10 rounded-full px-4 py-1.5 text-emerald-200 animate-fade-up">
              🇧🇫 Pensé pour le Burkina Faso
            </p>
            <h1 className="text-5xl lg:text-6xl font-extrabold leading-[1.1] mt-6 animate-fade-up [animation-delay:120ms]">
              Payez sur <RotatingWord words={ROTATING} className="text-amber-300" />
              <br />
              <span className="text-emerald-300">avec votre Mobile Money.</span>
            </h1>
            <p className="text-lg text-emerald-50/80 mt-6 max-w-xl animate-fade-up [animation-delay:240ms]">
              Kodapay vous donne une carte Visa ou Mastercard virtuelle en dollars, rechargeable avec Orange Money,
              Moov Money ou Wave. Abonnements, achats, services en ligne : tout devient possible.
            </p>
            <div className="flex flex-wrap gap-3 mt-8 animate-fade-up [animation-delay:360ms]">
              <Link
                to="/register"
                className="h-14 px-7 rounded-2xl bg-emerald-400 text-emerald-950 font-bold flex items-center gap-2 hover:bg-emerald-300 transition"
              >
                Créer ma carte gratuitement <ArrowRight className="w-5 h-5" />
              </Link>
              <Link to="/login" className="h-14 px-7 rounded-2xl border border-white/20 font-semibold flex items-center hover:bg-white/10 transition">
                J’ai déjà un compte
              </Link>
            </div>
            <div className="flex flex-wrap gap-2 mt-8 text-sm animate-fade-up [animation-delay:480ms]">
              {['Orange Money', 'Moov Money', 'Wave'].map((op) => (
                <span key={op} className="px-3 py-1.5 rounded-full bg-white/10 text-emerald-50/90">
                  {op}
                </span>
              ))}
            </div>
          </div>

          {/* Le flottement (CSS) et le déplacement au scroll (JS) sont sur deux éléments distincts */}
          <div ref={heroCardsRef} className="relative h-[380px] hidden md:block animate-fade-up [animation-delay:300ms]">
            <div className="absolute w-[400px] right-6 top-0 rotate-[8deg] opacity-90 will-change-transform">
              <div className="animate-float-slow">
                <CardVisual card={HERO_CARDS[0]} />
              </div>
            </div>
            <div className="absolute w-[420px] right-24 top-28 -rotate-[4deg] will-change-transform">
              <div className="animate-float [animation-delay:-3s] shadow-2xl shadow-black/40 rounded-[22px]">
                <CardVisual card={HERO_CARDS[1]} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Marchands : défilement continu, pause au survol */}
      <div className="border-b border-slate-100 py-7 overflow-hidden group">
        <p className="text-center text-sm text-slate-400 font-medium mb-4">Utilisable sur vos services préférés</p>
        <div className="relative [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
          <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused]">
            {[...MERCHANTS, ...MERCHANTS].map((m, i) => (
              <span key={i} className="mx-10 text-2xl font-extrabold text-slate-300 hover:text-emerald-600 transition-colors" aria-hidden={i >= MERCHANTS.length}>
                {m}
              </span>
            ))}
          </div>
        </div>
      </div>

      <ScrollStatement scrollerRef={scrollerRef} />

      {/* Fonctionnalités */}
      <Section
        id="fonctionnalites"
        eyebrow="Fonctionnalités"
        title="Tout ce qu’il faut pour payer en ligne sans carte bancaire"
        subtitle="Une application simple, pensée pour le Mobile Money."
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, text }, i) => (
            <Reveal
              key={title}
              delay={(i % 3) * 120}
              className="group rounded-3xl border border-slate-100 bg-slate-50/60 p-7 hover:border-emerald-200 hover:bg-emerald-50/40 hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-900/5"
            >
              <span className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                <Icon className="w-6 h-6" />
              </span>
              <h3 className="text-lg font-bold mt-5">{title}</h3>
              <p className="text-slate-500 mt-2 leading-relaxed">{text}</p>
            </Reveal>
          ))}
        </div>
      </Section>

      <ScrollBand scrollerRef={scrollerRef} />

      {/* Comment ça marche */}
      <Section id="comment" eyebrow="Comment ça marche" title="Votre première carte en 3 étapes" className="bg-slate-50">
        <Steps scrollerRef={scrollerRef} />
      </Section>

      {/* Tarifs */}
      <Section
        id="tarifs"
        eyebrow="Tarifs"
        title="Des frais simples, affichés avant chaque opération"
        subtitle="Pas d’abonnement, pas de frais cachés : vous voyez toujours le total avant de valider."
      >
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          <Reveal from="left" className="rounded-3xl border border-slate-100 p-8 shadow-sm">
            <h3 className="text-xl font-bold">Carte virtuelle</h3>
            <ul className="mt-4">
              <PriceRow label="Création d’une carte" value={s ? fcfa(s.card_creation_fee_fcfa) : '—'} />
              <PriceRow label="Rechargement initial minimum" value={s ? fcfa(s.card_min_initial_fcfa) : '—'} />
              <PriceRow label="Recharge de carte" value={s ? `${Number(s.card_fund_fee_percent)} %` : '—'} />
              <PriceRow label="Taux de conversion" value={s ? `1 USD = ${Number(s.usd_rate_fcfa)} FCFA` : '—'} />
              <PriceRow label="Gel / dégel de la carte" value="Gratuit" />
            </ul>
          </Reveal>
          <Reveal from="right" delay={120} className="rounded-3xl border border-slate-100 p-8 shadow-sm">
            <h3 className="text-xl font-bold">Solde Kodapay</h3>
            <ul className="mt-4">
              <PriceRow label="Ouverture du compte" value="Gratuit" />
              <PriceRow label="Dépôt Mobile Money" value="Gratuit" />
              <PriceRow label="Retrait vers Mobile Money" value={s ? `${Number(s.withdraw_fee_percent)} %` : '—'} />
              <PriceRow
                label="Transfert entre utilisateurs"
                value={s ? (Number(s.transfer_fee_fcfa) ? fcfa(s.transfer_fee_fcfa) : 'Gratuit') : '—'}
              />
              <PriceRow label="Nombre de cartes" value={s ? `Jusqu’à ${s.max_active_cards}` : '—'} />
            </ul>
          </Reveal>
        </div>
      </Section>

      {/* FAQ */}
      <Section id="faq" eyebrow="FAQ" title="Questions fréquentes" className="bg-slate-50">
        <div className="max-w-3xl space-y-3">
          {FAQ.map(({ q, a }, i) => (
            <Reveal key={q} delay={i * 80}>
              <details className="group rounded-2xl bg-white border border-slate-100 px-6 py-5 open:shadow-sm">
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-semibold text-slate-900">
                  {q}
                  <ChevronDown className="w-5 h-5 text-slate-400 transition group-open:rotate-180 shrink-0" />
                </summary>
                <p className="text-slate-500 mt-3 leading-relaxed">{a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Appel à l'action */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-6">
          <Reveal from="scale" className="rounded-[36px] bg-emerald-600 text-white px-10 py-14 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 relative overflow-hidden">
            <span className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-white/10 animate-float-slow" />
            <div className="relative">
              <h2 className="text-3xl lg:text-4xl font-extrabold">Prêt à payer en ligne ?</h2>
              <p className="text-emerald-50/90 mt-2 text-lg">Créez votre compte et votre première carte en quelques minutes.</p>
            </div>
            <Link
              to="/register"
              className="relative h-14 px-8 rounded-2xl bg-white text-emerald-800 font-bold flex items-center gap-2 hover:bg-emerald-50 transition shrink-0"
            >
              Créer mon compte <ArrowRight className="w-5 h-5" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Pied de page */}
      <footer className="border-t border-slate-100">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-3">
            <Logo size="text-lg" />
            <span>· un service de Kodalink, Burkina Faso</span>
          </div>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link to="/legal/cgu" className="hover:text-emerald-700">Conditions d’utilisation</Link>
            <Link to="/legal/confidentialite" className="hover:text-emerald-700">Confidentialité</Link>
            <Link to="/legal/mentions" className="hover:text-emerald-700">Mentions légales</Link>
          </div>
          <span>© {new Date().getFullYear()} Kodalink</span>
        </div>
      </footer>
    </div>
  );
}
