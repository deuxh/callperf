# Nextcomedia — DESIGN.md

Direction : sobre, fiable, « bureau d'affaires » plutôt que start-up. Le site
vend un service humain (des gens qui appellent vos prospects) à des cabinets
prudents : il doit rassurer avant d'impressionner. On garde la marque
existante (bleu, marine, Poppins) et on retire les habitudes génériques
de l'ancien site : texte en dégradé, dégradé bleu-violet partout, cartes
toutes identiques.

Pas de mode sombre. Les sections marine servent de rythme, pas de thème.

## Couleur

| Token | Valeur | Rôle |
|---|---|---|
| `--ink` | #020618 | Titres, fond des sections marine, pied de page |
| `--ink-2` | #0f172b | Fond secondaire marine (cartes sur marine) |
| `--text` | #1e293b | Texte courant (contraste 13.6:1 sur blanc) |
| `--muted` | #526077 | Texte secondaire (6.1:1 sur blanc) |
| `--line` | #e2e8f0 | Bordures, séparateurs |
| `--bg` | #ffffff | Fond principal |
| `--bg-soft` | #f5f7fb | Fond des sections alternées |
| `--primary` | #155dfc | Boutons principaux, liens, focus (5.2:1 sur blanc) |
| `--primary-hover` | #0f4ad1 | Survol des boutons principaux |
| `--primary-soft` | #eaf1ff | Fonds de badges, puces |
| `--accent` | #f5b400 | Un seul usage : le forfait recommandé |
| `--success` | #0f8a5f | Confirmation du formulaire |
| `--error` | #c62828 | Erreurs du formulaire |

Le violet #9810fa de l'ancien site est abandonné : une seule couleur
d'action suffit.

## Typographie

- Titres : **Poppins** 600/700, interlettrage -0.02em.
- Texte : **Inter** 400/500/600.

| Nom | Taille | Interligne | Usage |
|---|---|---|---|
| display | clamp(2.4rem, 5vw, 3.75rem) | 1.05 | H1 du hero |
| h2 | clamp(1.9rem, 3.4vw, 2.6rem) | 1.15 | Titres de section |
| h3 | 1.25rem | 1.3 | Titres de carte |
| lead | 1.175rem | 1.6 | Chapeau sous les titres |
| body | 1rem (16px) | 1.65 | Texte courant |
| small | 0.875rem | 1.5 | Mentions, légendes |
| eyebrow | 0.78rem, 600, majuscules, +0.08em | 1.4 | Sur-titres |

Lignes de texte limitées à 65ch.

## Espacement

Échelle de 4 px : 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
Sections : 96 px vertical sur ordinateur, 64 px sur téléphone.
Largeur du contenu : 1180 px, marges latérales 24 px.

## Forme et profondeur

Rayons : 8 px (champs, petits boutons), 14 px (cartes), 999 px (badges).
Ombres : `--shadow-1` (0 1px 2px rgb(2 6 24 / .06)) pour les cartes,
`--shadow-2` (0 12px 32px -12px rgb(2 6 24 / .25)) pour le forfait
recommandé et le formulaire. Rien d'autre.

## Composants

- **Bouton principal** : fond `--primary`, texte blanc, 48 px de haut,
  rayon 8. Survol `--primary-hover`. Focus : anneau 3 px `--primary` à
  40 % décalé de 2 px. Désactivé : opacité .5.
- **Bouton secondaire** : bord 1 px `--line`, texte `--ink`, survol fond
  `--bg-soft`. Sur marine : bord blanc 30 %, texte blanc.
- **Lien** : `--primary`, souligné au survol.
- **Champ** : 48 px, bord `--line`, rayon 8, focus bord `--primary` +
  anneau. Libellé toujours visible au-dessus.
- **Carte** : fond blanc, bord `--line`, rayon 14, `--shadow-1`.
- **Navigation** : barre blanche collante, logo à gauche, liens au centre,
  langue + bouton devis à droite. Menu repliable sous 900 px.
- **Pied de page** : fond `--ink`, quatre colonnes, avertissement
  réglementaire en bas.

## Images et icônes

Icônes : traits 1.75 px, style Lucide, dessinées en SVG en ligne, couleur
`--primary` ou `--ink`. Pas d'émoji. Pas de photos de banque d'images :
la crédibilité vient des faits (lieux, processus, conformité). Le logo est un monogramme « N » en circuit (voir Logo).

## Logo

Monogramme « N » en circuit : un N blanc au trait dont les deux extrémités
sont des nœuds, sur un carré `--primary` à coins arrondis (rayon 8 sur 32).
Il évoque la mise en relation : un point de départ (le prospect), un point
d'arrivée (le vendeur). Mot-symbole : « nextcomedia » en minuscules, Poppins
700, interlettrage -0.02em, couleur `--ink` (blanc sur fond marine).
Fichiers : `public/favicon.svg` (utilisé par le site) et `brand/`
(pistes A, B, C et planche de comparaison).
