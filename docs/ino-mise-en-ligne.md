# INO : mise en ligne (Vercel + Neon)

## Réglages du projet Vercel

- Importer le dépôt `ino`, **Root Directory** : `frontend`.
- La base Neon doit être **vide** au premier déploiement : les tables sont créées automatiquement.

## Variables d'environnement

| Nom | Valeur |
| --- | --- |
| `DATABASE_URL` | Neon, adresse avec `-pooler` |
| `DIRECT_URL` | Neon, adresse sans `-pooler` |
| `JWT_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET` | trois valeurs aléatoires différentes, 48 caractères ou plus |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | premier compte administrateur (12 caractères minimum) ; à supprimer ensuite |

Ensuite, selon les services : `CLOUDINARY_*` (photos), `RESEND_API_KEY` + `EMAIL_FROM`
(e-mails), `ORANGE_SMS_*` (SMS), `UPSTASH_REDIS_REST_*` (limites anti-abus, à ajouter avant
d'activer les SMS), `APP_URL` (adresse du site).

## Limites de l'offre gratuite de Vercel

- Réservée à un usage non commercial : passer à l'offre Pro avant le lancement.
- Les tâches planifiées ne passent qu'une fois par jour. Les e-mails partent donc avec du retard
  tant qu'on n'est pas en Pro (ou avec un planificateur externe appelant
  `/api/cron/outbox-drain` et `/api/cron/email-queue-drain` avec `Authorization: Bearer
  <CRON_SECRET>`).
