/*
 * Textes légaux de Kodapay — PROJET À FAIRE VALIDER PAR UN JURISTE.
 * Les informations de la société sont regroupées ici (COMPANY).
 */

export const COMPANY = {
  name: 'Kodalink',
  // Source : extrait RCCM et certificat IFU du 25/11/2025
  legalForm: 'Entreprise individuelle (personne physique)', // à mettre à jour après la transformation en SASU
  rccm: 'BF-OUA-01-2025-A10-18846',
  ifu: '00292049K',
  address: 'Nouveau Secteur 17, Parcelle 04, Lot 09, Section DW, 02 BP 5533 Ouagadougou 02, Burkina Faso',
  director: 'Ramodgwende Romaric Compaoré',
  email: 'compaoreromaric4@gmail.com',
  phone: '+226 70 18 99 12',
  host: 'Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis',
  database: 'Supabase Inc., San Francisco, CA, États-Unis',
};

export const LAST_UPDATE = '15 décembre 2026';

const c = COMPANY;

/** Chaque document : titre, résumé et sections (titre + paragraphes ou listes). */
export const LEGAL_DOCS = {
  cgu: {
    title: 'Conditions générales d’utilisation',
    summary:
      'Les règles d’utilisation de Kodapay : votre compte, votre solde, vos cartes virtuelles, les frais et nos responsabilités respectives.',
    sections: [
      {
        title: '1. Objet',
        body: [
          `Les présentes conditions encadrent l’utilisation de l’application Kodapay, éditée par ${c.name}. Kodapay permet de gérer un solde en francs CFA (FCFA), alimenté par Mobile Money, et de créer des cartes de paiement virtuelles libellées en dollars américains (USD) pour payer en ligne.`,
          'En créant un compte, vous acceptez ces conditions sans réserve. Si vous ne les acceptez pas, n’utilisez pas le service.',
        ],
      },
      {
        title: '2. Version de démonstration',
        body: [
          'Tant que l’application affiche la mention « Mode démo », les dépôts Mobile Money et les paiements par carte sont simulés : aucun argent réel n’est encaissé ni versé, et les cartes ne peuvent pas être utilisées chez un marchand.',
        ],
      },
      {
        title: '3. Conditions d’accès',
        list: [
          'Être une personne physique âgée d’au moins 18 ans.',
          'Fournir des informations exactes et à jour (nom, numéro de téléphone, email).',
          'Disposer d’un numéro de téléphone mobile et d’une adresse email valides.',
          'N’ouvrir qu’un seul compte personnel.',
        ],
      },
      {
        title: '4. Vérification d’identité',
        body: [
          'Conformément aux obligations de lutte contre le blanchiment de capitaux et le financement du terrorisme, la création d’une carte nécessite la vérification de votre identité (pièce d’identité valide et selfie). Kodapay peut refuser une vérification, demander des documents complémentaires, ou limiter les opérations d’un compte non vérifié.',
        ],
      },
      {
        title: '5. Sécurité du compte',
        body: [
          'Votre mot de passe et votre code PIN sont strictement personnels. Ne les communiquez à personne : Kodapay ne vous les demandera jamais par téléphone, SMS ou WhatsApp.',
          'Toute opération validée avec votre code PIN est réputée effectuée par vous. En cas de perte, de vol ou de doute, changez immédiatement votre code PIN et votre mot de passe et contactez le support.',
        ],
      },
      {
        title: '6. Solde, dépôts et retraits',
        list: [
          'Le solde est tenu en francs CFA (FCFA) et ne produit aucun intérêt.',
          'Les dépôts et retraits se font via les opérateurs Mobile Money proposés dans l’application, dans la limite des montants minimum et maximum affichés.',
          'Un dépôt n’est crédité qu’après confirmation du paiement par l’opérateur.',
          'Les transferts entre utilisateurs Kodapay sont définitifs une fois validés : vérifiez le nom du destinataire avant de confirmer.',
        ],
      },
      {
        title: '7. Cartes virtuelles',
        list: [
          'Les cartes sont libellées en dollars américains (USD) et rechargées depuis votre solde FCFA au taux de conversion affiché avant chaque opération.',
          'Une carte gelée refuse tous les paiements jusqu’à son dégel.',
          'À la suppression d’une carte, son solde restant est reversé sur votre solde Kodapay au taux de reprise affiché.',
          'Kodapay n’est pas responsable des biens ou services achetés auprès des marchands, ni de leurs conditions de vente ou de remboursement.',
        ],
      },
      {
        title: '8. Frais',
        body: [
          'Les frais applicables (création de carte, recharge, retrait, conversion) sont affichés dans l’application et rappelés dans le récapitulatif de chaque opération avant validation. Aucune opération n’est facturée sans que son montant total vous ait été présenté.',
        ],
      },
      {
        title: '9. Utilisations interdites',
        list: [
          'Toute activité illégale, frauduleuse ou contraire à l’ordre public.',
          'L’usurpation d’identité ou la fourniture de faux documents.',
          'Les tentatives de contournement des contrôles de sécurité de l’application.',
          'L’ouverture de litiges abusifs auprès des marchands.',
        ],
        after: [
          'En cas de manquement, Kodapay peut suspendre ou clôturer le compte et geler les cartes associées, et signaler les faits aux autorités compétentes.',
        ],
      },
      {
        title: '10. Suspension et clôture',
        body: [
          'Vous pouvez demander la clôture de votre compte à tout moment auprès du support. Le solde disponible vous est reversé, après déduction des éventuelles opérations en cours, sur le compte Mobile Money de votre choix à votre nom.',
          'Kodapay peut suspendre un compte en cas de suspicion de fraude, d’obligation légale ou de non-respect des présentes conditions. Vous en êtes informé par notification.',
        ],
      },
      {
        title: '11. Responsabilité',
        body: [
          'Kodapay met en œuvre les moyens raisonnables pour assurer la disponibilité et la sécurité du service, sans pouvoir garantir une disponibilité permanente. Sa responsabilité ne peut être engagée en cas de force majeure, d’indisponibilité des opérateurs Mobile Money ou des réseaux de cartes, ou d’une faute de l’utilisateur.',
        ],
      },
      {
        title: '12. Modification des conditions',
        body: [
          'Ces conditions peuvent évoluer. Toute modification importante vous est notifiée dans l’application avant son entrée en vigueur. Continuer à utiliser le service vaut acceptation des nouvelles conditions.',
        ],
      },
      {
        title: '13. Droit applicable et litiges',
        body: [
          'Les présentes conditions sont soumises au droit burkinabè. En cas de litige, contactez d’abord le support pour rechercher une solution amiable. À défaut, les tribunaux compétents de Ouagadougou seront saisis.',
        ],
      },
    ],
  },

  confidentialite: {
    title: 'Politique de confidentialité',
    summary: 'Quelles données nous collectons, pourquoi, combien de temps nous les gardons et quels sont vos droits.',
    sections: [
      {
        title: '1. Responsable du traitement',
        body: [
          `${c.name} (${c.legalForm}, RCCM ${c.rccm}, IFU ${c.ifu}), ${c.address}. Contact : ${c.email}.`,
          'Kodapay traite vos données personnelles conformément à la loi burkinabè relative à la protection des données à caractère personnel, sous le contrôle de la Commission de l’Informatique et des Libertés (CIL).',
        ],
      },
      {
        title: '2. Données collectées',
        list: [
          'Identité : prénom, nom, date de naissance.',
          'Coordonnées : numéro de téléphone, adresse email.',
          'Vérification d’identité : photos de votre pièce d’identité (CNIB ou passeport) et selfie.',
          'Opérations : dépôts, retraits, transferts, cartes, paiements, avec leurs montants, dates et références.',
          'Sécurité : code PIN (enregistré uniquement sous forme chiffrée et irréversible), historique des tentatives de connexion.',
        ],
      },
      {
        title: '3. Pourquoi nous les utilisons',
        list: [
          'Fournir le service : tenir votre compte, exécuter vos opérations, émettre vos cartes.',
          'Respecter nos obligations légales : vérification d’identité, lutte contre le blanchiment et la fraude, conservation comptable.',
          'Sécuriser votre compte et détecter les opérations suspectes.',
          'Vous informer sur votre compte (notifications, emails de service).',
        ],
        after: ['Vos données ne sont jamais vendues ni utilisées à des fins publicitaires.'],
      },
      {
        title: '4. Qui y a accès',
        list: [
          'L’équipe Kodapay habilitée, notamment pour la vérification d’identité. Chaque action d’un administrateur est enregistrée.',
          'Nos prestataires techniques, uniquement pour faire fonctionner le service : hébergement de l’application et de la base de données, opérateurs Mobile Money, émetteur des cartes.',
          'Les autorités, lorsque la loi l’exige.',
        ],
      },
      {
        title: '5. Transferts hors du Burkina Faso',
        body: [
          `L’application et la base de données sont hébergées par des prestataires situés hors du Burkina Faso (${c.host} ; ${c.database}). Ces transferts sont encadrés par des garanties contractuelles de sécurité et de confidentialité.`,
        ],
      },
      {
        title: '6. Durée de conservation',
        list: [
          'Données du compte : pendant toute la durée du compte.',
          'Pièces d’identité et historique des opérations : pendant la durée exigée par la réglementation de lutte contre le blanchiment après la clôture du compte, puis supprimés.',
          'Demandes de vérification refusées : supprimées après traitement, sauf obligation légale contraire.',
        ],
      },
      {
        title: '7. Sécurité',
        body: [
          'Les échanges sont chiffrés (HTTPS). Chaque utilisateur ne peut lire que ses propres données. Les pièces d’identité sont conservées dans un espace privé accessible uniquement à vous et à l’équipe de vérification, via des liens temporaires. Le numéro complet et le cryptogramme des cartes ne sont affichés qu’après saisie de votre code PIN.',
        ],
      },
      {
        title: '8. Vos droits',
        body: [
          `Vous pouvez demander l’accès, la rectification ou la suppression de vos données, ou vous opposer à un traitement, en écrivant à ${c.email}. Certaines données doivent toutefois être conservées pour respecter nos obligations légales. Vous pouvez également saisir la Commission de l’Informatique et des Libertés (CIL).`,
        ],
      },
      {
        title: '9. Stockage sur votre appareil',
        body: [
          'L’application enregistre sur votre appareil uniquement ce qui est nécessaire à son fonctionnement : votre session de connexion et vos préférences d’affichage (par exemple masquer le solde). Aucun traceur publicitaire n’est utilisé.',
        ],
      },
    ],
  },

  mentions: {
    title: 'Mentions légales',
    summary: 'Les informations légales sur l’éditeur et l’hébergeur de Kodapay.',
    sections: [
      {
        title: 'Éditeur',
        list: [
          `Raison sociale : ${c.name}`,
          `Forme juridique : ${c.legalForm}`,
          `RCCM : ${c.rccm}`,
          `IFU : ${c.ifu}`,
          `Siège : ${c.address}`,
          `Directeur de la publication : ${c.director}`,
          `Contact : ${c.email} · ${c.phone}`,
        ],
      },
      {
        title: 'Hébergement',
        list: [`Application : ${c.host}`, `Base de données : ${c.database}`],
      },
      {
        title: 'Services de paiement',
        body: [
          'Les dépôts et retraits Mobile Money ainsi que l’émission des cartes virtuelles sont assurés par des partenaires agréés, dont la liste sera publiée ici à la mise en service. En mode démonstration, aucune opération réelle n’est effectuée.',
        ],
      },
      {
        title: 'Propriété intellectuelle',
        body: [
          `La marque Kodapay, son logo et l’ensemble des contenus de l’application sont la propriété de ${c.name}. Toute reproduction sans autorisation est interdite. Visa et Mastercard sont des marques de leurs propriétaires respectifs.`,
        ],
      },
    ],
  },
};
