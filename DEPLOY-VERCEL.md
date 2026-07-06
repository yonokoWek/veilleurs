# Déploiement gratuit sur Vercel — Veilleurs

Ce guide déploie l'application **Veilleurs** (PWA de prière) sur Vercel gratuitement,
avec HTTPS automatique et déploiement continu depuis GitHub.

## Prérequis

- Un compte **GitHub** gratuit (https://github.com)
- Un compte **Vercel** gratuit (https://vercel.com — « Sign Up with GitHub »)
- Le code du projet sur votre machine

## Ce qui fonctionne sur Vercel

| Fonction | Sur Vercel |
|----------|:---:|
| Mode hors-ligne (PWA, service worker) | ✅ |
| Reconnaissance vocale (Web Speech API) | ✅ |
| Extraction PDF / DOCX (dans le navigateur) | ✅ |
| Bibliothèque + session + minuteur | ✅ |
| Partage QR / Web Share / Export-Import JSON | ✅ |
| Installation comme app native | ✅ |
| Découpage IA intelligent des titres | ⚠️ Optionnel (voir ci-dessous) |

> **À propos de l'IA** : le découpage intelligent utilise le SDK `z-ai-web-dev-sdk`.
> Sans configuration, l'app utilise automatiquement le découpage heuristique
> (un sujet par paragraphe) — l'app reste 100 % fonctionnelle. Pour activer l'IA,
> ajoutez les variables `ZAI_BASE_URL` et `ZAI_API_KEY` (étape 4 optionnelle).

---

## Étape 1 — Pousser le code sur GitHub

1. Créez un nouveau dépôt sur GitHub (ex. `veilleurs`), **sans** README ni .gitignore.

2. Sur votre machine, dans le dossier du projet :

```bash
git init                 # si ce n'est pas déjà un dépôt
git add -A
git commit -m "Veilleurs — app de prière PWA"
git branch -M main
git remote add origin https://github.com/VOTRE-USER/veilleurs.git
git push -u origin main
```

> Vérifiez que `.gitignore` ignore bien `node_modules`, `.env`, `.next`, `.z-ai-config`
> (c'est déjà le cas dans ce projet) — vous ne devez **jamais** pousser de clé API.

---

## Étape 2 — Importer le projet sur Vercel

1. Allez sur https://vercel.com/new
2. Cliquez **« Import Git Repository »** → autorisez Vercel à accéder à GitHub
3. Sélectionnez votre dépôt `veilleurs`

Vercel détecte automatiquement Next.js. **Ne modifiez pas les paramètres par défaut** :

- Framework Preset : **Next.js**
- Build Command : (laisser vide → Vercel utilise `next build`)
- Output Directory : (laisser par défaut)
- Install Command : (laisser par défaut)

---

## Étape 3 — Variables d'environnement (étape clé)

Dans la section **« Environment Variables »** de l'écran d'import :

### Obligatoire : aucune
L'app n'a **aucune variable obligatoire** — elle fonctionne immédiatement.

### Optionnel (pour activer le découpage IA)

Si vous disposez de credentials Z.ai, ajoutez :

| Name | Value |
|------|-------|
| `ZAI_BASE_URL` | `https://internal-api.z.ai/v1` (ou votre endpoint) |
| `ZAI_API_KEY` | votre clé API |

> Sans ces variables, l'app utilise le découpage heuristique — c'est parfaitement bien.

---

## Étape 4 — Déployer

Cliquez **« Deploy »**.

- Le build prend ~1-2 minutes
- À la fin, Vercel vous donne une URL : `https://veilleurs-votre-user.vercel.app`
- HTTPS est **automatique** (certificat Let's Encrypt géré par Vercel)

Ouvrez l'URL : l'app est en ligne. 🎉

---

## Étape 5 — (Recommandé) Nom de domaine personnalisé

1. Dans le dashboard Vercel → votre projet → **Settings → Domains**
2. Ajoutez votre domaine (ex. `veilleurs.exemple.com`)
3. Chez votre registrar, ajoutez un enregistrement :
   - `CNAME veilleurs → cname.vercel-dns.com`
   (ou `A @ → 76.76.21.21` pour la racine)
4. Vercel configure le HTTPS automatiquement (~1-2 min)

---

## Déploiements ultérieurs (automatiques)

Chaque `git push` sur la branche `main` déclenche un **re-déploiement automatique**.
Les pull requests créent des aperçus (preview deployments) isolés.

Pour déployer une correction sans passer par Git, installez la Vercel CLI :

```bash
npm i -g vercel
cd votre-projet
vercel          # déploiement de preview
vercel --prod   # déploiement en production
```

---

## Limites du plan gratuit Vercel (Hobby)

- **Bande passante** : 100 Go / mois (largement suffisant pour une PWA)
- **Builds** : 6000 minutes / mois
- **Fonctions serverless** : durée max 30s par appel (notre route est réglée sur 30s)
- **Pas de base de données** : non nécessaire ici (tout est en IndexedDB côté navigateur)

---

## Dépannage

| Problème | Solution |
|----------|----------|
| Le build échoue | Vérifiez les logs dans le dashboard Vercel ; en local lancez `bun run build` |
| La caméra (scan QR) ne s'ouvre pas | Normal en HTTP — il faut HTTPS (Vercel le fournit automatiquement) |
| L'IA ne raffine pas les titres | Variables `ZAI_*` non configurées — c'est normal, l'app utilise le mode heuristique |
| « Service worker » ne s'enregistre pas | Vérifiez que vous êtes en HTTPS (Vercel : oui) |

---

## Vérification post-déploiement

Ouvrez votre URL Vercel et confirmez :
- ✅ L'app s'affiche
- ✅ Le cadenas HTTPS est présent
- ✅ Vous pouvez ajouter un sujet (voix / PDF / texte)
- ✅ Le minuteur de session décompte
- ✅ Le bouton « Partager » ouvre le dialogue QR
- ✅ Le mode hors-ligne : coupez le réseau, rechargez → l'app fonctionne encore
