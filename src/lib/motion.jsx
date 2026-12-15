/* eslint-disable react-refresh/only-export-components -- petits utilitaires d'animation regroupés volontairement */
import { useEffect, useRef, useState } from 'react';

/** Vrai si l'utilisateur a demandé moins d'animations dans les réglages de son appareil. */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Progression d'un élément dans l'écran : 0 quand il entre par le bas, 1 quand il sort par le haut. */
export function viewportProgress(rect, vh) {
  const p = (vh - rect.top) / (vh + rect.height);
  return Math.min(1, Math.max(0, p));
}

/**
 * Fait apparaître son contenu (fondu + glissement) quand il entre dans l'écran, une seule fois.
 * `delay` en ms permet d'échelonner une liste.
 */
export function Reveal({ as: Tag = 'div', delay = 0, from = 'up', className = '', children, ...props }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(prefersReducedMotion);

  useEffect(() => {
    if (shown) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [shown]);

  const hidden = { up: 'translate-y-8', left: '-translate-x-8', right: 'translate-x-8', scale: 'scale-95' }[from];

  return (
    <Tag
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-[cubic-bezier(.2,.8,.2,1)] ${shown ? 'opacity-100 translate-x-0 translate-y-0 scale-100' : `opacity-0 ${hidden}`} ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}

/**
 * Appelle `apply(progress, element)` à chaque défilement de `scrollerRef`, pour animer `targetRef`
 * en fonction de sa position. Les styles sont écrits directement (pas de re-rendu React).
 */
export function useScrollLinked(scrollerRef, targetRef, apply) {
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    const scroller = scrollerRef.current;
    const el = targetRef.current;
    if (!scroller || !el || prefersReducedMotion()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      applyRef.current(viewportProgress(el.getBoundingClientRect(), window.innerHeight), el);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [scrollerRef, targetRef]);
}

/** Mot qui change toutes les `interval` ms avec un glissement vertical. */
export function RotatingWord({ words, interval = 2200, className = '' }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const t = setInterval(() => setI((x) => (x + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);

  return (
    <span className={`relative inline-grid overflow-hidden align-bottom ${className}`} aria-live="polite">
      {/* Le mot le plus long réserve la largeur : rien ne saute quand le mot change */}
      <span className="invisible col-start-1 row-start-1" aria-hidden="true">
        {words.reduce((a, b) => (b.length > a.length ? b : a))}
      </span>
      {words.map((w, k) => (
        <span
          key={w}
          aria-hidden={k !== i}
          className={`col-start-1 row-start-1 transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${
            k === i ? 'translate-y-0 opacity-100' : k === (i - 1 + words.length) % words.length ? '-translate-y-full opacity-0' : 'translate-y-full opacity-0'
          }`}
        >
          {w}
        </span>
      ))}
    </span>
  );
}
