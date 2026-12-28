# INO : les courses

Toutes les requêtes sont connectées (voir `ino-mobile-auth.md`).

| Qui | Appel | Rôle |
| --- | --- | --- |
| Client | `POST /api/mobile/rides/quote` | prix et durée d'un trajet |
| Client | `POST /api/mobile/rides` | commander (paiement en espèces) |
| Client | `GET /api/mobile/rides` | historique |
| Client, motard | `GET /api/mobile/rides/:id` | suivre une course |
| Client | `POST /api/mobile/rides/:id/cancel` | annuler avant le retrait |
| Motard | `PUT /api/mobile/rider/status` | disponibilité et position |
| Motard | `GET /api/mobile/rider/offer` | course proposée |
| Motard | `POST /api/mobile/rider/offers/:id` | `accept` ou `refuse` |
| Motard | `POST /api/mobile/rider/rides/:id` | `picked-up` puis `delivered` |

## À savoir

- La course est proposée au motard disponible le plus proche du colis, un seul à la fois.
- Sa position doit dater de moins de 5 minutes : l'application motard l'envoie chaque minute.
- Après 1 min 30 sans réponse, on passe au suivant **quand l'application du client interroge la
  course**. L'application doit le faire toutes les quelques secondes pendant la recherche.
- Distance et durée sont simulées (`lib/server/ino/distance.ts`) : ligne droite x 1,3, à 20 km/h.

## Inscription d'un motard

1. Il s'inscrit avec son **numéro de téléphone**.
2. `POST /api/mobile/rider/profile` : `{ fullName, plateNumber }`.
3. `POST /api/mobile/rider/documents` (formulaire `kind` + `file`) : `license`, `plate`,
   `insurance`, et `identity` (facultatif). JPEG, PNG ou WebP, 4 Mo maximum.
4. L'administrateur valide : `GET /api/admin/riders`, `GET /api/admin/riders/:id` (liens valables
   5 minutes), puis `PATCH` avec `APPROVED` ou `REJECTED`.

Les photos sont privées dans Cloudinary. Remplacer un document renvoie le motard en validation.
