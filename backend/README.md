# Backend - Interview Preparation Platform

Backend Express.js avec TypeScript pour l'application de préparation aux entretiens.

## 🚀 Démarrage Rapide

### Installation
```bash
npm install
```

### Variables d'Environnement
Créez un fichier `.env`:
```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/interview-prep
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production_12345
JWT_EXPIRE=7d
```

### Développement
```bash
npm run dev  # Avec hot reload (tsx watch)
```

### Production
```bash
npm run build
npm start
```

## 📁 Structure

```
src/
├── controllers/     # Gestionnaires de routes
├── models/         # Schémas Mongoose
├── routes/         # Définition des routes
├── middleware/     # Middlewares Express
├── services/       # Logique métier
├── analysis/       # Module d'analyse (simulation IA)
├── utils/          # Utilities (JWT, etc.)
└── index.ts        # Entrée principale
```

## 📡 API Endpoints

### Authentication
- `POST /api/auth/signup` - Inscription
- `POST /api/auth/login` - Connexion
- `GET /api/auth/profile` - Profil utilisateur (protected)

### Sessions
- `POST /api/sessions/upload` - Upload + analyse
- `GET /api/sessions` - Lister les sessions (protected)
- `GET /api/sessions/stats` - Statistiques (protected)
- `GET /api/sessions/:id` - Détails d'une session (protected)
- `DELETE /api/sessions/:id` - Supprimer une session (protected)

## 🔧 Technologies

- Express.js 4
- MongoDB + Mongoose
- JWT + bcryptjs
- Multer (file uploads)
- TypeScript
- tsx (development)

## 📦 Dépendances Clés

```json
{
  "express": "^4.18.2",
  "mongoose": "^7.5.0",
  "bcryptjs": "^2.4.3",
  "jsonwebtoken": "^9.0.2",
  "multer": "^1.4.5-lts.1",
  "dotenv": "^16.3.1",
  "cors": "^2.8.5"
}
```

## 🔌 Intégration Docker

```bash
docker-compose up -d
```

Ce sera démarrer:
- MongoDB (port 27017)
- Backend (port 5000)

## 🤖 Module Analyse

Le système d'analyse est structuré pour la future intégration IA:

**Actuellement**: Simulation réaliste
- `src/analysis/audioAnalysis.ts` - Simule analyse vocale
- `src/analysis/videoAnalysis.ts` - Simule analyse vidéo  
- `src/analysis/analyzer.ts` - Orchestrateur

**Futur**: Remplacer par vrais APIs ML
- OpenAI Whisper pour transcription
- Google Cloud Vision pour vidéo
- ou modèles locaux

## 🧪 Tests

```bash
# TODO: Ajouter tests unitaires
npm test
```

## 📊 Performance

- Multer limite: 500MB par fichier
- JWT expiration: 7 jours
- MongoDB indexing sur userId pour requêtes rapides

## 🔐 Sécurité

-  Mots de passe hashés (salt rounds: 10)
- JWT validation sur routes protégées
- CORS activé
- Validation des files types
- Environment variables sensibles

## ⚠️ Notes Importantes

1. Changez `JWT_SECRET` en production
2. Configurez `MONGODB_URI` selon votre environnement
3. Les uploads retourne une URL relative `/uploads/filename`
4. Implémenter la suppression de fichiers lors de la suppression de session

## 📚 Documentation Utile

- [Express.js Docs](https://expressjs.com/)
- [Mongoose Docs](https://mongoosejs.com/)
- [Multer Docs](https://github.com/expressjs/multer)
- [JWT.io](https://jwt.io/)

## 🐛 Troubleshooting

### MongoDB ne se connecte pas
```bash
# Vérifiez que MongoDB tourne
mongod

# Ou avec Docker
docker-compose up -d mongodb
```

### Erreur "Port already in use"
Changez le PORT dans .env ou tuez le processus:
```bash
lsof -ti:5000 | xargs kill -9
```

### Erreur "CORS"
Vérifiez que `cors` est activé dans index.ts

---

**Prêt pour l'intégration IA! 🚀**
