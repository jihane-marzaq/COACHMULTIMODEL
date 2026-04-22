# Interview Preparation Platform 🎤

Une application web complète et professionnelle pour la préparation aux entretiens d'embauche avec enregistrement audio/vidéo, analyse simulée en IA, et tableau de bord interactif.

## 🌟 Fonctionnalités Principales

- **👤 Authentification Complète**: Inscription, connexion sécurisée avec JWT
- **🎤 Enregistrement Audio/Vidéo**: Enregistrement direct dans le navigateur avec preview
- **📊 Analyse Simulée**: Score global, analyse vocale, présence vidéo, retours détaillés  
- **💾 Stockage Sécurisé**: MongoDB pour les utilisateurs et sessions
- **📈 Tableau de Bord Complet**: Historique des sessions, statistiques, progression
- **🎨 Design Moderne**: Interface élégante, responsive, style startup IA
- **🔒 Structure Prête pour l'IA**: Code organisé pour intégration future de modèles ML

## 🏗️ Architecture

```
mini_proj2/
├── frontend/           # Next.js + React + Tailwind
│   ├── src/app/       # Pages (auth, dashboard, record, sessions)
│   ├── src/components/
│   ├── src/context/   # State management (Zustand)
│   └── src/lib/       # API client, utilities
├── backend/           # Express.js + TypeScript
│   ├── src/
│   │   ├── controllers/  # Route handlers
│   │   ├── models/       # Mongoose schemas
│   │   ├── services/     # Business logic
│   │   ├── analysis/     # Simulation layer (prête pour IA)
│   │   ├── middleware/   # Auth, errors
│   │   └── routes/       # API routes
│   └── uploads/       # Fichiers médias
└── docker-compose.yml # Orchestration
```

## 🚀 Démarrage Rapide

### Prérequis
- Node.js 18+
- MongoDB Local ou Docker
- npm ou yarn

### Installation

#### 1. Frontend
```bash
cd frontend
npm install
npm run dev
```
Le frontend sera accessible à `http://localhost:3000`

#### 2. Backend
```bash
cd backend
npm install
npm run dev
```
Le backend sera accessible à `http://localhost:5000`

#### 3.  MongoDB (Option 1: Local)
```bash
mongod
```

#### 3. MongoDB (Option 2: Docker)
```bash
docker-compose up -d
```

### Variables d'Environnement

**Backend (.env)**
```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/interview-prep
JWT_SECRET=your_super_secret_jwt_key_12345
JWT_EXPIRE=7d
```

**Frontend (.env.local)**
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

## 📖 Workflow Utilisateur

1. **Inscription**: L'utilisateur crée un compte
2. **Connexion**: Authentification sécurisée avec JWT
3. **Enregistrement**: Enregistre son audio/vidéo directement dans le navigateur
4. **Envoi**: Upload du fichier au backend
5. **Analyse**: Traitement simulé avec scores et recommandations
6. **Résultats**: Visualisation des résultats détaillés
7. **Suivi**: Dashboard avec historique et statistiques

## 📊 Analyse Simulée

Le système simule une analyse réaliste:

### Audio Analysis
- Score vocal (0-10)
- Rythme de parole (lent/normal/rapide)
- Hésitations (comptage)
- Clarté vocale
- Confiance (%) 

### Video Analysis
- Score vidéo (0-10)
- Contact oculaire (pauvre/moyen/bon/excellent)
- Posture (pauvre/moyen/bon/excellent)
- Expressions faciales
- Gestes (comptage)

### Feedback Généré
Recommandations contextuelles basées sur les scores:
- "Vous parlez trop vite, essayez de ralentir"
- "Excellent contact oculaire!"
- "Améliorez votre posture"
- etc.

## 🔧 Structure du Code - Prêt pour l'IA

Les fonctions d'analyse sont structurées pour intégrer facilement des modèles ML:

**Backend - Services d'Analyse**
```typescript
// src/analysis/audioAnalysis.ts
export const analyzeAudio = async (audioPath: string, duration: number) => {
  // Actuellement: Simule les résultats
  // Futur: Intégrer API IA (OpenAI, Hugging Face, etc.)
  return { voiceScore, speakingPace, hesitations, ... }
}

// src/analysis/videoAnalysis.ts
export const analyzeVideo = async (videoPath: string, duration: number) => {
  // Actuellement: Simule les résultats
  // Futur: Intégrer modèle Vision (OpenAI, Google Cloud, etc.)
  return { videoScore, eyeContact, posture, ... }
}
```

## 🎨 Design UI/UX

- **Palette**: Bleu, Mauve, Blanc (style moderne SaaS)
- **Components**: Cards élégantes, graphiques simples
- **Animations**: Transitions fluides, loading state, feedback visual
- **Responsive**: Mobile-first, desktop optimisé
- **Accessibilité**: Sémantique HTML, contraste suffisant

## 💾 Base de Données

### Collections
- **Users**: Utilisateurs avec mot de passe hashé
- **Sessions**: Enregistrements, métadonnées, résultats d'analyse

### Schémas
```typescript
User {
  username, email, password (hashed), fullName, avatar, timestamps
}

Session {
  userId, title, description, mediaType, mediaPath, duration,
  analysisResult { overallScore, voiceScore, videoScore, feedback, ... },
  timestamps
}
```

## 🔐 Sécurité

- ✅ Mots de passe hashés avec bcryptjs
- ✅ JWT pour l'authentification
- ✅ Validation des entrées
- ✅ CORS configuré
- ✅ Fichiers uploadés stockés sécurisé

## 📈 Fonctionnalités Futures

- [ ] Intégration OpenAI/GPT pour analyse de contenu
- [ ] Intégration Google Cloud Vision pour analyse vidéo
- [ ] Export PDF des résultats
- [ ] Comparaison entre sessions
- [ ] Recommendations basées sur IA
- [ ] Integration calendrier (mock interviews)

## 🛠️ Commandes Utiles

### Frontend
```bash
npm run dev      # Mode développement
npm run build    # Production build
npm run start    # Production start
npm run lint     # ESLint check
```

## 📞 Support

Si vous rencontrez des problèmes:
1. Vérifiez que MongoDB est lancé
2. Vérifiez les variables d'environnement
3. Consultez les logs du terminal
4. Vérifiez les erreurs dans la console (DevTools)

## 📜 License

MIT

---

**Prêt pour la soutenance! 🎓**

Cette application démontre:
- Architecture full-stack profesionnelle
- Best practices en développement
- Scalabilité et maintenabilité
- Design moderne et UX fluide
- Securité et authentification
