# À deux — Planning partagé (anciennement Trajets)

Planning partagé de Florian et Kaoutar. PWA statique, sans build, sur Vercel, avec un serveur gratuit chez Cloudflare (Workers et base D1). Supabase n'est plus utilisé depuis le 29 décembre 2026.

## Fonctions

- Accueil : compte à rebours (ou « Ensemble jusqu'au… »), ruban des deux prochaines semaines, météo des deux villes, « À qui le tour », points à surveiller, changements faits par l'autre depuis le dernier passage.
- Calendrier semaine, mois et année. L'année donne les nuits ensemble, la plus longue attente, les trajets et le budget. Balayage au doigt, touches N, T et flèches.
- Événements : recherche sans tenir compte des accents, une ligne par série ou toutes les dates.
- Trajets : week-ends libres à planifier en un geste, ponts autour des jours fériés, budget, comparateurs.
- Séries hebdomadaires (plusieurs jours, une semaine sur deux, etc.) et annuelles. Un jour peut être modifié ou retiré sans toucher au reste.
- Un trajet avec « Qui part aussi ? » déplace les deux personnes, sauf si la destination est la ville du participant. Chacun rentre ensuite chez soi.
- Suppression annulable, alerte si l'autre a modifié le même événement, sauvegarde et restauration JSON, export .ics.
- Abonnement calendrier : chaque compte peut créer un lien `/api/calendrier/<code>.ics` à ajouter dans l'agenda du téléphone, et le couper.
- Mode démonstration via `?demo=1`, entièrement local, avec des données fictives.

## Mise en ligne

Chaque envoi sur `main` met à jour les deux côtés tout seul :
- **Vercel** (projet `transport`) sert le site. `vercel.json` fait suivre `/api/*` au serveur, sur la même adresse.
- **Cloudflare** (projet `trajets`) publie `cloudflare/serveur.js`. Les données sont dans la base D1 `trajets`, les tables se créent seules.

Pour installer l'application : iPhone, Partager → Sur l'écran d'accueil ; Android, Installer l'application.

## Comptes

- Un compte de l'ancienne base est repris à la première connexion, avec le même mot de passe, tant que l'ancien projet Supabase est actif. Les événements ont été repris à la toute première connexion.
- Ensuite : Réglages → Qui a accès → Inviter quelqu'un, qui crée un lien valable 7 jours et une seule fois, avec le niveau choisi. Il sert à ajouter quelqu'un ou à changer un mot de passe oublié.
- Deux niveaux d'accès, vérifiés par le serveur : « peut tout modifier » et « lecture seule » (voit tout, n'ajoute, ne modifie et ne supprime rien, n'invite personne). Réglages → Qui a accès permet de changer un niveau ou de retirer quelqu'un. Personne ne peut changer son propre accès.
- Aperçu de la lecture seule avec des données fictives : `?demo=1&lecture=1`.
- Le mot de passe ne quitte pas l'appareil : le navigateur en tire une clé (PBKDF2, 310 000 tours), et le serveur ne garde qu'une empreinte salée. La session est un cookie illisible par la page, valable 180 jours.

## Développement

```sh
python -m http.server 8000
# ouvrir http://localhost:8000/?demo=1
node test/timeline.test.js
node test/agenda.test.js
node test/serveur.test.js
```

Le modèle temporel originel a été conservé : horaires aller/retour facultatifs, passages de minuit, séjours sans date de fin et calcul des plages ensemble. Les nouveaux types non itinérants (congés, télétravail, etc.) n’altèrent pas automatiquement la géolocalisation prévue : saisir un trajet si l'événement change le lieu de séjour. Les statistiques indiquent les jours planifiés du lundi au vendredi, **pas** le solde RH officiel, et ne retranchent pas automatiquement les jours fériés.

Le calendrier indique les jours fériés de France et de Genève, calculés pour toute année, pas le calendrier spécifique de chaque employeur. Le temps ensemble est une estimation de co-présence géographique, non une garantie de disponibilité ; les projets au statut Idée sont inclus. Lors d'un chevauchement de rendez-vous horaires le jour de début, un avertissement permet de vérifier la saisie.

## Données

Table `evenements` : id, title, who, type, start_date, end_date, from_place, to_place, status, comes, notes, out_dep, out_arr, ret_dep, ret_arr, start_time, end_time, location, recurrence (none/weekly/yearly), repeat_until, price, booking, skip_dates, week_days, week_step, created_by, updated_at, updated_by. Les colonnes manquantes s'ajoutent seules au démarrage du serveur. Le numéro `version` de la table `etat` change à chaque modification : l'application le lit toutes les 20 secondes, page visible, et ne recharge le planning que s'il a bougé.

## Structure

- `app.js` : modèle temporel, agenda, formulaires, mode démo.
- `ics.js` : format calendrier, partagé par le site et le serveur.
- `theme.js` : thème clair ou sombre.
- `serveur.js` : liaison avec le serveur.
- `cloudflare/serveur.js`, `wrangler.jsonc` : le serveur.
- `styles.css` : interface responsive et thèmes.
- `index.html`, `manifest.webmanifest`, `sw.js` : PWA.
- `test/` : tests du modèle, de l'agenda et du serveur.

Météo : Open-Meteo, appelé par le navigateur avec les coordonnées des deux villes seulement.
