# Frontend - Interview Preparation Platform

Frontend Next.js 14 avec React, TypeScript et Tailwind CSS pour l'application de préparation aux entretiens.

## 🚀 Démarrage Rapide

### Installation
```bash
npm install
```

### Variables d'Environnement
Créez ou modifiez `.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

### Développement
```bash
npm run dev
```
Accédez à `http://localhost:3000`

### Production
```bash
npm run build
npm start
```

## 📁 Structure

```
src/
├── app/               # App Router (pages)
│   ├── page.tsx       # Page d'accueil
│   ├── layout.tsx     # Layout principal
│   ├── auth/          # Pages auth (signup, login)
│   ├── dashboard/     # Dashboard + sessions
│   └── record/        # Enregistrement média
├── components/        # Composants réutilisables
├── context/           # State management (Zustand)
├── lib/               # Utilities (API client)
└── globals.css        # Styles globaux
```

## 🎯 Pages Principales

### `/` - Accueil
Page d'atterrissage avec CTA pour signup/login

### `/auth/signup` - Inscription
Formulaire d'inscription avec validation

### `/auth/login` - Connexion
Formulaire de connexion

### `/dashboard` - Tableau de Bord
Affiche:
- Statistiques (sessions, score moyen, meilleur score)
- Historique des sessions récentes
- Bouton "Nouvel Enregistrement"

### `/dashboard/session/[id]` - Détails Session
Affiche:
- Lecteur média (audio ou vidéo)
- Scores détaillés
- Recommandations
- Options (supprimer)

### `/record` - Enregistrement
Permet:
- Choisir type (audio ou vidéo)
- Enregistrer directement
- Preview avant envoi
- Upload + analyse

## 🔧 Technologies

- **Next.js 14** - Framework React
- **React 19** - UI
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Zustand** - State management
- **Axios** - HTTP client
- **Lucide React** - Icons
- **js-cookie** - Cookie management

## 🔐 Authentification

- **Storage**: Cookies (via js-cookie)
- **Token**: JWT Bearer
- **State**: Zustand store
- **Auto-redirect**: Protected routes

## 📱 Responsive Design

Pages testées sur:
- ✅ Mobile (320px+)
- ✅ Tablet (768px+)
- ✅ Desktop (1024px+)

## 🚀 Prêt pour montrer au monde!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
