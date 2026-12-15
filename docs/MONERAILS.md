# Brancher Monerails : dépôts et retraits Mobile Money réels

Phase 1 : dépôts et retraits Orange Money, Moov Money et Wave au Burkina Faso, via l'API Monerails.
Les cartes restent simulées jusqu'à la phase 2.

## Comment ça marche

1. **Dépôt** : l'app appelle la fonction serveur `payments`, qui crée un dépôt **en attente** dans la base
   puis une demande de paiement chez Monerails. Le client valide sur son téléphone (code secret, SMS ou lien).
2. Monerails envoie un **webhook signé** à la fonction `monerails-webhook`. La signature est vérifiée
   (HMAC-SHA256, 5 minutes de tolérance) ; seulement alors le solde du client est crédité.
3. **Retrait** : la fonction vérifie le PIN, débite le solde, puis demande le versement à Monerails.
   En cas d'échec, le client est remboursé automatiquement (frais compris).
4. Les clés Monerails et `service_role` ne sont **jamais** dans l'app ni dans ce dépôt Git :
   uniquement dans les secrets des fonctions Supabase.

## Mise en service (mode test)

### 1. Base de données
Dans Supabase → SQL Editor, exécutez `supabase/migrations/005_monerails_mobile_money.sql`.

### 2. Clé API de test
Dans le **tableau de bord test** de Monerails (testmode.monerails.com) → Développeurs → Créer une clé.
Rôle **Propriétaire** ou **Finance** (nécessaire pour les retraits). La clé commence par `mr_test_`.
**Ne la collez nulle part ailleurs qu'à l'étape 3.**

### 3. Déployer les fonctions serveur
Dans un terminal, dans le dossier `frontend` (la commande `supabase` installée sur ce PC est cassée :
on passe par `npx`) :

```bash
npx supabase@latest login
```

```bash
npx supabase@latest link --project-ref cfvmhnclwwhfikndkuvv
```

```bash
npx supabase@latest secrets set MONERAILS_API_KEY=mr_test_VOTRE_CLE
```

```bash
npx supabase@latest functions deploy payments
```

```bash
npx supabase@latest functions deploy monerails-webhook --no-verify-jwt
```

`--no-verify-jwt` est voulu : Monerails n'a pas de session Supabase, la sécurité du webhook repose
sur sa signature.

### 4. Déclarer le webhook chez Monerails
Tableau de bord test → Développeurs → Webhooks → Ajouter :

- URL : `https://cfvmhnclwwhfikndkuvv.supabase.co/functions/v1/monerails-webhook`
- Événements : `collection.*` et `payout.*`

Monerails affiche **une seule fois** un secret `whsec_…`. Enregistrez-le :

```bash
npx supabase@latest secrets set MONERAILS_WEBHOOK_SECRET=whsec_VOTRE_SECRET
```

### 5. Activer Monerails dans l'app
Dans Supabase → SQL Editor :

```sql
update public.app_settings set payment_provider = 'MONERAILS';
```

Pour revenir à la démo à tout moment : `set payment_provider = 'SIMULATION'`.

## Tester

En mode test, seuls les numéros de test du Burkina sont acceptés (à saisir dans l'app, sans +226) :

| Numéro | Résultat |
| --- | --- |
| `60 00 00 01` | réussi |
| `60 00 00 02` | reste en attente |
| `60 00 00 03` | échoué |

À vérifier : le dépôt passe « en attente » puis « reçu », le solde augmente, une notification arrive ;
un échec n'ajoute rien ; un retrait échoué rembourse le solde.

## Passer en production (plus tard)

1. Faire valider l'entreprise dans Monerails (Réglages → Vérification).
2. Créer une clé `mr_live_…` et un webhook sur le tableau de bord **production**.
3. Remplacer les deux secrets (`secrets set …`) et redéployer les deux fonctions.
4. Mettre `simulation_mode = false` dans `app_settings`.
5. (Conseillé) Dans Monerails → Développeurs → IP autorisées : restreindre les paiements sortants.

## Limites connues

- Les cartes restent simulées : phase 2 (titulaires vérifiés par l'émetteur, émission, recharge,
  affichage sécurisé des numéros, webhooks des paiements par carte).
- Le taux de conversion FCFA → USD de Monerails n'est pas publié : à mesurer en test avant de fixer les prix.
- En cas d'erreur réseau avec Monerails, l'opération reste « en attente » : le webhook, ou la
  vérification automatique de l'écran d'attente, la tranche ensuite.
