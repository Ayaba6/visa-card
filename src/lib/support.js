import { supabase } from './supabase';

/** Numéro WhatsApp du support Kodapay (format international, sans « + »). */
export const SUPPORT_WHATSAPP = '22678008245';
export const SUPPORT_WHATSAPP_DISPLAY = '+226 78 00 82 45';

/** Lien qui ouvre WhatsApp avec un message pré-rempli. */
export const whatsappLink = (message) =>
  `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;

/** Message de départ pour le support, avec ce qui aide à traiter la demande vite. */
export function supportMessage({ email, reference } = {}) {
  const lines = ['Bonjour Kodapay, j’ai besoin d’aide.'];
  if (reference) lines.push(`Opération concernée : ${reference}`);
  if (email) lines.push(`Mon compte : ${email}`);
  lines.push('', 'Ma demande : ');
  return lines.join('\n');
}

// Un même plantage n'est envoyé qu'une fois par session, pour ne pas inonder le journal.
const sent = new Set();

/** Envoie un plantage au journal d'erreurs du back-office (sans jamais faire planter l'app). */
export function reportError(error, page = window.location.pathname) {
  try {
    const message = String(error?.message || error || 'Erreur inconnue');
    const key = `${message}@${page}`;
    if (sent.has(key) || sent.size > 20) return;
    sent.add(key);
    supabase
      .rpc('log_client_error', {
        p_message: message,
        p_stack: error?.stack ? String(error.stack) : null,
        p_page: page,
        p_user_agent: navigator.userAgent,
      })
      .then(() => {}, () => {});
  } catch {
    /* le signalement ne doit jamais casser l'app */
  }
}

/** Remonte aussi les erreurs qui échappent à React (scripts, promesses non gérées). */
export function installErrorReporting() {
  if (!import.meta.env.PROD) return;
  window.addEventListener('error', (e) => reportError(e.error || e.message));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason));
}
