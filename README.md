# NODUS

### A connected thinking space.

**NODUS** est une application web de prise de notes sous forme de cartes interconnectées. Elle permet de capturer des idées rapidement, de les organiser dans différents espaces de travail et de créer des relations entre elles.

L'objectif est simple : offrir un environnement visuel et flexible pour conserver ses idées, les faire évoluer et découvrir les connexions qui les unissent.

🔗 **Application :** https://nodus-app-rouge.vercel.app/

---

## Pourquoi NODUS ?

Les idées apparaissent partout : dans un carnet, un fichier texte, une conversation ou au détour d'une réflexion.

Les outils classiques de prise de notes permettent de les conserver, mais ne facilitent pas toujours leur mise en relation.

NODUS propose une autre approche : plutôt que de considérer chaque note comme un élément isolé, l'application permet de construire un réseau d'idées.

Une carte peut représenter un personnage, un concept, un lieu, un événement ou une simple réflexion. Elle peut ensuite être reliée à d'autres cartes pour former un ensemble cohérent.

---

## Fonctionnalités

### 🗂️ Cartes personnalisables

- Création et modification de cartes.
- Plusieurs types : note, concept, personne, lieu, événement et ressource.
- Personnalisation avec différentes couleurs.
- Éditeur de texte enrichi.
- Ajout d'images et de liens.

### 🔗 Relations entre les cartes

- Création de relations explicites entre les cartes.
- Organisation des idées en réseaux.
- Visualisation des connexions dans un graphe interactif.
- Exploration des relations entre différents éléments.

### 📁 Espaces de travail

- Création de plusieurs espaces indépendants.
- Organisation des cartes par projet ou thématique.
- Séparation des différents univers de travail.

### 💾 Stockage et sauvegardes

NODUS propose deux niveaux de conservation des données :

**Stockage local**
- Enregistrement des données dans le navigateur grâce à IndexedDB.
- Accès aux données locales sans dépendre d'une synchronisation cloud.
- Conservation des espaces et des cartes sur l'appareil utilisé.

**Sauvegarde cloud**
- Connexion à Supabase.
- Création de sauvegardes en ligne.
- Restauration des sauvegardes cloud.
- Conservation d'une copie de sécurité indépendante du stockage local.

Le stockage local et les sauvegardes cloud sont deux mécanismes distincts. La sauvegarde cloud ne doit pas être confondue avec une synchronisation automatique entre appareils.

### 📤 Export et import

- Exportation des données.
- Création de sauvegardes restaurables.
- Export individuel de cartes et d'espaces.
- Import de cartes dans un espace existant.
- Import d'espaces sans écraser les données déjà présentes.
- Export des contenus au format PDF.

### 📱 Application web progressive

NODUS intègre une configuration PWA permettant de proposer une expérience proche d'une application installée.

### 🎨 Interface

- Interface sombre et claire.
- Tableau de bord.
- Navigation entre les espaces.
- Éditeur flottant.
- Graphe interactif.
- Animations et interactions visuelles.

---

## Technologies utilisées

| Domaine | Technologies |
|---|---|
| Frontend | React 19, TypeScript |
| Bundler | Vite 8 |
| Styles | Tailwind CSS 4 |
| Éditeur | TipTap 3 |
| Stockage local | Dexie.js, IndexedDB |
| Backend cloud | Supabase |
| Base de données cloud | PostgreSQL |
| Application | Progressive Web App (PWA) |
| Hébergement | Vercel |

---

## Installation locale

### Prérequis

- Node.js
- npm
- Git

### 1. Forker le dépôt

Depuis GitHub, utilisez le bouton **Fork** pour créer votre propre copie du projet.

### 2. Cloner votre dépôt

```bash
git clone https://github.com/VOTRE-UTILISATEUR/nodus-app.git
```

### 3. Accéder au dossier

```bash
cd nodus-app
```

### 4. Installer les dépendances

```bash
npm install
```

### 5. Configurer les variables d'environnement

Si vous souhaitez utiliser les fonctionnalités cloud, configurez les variables Supabase nécessaires dans un fichier `.env.local`.

Consultez la configuration du projet pour connaître les noms exacts des variables attendues.

Ne publiez jamais vos clés secrètes ou vos fichiers d'environnement personnels.

### 6. Lancer le serveur de développement

```bash
npm run dev
```

Vite affichera l'adresse locale permettant d'accéder à l'application.

### 7. Construire le projet

```bash
npm run build
```

---

## Contribution

NODUS est un projet ouvert aux retours, aux idées et aux contributions.

Vous pouvez notamment :

- Signaler un problème.
- Proposer une amélioration.
- Suggérer une nouvelle fonctionnalité.
- Forker le projet et développer votre propre version.
- Contribuer à son évolution.

Pour une modification importante, il est préférable de commencer par ouvrir une discussion ou une issue avant de proposer une pull request.

---

## Licence

Ce projet est distribué sous licence **MIT**.

Vous êtes libre de l'utiliser, le modifier, le distribuer et l'intégrer à vos propres projets, y compris commerciaux, dans le respect des conditions de cette licence.

Consultez le fichier `LICENSE` pour obtenir les informations complètes.

---

## Auteur

**Michel Djossou**

Créateur et développeur de NODUS.

NODUS est né d'un besoin personnel : disposer d'un espace simple pour capturer, organiser et connecter ses idées.

🔗 Application : https://nodus-app-rouge.vercel.app/

---

*An idea is never truly isolated.*
