import { useEffect, useRef, useState } from 'react';
import { fcfa } from '../../lib/format';

// Palette validée (bleu / orange) : séparables aussi pour les daltoniens.
// L'orange est à 2,9:1 sur fond blanc, d'où la légende chiffrée, l'infobulle et le tableau.
const SERIES = [
  { key: 'deposits', label: 'Dépôts', color: '#257de0' },
  { key: 'withdrawals', label: 'Retraits', color: '#f47230' },
];

const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });
const dayFmt = (d, long) => d.toLocaleDateString('fr-FR', long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });

/** Échelle « jolie » : 0 puis 4 paliers arrondis. */
function niceMax(v) {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/** Dépôts et retraits par jour : deux courbes, une seule échelle, infobulle au survol. */
export default function FlowChart({ rows }) {
  const box = useRef(null);
  const width = useWidth(box);
  const [hover, setHover] = useState(null);

  const H = 240;
  const pad = { top: 12, right: 12, bottom: 28, left: 44 };
  const innerW = Math.max(0, width - pad.left - pad.right);
  const innerH = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(...rows.flatMap((r) => [r.deposits, r.withdrawals])));
  const x = (i) => pad.left + (rows.length > 1 ? (i / (rows.length - 1)) * innerW : innerW / 2);
  const y = (v) => pad.top + innerH - (v / max) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.ceil(rows.length / Math.max(2, Math.floor(innerW / 70)));
  const totals = SERIES.map((s) => rows.reduce((sum, r) => sum + r[s.key], 0));

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round(((px - pad.left) / innerW) * (rows.length - 1));
    setHover(Math.min(rows.length - 1, Math.max(0, i)));
  };

  const h = hover != null ? rows[hover] : null;
  const tipLeft = h ? Math.min(Math.max(x(hover) - 90, 0), Math.max(0, width - 180)) : 0;

  return (
    <div>
      {/* Légende chiffrée : identité jamais portée par la seule couleur */}
      <ul className="flex flex-wrap gap-x-6 gap-y-2 mb-4">
        {SERIES.map((s, i) => (
          <li key={s.key} className="flex items-center gap-2 text-sm">
            <span className="w-3 h-3 rounded-full" style={{ background: s.color }} aria-hidden="true" />
            <span className="text-slate-500">{s.label}</span>
            <span className="font-bold text-slate-900 tabular-nums">{fcfa(totals[i])}</span>
          </li>
        ))}
      </ul>

      <div ref={box} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg
            width={width}
            height={H}
            role="img"
            aria-label={`Dépôts et retraits par jour sur ${rows.length} jours`}
            onMouseMove={onMove}
            onTouchStart={(e) => e.touches[0] && onMove({ clientX: e.touches[0].clientX, currentTarget: e.currentTarget })}
            className="block touch-pan-y"
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="#eef2f6" strokeWidth="1" />
                <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-400 text-[11px] tabular-nums">
                  {compact.format(t)}
                </text>
              </g>
            ))}
            {rows.map((r, i) =>
              // La dernière date est toujours affichée ; on saute un repère trop proche d'elle
              (i % labelEvery === 0 && rows.length - 1 - i >= labelEvery / 2) || i === rows.length - 1 ? (
                <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === rows.length - 1 ? 'end' : 'middle'} className="fill-slate-400 text-[11px]">
                  {dayFmt(r.date)}
                </text>
              ) : null,
            )}

            {h && <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + innerH} stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" />}

            {SERIES.map((s) => (
              <polyline
                key={s.key}
                fill="none"
                stroke={s.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={rows.map((r, i) => `${x(i)},${y(r[s.key])}`).join(' ')}
              />
            ))}

            {h &&
              SERIES.map((s) => (
                <circle key={s.key} cx={x(hover)} cy={y(h[s.key])} r="5" fill={s.color} stroke="#fff" strokeWidth="2" />
              ))}
          </svg>
        )}

        {totals.every((t) => t === 0) && (
          <p className="absolute inset-x-0 top-[38%] text-center text-sm text-slate-400 pointer-events-none">
            Aucun dépôt ni retrait sur la période
          </p>
        )}

        {h && (
          <div
            className="absolute top-0 w-[180px] pointer-events-none rounded-xl bg-slate-900 text-white px-3 py-2.5 shadow-xl text-xs"
            style={{ left: tipLeft }}
            role="status"
          >
            <p className="font-semibold text-slate-300 mb-1.5 first-letter:uppercase">{dayFmt(h.date, true)}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                  {s.label}
                </span>
                <span className="font-bold tabular-nums">{fcfa(h[s.key])}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-slate-500 font-semibold hover:text-slate-800">Voir les données en tableau</summary>
        <div className="overflow-x-auto mt-2">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400">
                <th className="py-1.5 font-semibold">Jour</th>
                {SERIES.map((s) => (
                  <th key={s.key} className="py-1.5 font-semibold text-right">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {rows.map((r) => (
                <tr key={r.date.toISOString()}>
                  <td className="py-1.5 text-slate-600">{dayFmt(r.date, true)}</td>
                  {SERIES.map((s) => (
                    <td key={s.key} className="py-1.5 text-right tabular-nums text-slate-900">
                      {fcfa(r[s.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
