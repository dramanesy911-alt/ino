# INO : connexion de l'application mobile

| Appel (POST) | Corps | Réponse |
| --- | --- | --- |
| `/api/mobile/auth/phone/request-code` | `{ phone }` | `{ ok: true }` |
| `/api/mobile/auth/phone/verify` | `{ phone, code, name? }` | `{ accessToken, refreshToken, user }` |
| `/api/mobile/auth/login` | `{ email, password }` | `{ accessToken, refreshToken, user }` |
| `/api/mobile/auth/refresh` | `{ refreshToken }` | `{ accessToken, refreshToken, user }` |

- Inscription par e-mail : `/api/auth/signup` puis `/api/auth/verify-email`, ensuite `/api/mobile/auth/login`.
- Requêtes connectées : `Authorization: Bearer <accessToken>`. Les routes doivent appeler
  `requireAuth(req.headers.get('authorization'))`.
- Requêtes qui modifient des données : envoyer aussi l'en-tête `x-csrf-token` (valeur libre,
  l'application n'a pas de cookie).
- Le jeton d'accès dure 15 minutes, le jeton de renouvellement 7 jours. L'application doit les
  garder dans le stockage sécurisé du téléphone.

## SMS

Aucun fournisseur SMS n'est branché. En développement, le code s'affiche dans la console du
serveur. En production, la demande de code répond `503 SMS_NOT_CONFIGURED`.
