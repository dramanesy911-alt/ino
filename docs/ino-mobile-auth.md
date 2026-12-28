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

## SMS (Orange Sénégal)

1. Créer un compte sur developer.orange.com, ajouter une application et l'API « SMS Senegal ».
2. Acheter un forfait SMS avec une carte SIM Orange.
3. Renseigner dans les réglages du serveur : `ORANGE_SMS_CLIENT_ID` et
   `ORANGE_SMS_CLIENT_SECRET`. `ORANGE_SMS_SENDER_NAME` (par exemple `INO`) seulement après son
   approbation par Orange.

Sans clés, le code s'affiche dans la console du serveur en développement. En production, la
demande de code répond `503 SMS_NOT_CONFIGURED`.
