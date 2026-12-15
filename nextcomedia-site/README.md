# Site Nextcomedia (FR / EN / ES)

Site vitrine international de Nextcomedia : prospection, qualification et prise
de rendez-vous B2B. Une page statique par langue, sans framework.

- `/` français, `/en/` anglais, `/es/` espagnol (balises hreflang, sitemap, données structurées)
- Forfaits avec choix de devise (CAD, USD, EUR)
- Formulaire de demande de devis

## Modifier

| Quoi | Où |
|---|---|
| Prix des forfaits | `src/config.js` → `prices` (nombre hors taxes, `null` = « Prix à venir ») |
| Réception des devis | `src/config.js` → `formEndpoint` (vide = ouvre le courriel du visiteur) |
| Courriel, téléphones, URL du site | `src/config.js` |
| Tous les textes, dans les 3 langues | `src/content.js` |
| Couleurs, typo, espacements | `DESIGN.md` puis `src/styles.css` |

Après chaque modification :

```bash
node build.js
```

Le site prêt à publier est dans `dist/`. Il se dépose tel quel sur Netlify,
Vercel, Cloudflare Pages, Render (site statique, dossier `nextcomedia-site/dist`)
ou n'importe quel hébergeur.

## Voir en local

```bash
cd dist && python3 -m http.server 8000
```

## Reste à faire avant la mise en ligne

1. Mettre les prix dans `src/config.js`.
2. Brancher `formEndpoint` (Formspree, Basin, Getform…) pour recevoir les devis sans dépendre du logiciel de courriel du visiteur.
3. Confirmer les volumes inscrits dans les forfaits (ex. « 10 à 15 téléconseillers », contenu de chaque forfait).
4. Faire valider par un juriste les textes de conformité (Loi 25, RGPD, listes d'exclusion) et rédiger les pages Politique de confidentialité et Conditions d'utilisation, qui pointent pour l'instant vers la section Conformité.
5. Confirmer si des campagnes en anglais et en espagnol sont possibles : la FAQ dit aujourd'hui « campagnes en français, autres langues sur demande ».
