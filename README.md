# À deux — Planning partagé (anciennement Trajets)

Planning partagé de Florian et Kaoutar. PWA statique, sans build, sur Vercel, avec un serveur gratuit chez Cloudflare (Workers et base D1). Supabase n'est plus utilisé depuis le 29 décembre 2026.

## Nouveautés

- Accueil : situation prévue aujourd'hui, prochaines retrouvailles estimées à partir des déplacements, agenda à venir, accès rapides et compteurs mensuels individuels.
- Calendrier mois et semaine : sur mobile, la semaine est sélectionnée par défaut. Les points du mois représentent les événements, les barres représentent le temps hors du domicile (hachurées pendant les trajets), le cœur indique une présence commune. Le détail affiche les horaires.
- Agenda : recherche sur titre, catégorie, lieu, personnes et notes ; filtres et période de consultation.
- Types : trajets (séjour, train, avion, voiture), télétravail, présentiel, réunion, congés, RTT, récupération, anniversaire, rendez-vous important, sortie à deux, famille/amis, échéance et autre.
- Un événement appartient à une personne et peut avoir un deuxième participant. Les déplacements continuent de modifier **uniquement la position de la personne concernée**.
- Récurrences hebdomadaires et annuelles, avec date de fin facultative. Une modification ou suppression concerne la série entière. Pour deux jours de télétravail réguliers, créer deux séries hebdomadaires. Les anniversaires du 29 février s'affichent uniquement les années bissextiles.
- Export JSON et iCalendar (.ics), affichage clair/sombre et navigation mobile.
- Mode démonstration accessible via `?demo=1`, entièrement local, avec des données fictives. Il ne contacte pas le serveur et ne modifie pas les données réelles.

## Mise en ligne

Chaque envoi sur `main` met à jour les deux côtés tout seul :
- **Vercel** (projet `transport`) sert le site. `vercel.json` fait suivre `/api/*` au serveur, sur la même adresse.
- **Cloudflare** (projet `trajets`) publie `cloudflare/serveur.js`. Les données sont dans la base D1 `trajets`, les tables se créent seules.

Pour installer l'application : iPhone, Partager → Sur l'écran d'accueil ; Android, Installer l'application.

## Comptes

- Un compte de l'ancienne base est repris à la première connexion, avec le même mot de passe, tant que l'ancien projet Supabase est actif. Les événements ont été repris à la toute première connexion.
- Ensuite : Réglages → Inviter, qui crée un lien valable 7 jours et une seule fois. Il sert à ajouter quelqu'un ou à changer un mot de passe oublié.
- Tous les comptes voient et modifient tout le planning.
- Le mot de passe ne quitte pas l'appareil : le navigateur en tire une clé (PBKDF2, 310 000 tours), et le serveur ne garde qu'une empreinte salée. La session est un cookie illisible par la page, valable 180 jours.

## Développement

```sh
python -m http.server 8000
# ouvrir http://localhost:8000/?demo=1
node test/timeline.test.js
node test/agenda.test.js
```

Le modèle temporel originel a été conservé : horaires aller/retour facultatifs, passages de minuit, séjours sans date de fin et calcul des plages ensemble. Les nouveaux types non itinérants (congés, télétravail, etc.) n’altèrent pas automatiquement la géolocalisation prévue : saisir un trajet si l'événement change le lieu de séjour. Les statistiques indiquent les jours planifiés du lundi au vendredi, **pas** le solde RH officiel, et ne retranchent pas automatiquement les jours fériés.

Le calendrier indique les jours fériés français (dates mobiles 2026–2028), pas le calendrier spécifique de chaque employeur. Le temps ensemble est une estimation de co-présence géographique, non une garantie de disponibilité ; les projets au statut Idée sont inclus. Lors d'un chevauchement de rendez-vous horaires le jour de début, un avertissement permet de vérifier la saisie.

## Données

Table `evenements` : id, title, who, type, start_date, end_date, from_place, to_place, status, comes, notes, out_dep, out_arr, ret_dep, ret_arr, start_time, end_time, location, recurrence (none/weekly/yearly), repeat_until, created_by, updated_at. Le numéro `version` de la table `etat` change à chaque modification : l'application le lit toutes les 20 secondes, page visible, et ne recharge le planning que s'il a bougé.

## Structure

- `app.js` : modèle temporel, agenda, formulaires, mode démo.
- `serveur.js` : liaison avec le serveur.
- `cloudflare/serveur.js`, `wrangler.jsonc` : le serveur.
- `styles.css` : interface responsive et thèmes.
- `index.html`, `manifest.webmanifest`, `sw.js` : PWA.
- `test/` : tests du modèle et de l'agenda.
