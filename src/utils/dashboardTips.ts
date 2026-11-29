export type TipCategory = 'organisation' | 'relations' | 'navigation' | 'connaissances'

export interface DashboardTip {
  /** Identifiant stable : sert à ne pas répéter deux fois de suite la même astuce. */
  id: string
  category: TipCategory
  text: string
}

export const TIP_CATEGORY_LABELS: Record<TipCategory, string> = {
  organisation: 'Organisation',
  relations: 'Relations',
  navigation: 'Favoris et navigation',
  connaissances: 'Bonnes pratiques',
}

/**
 * Astuces du tableau de bord. Chacune doit rester vraie vis-à-vis de l'interface actuelle :
 * à relire quand une fonctionnalité évolue (recherche globale, sous-cartes, déplacement de cartes…).
 */
export const DASHBOARD_TIPS: readonly DashboardTip[] = [
  // Organisation des cartes et des espaces
  {
    id: 'org-espace-par-projet',
    category: 'organisation',
    text: 'Créez un espace par projet ou par sujet : c’est la façon la plus simple de garder vos cartes rangées sans y penser.',
  },
  {
    id: 'org-couleur-espace',
    category: 'organisation',
    text: 'Donnez une couleur à chaque espace : elle vous aide à repérer où vous êtes d’un simple coup d’œil.',
  },
  {
    id: 'org-types-de-cartes',
    category: 'organisation',
    text: 'Note, concept, personne, lieu, événement, ressource : choisir le bon type de carte facilite la relecture.',
  },
  {
    id: 'org-une-idee-par-carte',
    category: 'organisation',
    text: 'Une carte, une idée. Si une carte en aborde plusieurs, scindez-la : chacune sera plus simple à relier.',
  },
  {
    id: 'org-titre-clair',
    category: 'organisation',
    text: 'Soignez le titre : en le lisant seul, vous devriez savoir de quoi parle la carte.',
  },
  {
    id: 'org-couverture',
    category: 'organisation',
    text: 'Une image de couverture aide à reconnaître vos cartes importantes dans la grille comme dans la liste.',
  },
  {
    id: 'org-grille-liste',
    category: 'organisation',
    text: 'Dans un espace, passez de la vue en grille à la vue en liste selon que vous voulez survoler ou parcourir.',
  },

  // Relations entre les cartes
  {
    id: 'rel-cartes-liees',
    category: 'relations',
    text: 'Depuis une carte, la section « Cartes liées » permet de la relier à une autre : le réseau se construit lien après lien.',
  },
  {
    id: 'rel-entre-espaces',
    category: 'relations',
    text: 'Une relation peut traverser les espaces : une idée d’un projet peut rejoindre une carte d’un tout autre univers.',
  },
  {
    id: 'rel-libelle',
    category: 'relations',
    text: 'Ajoutez un libellé à une relation, comme « dépend de » ou « se déroule à » : il garde la raison du lien.',
  },
  {
    id: 'rel-sens',
    category: 'relations',
    text: 'Le sens d’une relation compte : « A → B » ne dit pas la même chose que « B → A ». Choisissez-le avec soin.',
  },
  {
    id: 'rel-formulation',
    category: 'relations',
    text: 'Formulez le libellé dans le sens du lien, comme un verbe qui part de la carte d’origine : « connaît », « mène à »…',
  },
  {
    id: 'rel-iles',
    category: 'relations',
    text: 'Une carte sans lien reste une île. Après chaque nouvelle carte, prenez un instant pour la relier à une autre.',
  },

  // Favoris et navigation
  {
    id: 'nav-favoris',
    category: 'navigation',
    text: 'Marquez d’une étoile les cartes que vous consultez souvent : elles vous attendent ensuite dans Favoris.',
  },
  {
    id: 'nav-points-entree',
    category: 'navigation',
    text: 'Mettez en favori les cartes qui servent de point d’entrée à un sujet : elles deviennent vos portes d’accès.',
  },
  {
    id: 'nav-recentes',
    category: 'navigation',
    text: 'Les cartes récemment consultées s’affichent sur cette page : reprenez là où vous vous étiez arrêté.',
  },
  {
    id: 'nav-suivre-les-liens',
    category: 'navigation',
    text: 'Depuis une carte, suivez ses cartes liées pour explorer un sujet de proche en proche.',
  },
  {
    id: 'nav-barre-laterale',
    category: 'navigation',
    text: 'Réduisez la barre latérale pour gagner de la place : vos espaces restent accessibles par leur initiale.',
  },

  // Conseils pour mieux organiser ses connaissances
  {
    id: 'con-vos-mots',
    category: 'connaissances',
    text: 'Écrivez avec vos propres mots : une idée reformulée se retient bien mieux qu’un passage recopié.',
  },
  {
    id: 'con-sources',
    category: 'connaissances',
    text: 'Notez d’où vient une idée : créez une carte « Ressource » et reliez-la aux cartes qu’elle a nourries.',
  },
  {
    id: 'con-concept-pivot',
    category: 'connaissances',
    text: 'Pour un sujet vaste, posez une carte « Concept » au centre, puis reliez-y exemples, notes et sources.',
  },
  {
    id: 'con-histoire',
    category: 'connaissances',
    text: 'Une personne, un lieu, un événement : une carte chacun, puis des liens pour retrouver toute l’histoire.',
  },
  {
    id: 'con-relire',
    category: 'connaissances',
    text: 'Relisez de temps en temps une ancienne carte : la relier à une plus récente renforce ce que vous savez.',
  },
]

/**
 * Tire une astuce au hasard, différente de la courante.
 * `random` est injectable pour pouvoir tester le tirage de façon déterministe.
 */
export function pickNextTip(
  tips: readonly DashboardTip[],
  currentId: string | null,
  random: () => number = Math.random,
): DashboardTip {
  if (tips.length === 0) throw new Error('Aucune astuce disponible.')
  const candidates = tips.length > 1 ? tips.filter((tip) => tip.id !== currentId) : tips
  const index = Math.min(Math.floor(random() * candidates.length), candidates.length - 1)
  return candidates[index]
}
