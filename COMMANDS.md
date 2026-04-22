# 🎯 Commandes Essentielles - Interview Preparation Platform

## 🚀 Démarrage Rapide

### 1. Lancer MongoDB (Choisir une option)

**Option A: Local (Windows)**
```bash
mongod
```

**Option B: Docker**
```bash
# Depuis la racine du projet
docker-compose up -d

# Pour arrêter
docker-compose down
```

### 2. Lancer le Backend (Terminal 1)
```bash
cd backend

# Installation (première fois uniquement)
npm install

# Mode développement
npm run dev

# Build production
npm run build

# Production start
npm start

# ✅ Le backend sera sur http://localhost:5000
```

### 3. Lancer le Frontend (Terminal 2)
```bash
cd frontend

# Installation (première fois uniquement)
npm install

# Mode développement
npm run dev

# Build production
npm run build

# Production start
npm start

# ✅ Le frontend sera sur http://localhost:3000
```

---

## 🔧 Commandes Utiles

### Backend

```bash
cd backend

# Développement avec hot reload
npm run dev

# Build TypeScript
npm run build

# Linter check
npm run lint

# Run production build
npm start

# Install new package
npm install PACKAGE_NAME
```

### Frontend

```bash
cd frontend

# Développement avec hot reload
npm run dev

# Build production
npm run build

# Run production
npm start

# Linter check
npm run lint

# Install new package
npm install PACKAGE_NAME
```

---

## 📦 Installation Complète (Première Fois)

```bash
# 1. Clone ou téléchargez le projet
cd mini_proj2

# 2. Frontend
cd frontend
npm install
npm run build
cd ..

# 3. Backend
cd backend
npm install
npm run build
cd ..

# 4. MongoDB (Docker)
docker-compose up -d

# ✅ Prêt à lancer!
```

---

## 💻 Format de Travail Recommandé

Ouvrez **3 terminaux**:

**Terminal 1: MongoDB**
```bash
mongod
# ou
docker-compose up -d
```

**Terminal 2: Backend**
```bash
cd backend
npm run dev
```

**Terminal 3: Frontend**
```bash
cd frontend
npm run dev
```

**Terminal 4 (optionnel): Édition de code**
```bash
code .  # Ouvrir VS Code
```

---

## 🌐 URLs de Développement

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Health**: http://localhost:5000/api/health
- **MongoDB**: localhost:27017

---

## 🔐 Variables d'Environnement

### Backend (.env)
```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/interview-prep
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production_12345
JWT_EXPIRE=7d
```

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

---

## 🐛 Troubleshooting

### "Cannot find module X"
```bash
# Solution: Reinstaller les dépendances
npm install

# Ou nettoyer cache
rm -rf node_modules package-lock.json
npm install
```

### "Port 3000/5000 déjà utilisé"
```bash
# Trouver le processus
lsof -ti:3000  # ou :5000

# Arrêter le processus
kill -9 PROCESS_ID

# Ou changer le port dans .env
PORT=5001
```

### "MongoDB connection error"
```bash
# Vérifier que MongoDB tourne
mongod

# Ou avec Docker
docker-compose up -d

# Vérifier la connexion
mongo
show dbs
```

### "CORS error"
- Vérifiez que le backend tourne sur 5000
- Vérifiez que NEXT_PUBLIC_API_URL est correct
- Vérifiez que CORS est activé dans backend/src/index.ts

### "Build failed: Missing type declarations"
```bash
# Installer les types manquants
npm install --save-dev @types/MODULE_NAME

# Puis rebuild
npm run build
```

---

## 🚀 Déploiement

### Production Build

**Frontend**
```bash
cd frontend
npm run build
npm start
# ou déployer sur Vercel
```

**Backend**
```bash
cd backend
npm run build
npm start
# ou déployer sur Railway/Heroku
```

### Environment Variables Production

**.env (Backend Production)**
```
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/interview-prep
JWT_SECRET=YOUR_SECURE_SECRET_KEY_HERE_VERY_LONG_AND_RANDOM
JWT_EXPIRE=7d
```

---

## 📊 API Endpoints

### Authentication
```bash
POST   /api/auth/signup        # Inscription
POST   /api/auth/login         # Connexion
GET    /api/auth/profile       # Profil (protected)
```

### Sessions
```bash
POST   /api/sessions/upload    # Upload & analyse (protected)
GET    /api/sessions           # Lister sessions (protected)
GET    /api/sessions/stats     # Statistiques (protected)
GET    /api/sessions/:id       # Détails session (protected)
DELETE /api/sessions/:id       # Supprimer session (protected)
```

### Health
```bash
GET    /api/health             # Check server status
```

---

## 🧪 Testing (À implémenter)

```bash
# Backend tests
cd backend
npm test

# Frontend tests (Vitest)
cd frontend
npm test
```

---

## 🔄 Git Workflow

```bash
# Voir la structure
git status

# Ajouter des fichiers
git add .

# Commit
git commit -m "message"

# Push
git push origin main
```

---

## 📝 Fichiers Importants

### Configuration
- `backend/.env` - Variables environnement backend
- `frontend/.env.local` - Variables environnement frontend
- `docker-compose.yml` - Configuration Docker
- `backend/tsconfig.json` - TypeScript config backend
- `frontend/tsconfig.json` - TypeScript config frontend

### Documentation
- `README.md` - Vue d'ensemble
- `QUICK_START.md` - Démarrage rapide
- `PROJECT_SUMMARY.md` - Résumé complet
- `backend/README.md` - Guide backend
- `frontend/README.md` - Guide frontend
- `COMMANDS.md` - Ce fichier!

---

## 🎓 Pour la Soutenance

### Préparer la démo
```bash
# 1. Lancer MongoDB
docker-compose up -d

# 2. Terminal 1: Backend
cd backend && npm run dev

# 3. Terminal 2: Frontend  
cd frontend && npm run dev

# 4. Ouvrir http://localhost:3000 dans le navigateur
```

### Points à montrer
1. Home page élégante
2. Signup/Login fonctionnels
3. Enregistrement audio/vidéo
4. Analyse simulée avec scores
5. Dashboard avec statistiques
6. Responsive design

---

## 💡 Tips & Tricks

### Vue rapide du code
```bash
# Compter les lignes de code
find src -name "*.ts" -o -name "*.tsx" | xargs wc -l

# Voir les dépendances
npm list --depth=0
```

### Nettoyer le cache
```bash
# Frontend
rm -rf frontend/.next
rm -rf frontend/out

# Backend
rm -rf backend/dist
```

### Voir les logs
```bash
# Backend logs
# Dans le terminal du backend, vous verrez:
# Connected to MongoDB
# Server running on http://localhost:5000

# Frontend logs
# Dans le terminal du frontend, vous verrez:
# ready - started server on 0.0.0.0:3000
```

---

## 🎯 Workflow Journalier

**Matin:**
```bash
docker-compose up -d
cd backend && npm run dev &
cd frontend && npm run dev &
# Ouvrir http://localhost:3000
```

**Soir:**
```bash
# Terminer les terminaux (Ctrl+C)
docker-compose down
```

---

## ❓ Questions Fréquentes

**Q: Comment ajouter une nouvelle dependency?**
```bash
npm install PACKAGE_NAME
npm install --save-dev @types/PACKAGE_NAME  # Si TypeScript
```

**Q: Comment réinitialiser la BD?**
```bash
docker-compose down -v  # -v supprime les données
docker-compose up -d
```

**Q: Comment voir les erreurs?**
```
Vérifiez:
1. Terminal backend pour erreurs serveur
2. Console navigateur (F12) pour erreurs frontend
3. MongoDB logs: docker logs interview-prep-mongodb
```

**Q: Données persistantes ou non?**
```
Frontend: Cookies (tokens)
Backend: MongoDB (persistent)
```

---

**Vous êtes prêt à développer! 🚀**

Besoin d'aide? Consultez les READMEs dans chaque dossier.
