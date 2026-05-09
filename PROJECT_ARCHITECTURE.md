# 📋 PrepInterview - Architecture Complète du Projet

## 🏗️ Vue d'ensemble du projet
**PrepInterview** est une plateforme d'entraînement aux entretiens avec analyse IA. Elle permet aux utilisateurs de:
- Enregistrer des vidéos/audios d'entraînement
- Recevoir des analyses automatisées (posture, voix, contenu)
- Voir un historique et des statistiques de performance
- Discuter avec un coach IA en temps réel

**Stack technologique:**
- Frontend: Next.js 14+ (React, TypeScript, Tailwind CSS, shadcn/ui)
- Backend: Express.js (Node.js, TypeScript)
- Database: MongoDB + Mongoose
- Auth: JWT + bcryptjs
- Storage: Local file uploads

---

## 📁 STRUCTURE DU PROJET COMPLÈTE

### 🎯 RACINE DU PROJET
```
mini_proj2/
├── .github/
│   └── copilot-instructions.md     # Instructions spécifiques au projet
├── docker-compose.yml               # Orchestration MongoDB + services
├── COMMANDS.md                       # Commandes utiles
├── QUICK_START.md                    # Guide de démarrage rapide
├── README.md                         # Documentation principale
└── setup.sh                          # Script d'installation initial
```

---

## 🖥️ BACKEND (Express.js + Node.js)

### 📂 Structure du Backend
```
backend/
├── package.json                      # Dépendances et scripts
├── tsconfig.json                     # Configuration TypeScript
├── Dockerfile                        # Image Docker pour le backend
├── README.md                         # Documentation backend
├── uploads/                          # Dossier stockage des fichiers médias
└── src/
    ├── index.ts                      # Point d'entrée principal
    ├── controllers/                  # Logique des routes
    ├── models/                       # Schémas MongoDB
    ├── services/                     # Logique métier
    ├── routes/                       # Définitions des routes API
    ├── middleware/                   # Middleware Express (auth, etc.)
    ├── analysis/                     # Modules d'analyse IA
    └── utils/                        # Utilitaires
```

### 🔧 FICHIERS CLÉS DU BACKEND

#### 1️⃣ **src/index.ts** - Point d'entrée principal
```typescript
// Initialise Express
// Connecte MongoDB
// Configure CORS et middleware
// Charge les routes
// Démarre le serveur sur PORT 5000

Imports clés:
- express, cors, mongoose
- routes: authRoutes, sessionRoutes, chatRoutes, audioRoutes
- middleware

Routes principales:
- POST   /api/auth/signup     - Créer un compte
- POST   /api/auth/login      - Se connecter
- POST   /api/sessions/upload - Uploader audio/vidéo
- GET    /api/sessions        - Lister les sessions
- GET    /api/sessions/:id    - Détails d'une session
- DELETE /api/sessions/:id    - Supprimer une session
- GET    /api/chat            - Intégration coach IA
- POST   /api/audio/analyze   - Analyser audio
- GET    /api/health          - Vérifier santé du serveur
```

---

### 📦 MODÈLES MONGODB (src/models/)

#### **User.ts** - Modèle utilisateur
```typescript
Interface IUser {
  _id?: string
  username: string         // Unique, lowercase
  email: string           // Unique, lowercase, validé
  password: string        // Hashé avec bcryptjs (salt=10)
  fullName: string        // Nom complet
  avatar?: string         // URL avatar (optionnel)
  createdAt?: Date
  updatedAt?: Date
  
  // Méthodes
  comparePassword(pwd: string): Promise<boolean>
}

Validations:
- Email: pattern regex
- Password: min 6 caractères
- Hooks: Hash password avant save
```

#### **Session.ts** - Modèle session d'entraînement
```typescript
Interface ISession {
  _id?: string
  userId: string          // Référence user
  title: string           // Titre (ex: "Interview Amazon")
  description?: string    // Notes libres
  mediaType: 'audio'|'video'
  mediaPath: string       // Chemin fichier (uploads/uuid.ext)
  mediaUrl?: string       // URL publique (/uploads/...)
  duration: number        // En secondes
  analysisResult: {
    overallScore: number      // 0-10
    voiceScore: number        // 0-10
    videoScore?: number       // 0-10
    speakingPace: 'slow'|'normal'|'fast'
    hesitations: number       // Nombre détecté
    eyeContact?: 'poor'|'average'|'good'|'excellent'
    confidence: number        // 0-100%
    feedback: string[]        // Tableau conseil
  }
  status: 'processing'|'completed'|'failed'
  createdAt?: Date
  updatedAt?: Date
}

Schéma MongoDB:
- Index sur userId pour recherche rapide
- timestamps: true (createdAt, updatedAt auto)
```

---

### 🎯 SERVICES (src/services/) - Logique métier

#### **sessionService.ts**
```typescript
Fonctions principales:

1. createSession(userId, title, desc, mediaType, mediaPath, duration)
   → Lance l'analyse (performAnalysis)
   → Sauve en BD
   → Retourne ISession

2. getUserSessions(userId)
   → Retourne toutes sessions utilisateur (triées par date DESC)

3. getSessionById(sessionId, userId)
   → Retourne détails d'une session
   → Vérifie propriété (userId)

4. deleteSession(sessionId, userId)
   → Supprime la session
   → Retourne l'objet supprimé

5. getSessionStats(userId)
   → Calcule stats:
     - totalSessions: count
     - averageScore: moyenne
     - bestScore: maximum
     - recentSessions: 5 derniers
```

#### **authService.ts**
```typescript
Gestion authentification:

1. signup(username, email, password, fullName)
   → Vérifie unicité email/username
   → Hash password (bcryptjs)
   → Crée document User

2. login(email, password)
   → Récupère User avec password (select: false)
   → Vérifie password (comparePassword)
   → Génère JWT token

3. verifyToken(token)
   → Valide signature JWT
   → Retourne user data
```

#### **chatService.ts**
```typescript
Coach IA intégré:

Appelle Groq API (LLM):
- Endpoint: https://api.groq.com/openai/v1/chat/completions
- Model: mixtral-8x7b-32768
- Timeout: 10s

Fallback local:
- Si Groq échoue, utilise réponses génériques
```

#### **audioService.ts**
```typescript
Analyse audio (Ollama):

1. analyzeAudio(filePath)
   → Lance Python script (Ollama)
   → Timeout: 30 secondes
   → Retourne: { transcription, analysis }

Gère erreur timeout avec feedback fallback
```

---

### 🔍 ANALYSE IA (src/analysis/)

#### **analyzer.ts** - Orchestrateur principal
```typescript
export performAnalysis(config)
  - mediaType: 'audio'|'video'
  - mediaPath: string
  - duration: number

Logique:
1. Si video:
   → analyzeVideoPosture(path)
   → Retourne posture score, eye contact, feedback
2. Si audio:
   → analyzeAudio(path)
   → Retourne transcription + analyse contenu

Retourne objet IAnalysisResult complet
```

#### **videoAnalysis.ts** - Analyse posture vidéo
```typescript
analyzeVideoPosture(videoPath)
  
Traitement:
1. Extrait frames de la vidéo (toutes les 0.5s)
2. Pour chaque frame:
   - Détecte points de pose (OpenCV)
   - Classifie posture (CNN model)
   - Calcule confiance
3. Moyenne les résultats
4. Génère feedback personnalisé

Retourne:
{
  avg_posture_score: 7.5,           // 0-10
  dominant_label: 'good',            // Classification
  avg_confidence: 0.94,              // 0-1
  feedback: [...],                   // Conseils
  frames_analyzed: 120,
  avg_probabilities: {...}
}
```

#### **audioAnalysis.ts** - Analyse audio (Ollama)
```typescript
analyzeAudio(filePath)

Processus:
1. Envoie audio à Ollama server local
2. Reçoit transcription + analyse
3. Extrait: speaking pace, hesitations, confidence
4. Génère feedback

Retourne structure voiceScore, feedback[], etc
```

---

### 🚀 ROUTES API (src/routes/)

#### **authRoutes.ts**
```
POST   /signup
  Body: { username, email, password, fullName }
  Response: { success, user, token }

POST   /login
  Body: { email, password }
  Response: { success, user, token }
```

#### **sessionRoutes.ts**
```
POST   /upload (auth required)
  Multer: Upload media file
  Body: { title, description, mediaType, duration }
  → Analyse la vidéo (posture)
  → Sauve session BD
  Response: { success, data: session }

GET    / (auth required)
  Response: { success, data: sessions[] }

GET    /stats (auth required)
  Response: { success, data: { totalSessions, avgScore, bestScore, recentSessions } }

GET    /:sessionId (auth required)
  Response: { success, data: session }

DELETE /:sessionId (auth required)
  Response: { success, message }
```

#### **chatRoutes.ts**
```
POST   /coach (auth required)
  Body: { message: string }
  → Appelle Groq API
  Response: { reply, source: 'cloud'|'fallback' }
```

#### **audioRoutes.ts**
```
POST   /analyze (multer)
  Upload: fichier audio
  → Lance analyzeAudio
  Response: { success, data: analysisResult }
```

---

### 🔐 MIDDLEWARE (src/middleware/)

#### **auth.ts**
```typescript
interface AuthenticatedRequest extends Request {
  userId?: string
}

Middleware authenticate:
1. Récupère token de header Authorization: "Bearer <token>"
2. Valide token JWT
3. Extrait userId
4. Passe au controller suivant
5. Si erreur: 401 Unauthorized
```

---

## 🎨 FRONTEND (Next.js 14+)

### 📂 Structure du Frontend
```
frontend/
├── package.json                      # Dépendances npm
├── tsconfig.json                     # Config TypeScript
├── next.config.ts                    # Config Next.js
├── tailwind.config.ts                # Config Tailwind CSS
├── postcss.config.mjs                # Config PostCSS
├── eslint.config.mjs                 # Config ESLint
├── AGENTS.md                         # Instructions agents IA
├── CLAUDE.md                         # Notes développeur
├── public/                           # Assets statiques
│   ├── background-gold.png           # Fond d'écran
│   └── ...
├── app/                              # App Router (Next.js)
│   ├── layout.tsx                    # Layout root
│   ├── page.tsx                      # Page d'accueil
│   ├── globals.css                   # Styles globaux
│   ├── auth/                         # Pages authentification
│   │   ├── layout.tsx
│   │   ├── login/
│   │   │   └── page.tsx
│   │   └── signup/
│   │       └── page.tsx
│   ├── dashboard/                    # Pages tableau de bord
│   │   ├── layout.tsx
│   │   ├── page.tsx                  # Vue sessions
│   │   └── session/
│   │       └── [sessionId]/
│   │           └── page.tsx          # Détails session
│   └── record/                       # Pages enregistrement
│       ├── page.tsx                  # Sélection mode
│       └── audio/
│           └── page.tsx              # Enregistrement audio
├── src/
│   ├── components/                   # Composants réutilisables
│   │   ├── AuthInitializer.tsx       # Init auth au démarrage
│   │   └── InterviewCoachChat.tsx    # Chat coach IA
│   ├── context/                      # Context API + Zustand
│   │   └── authStore.ts              # Store authentification
│   └── lib/
│       └── api.ts                    # Client API (axios)
```

---

### 🎯 PAGES PRINCIPALES (app/)

#### **layout.tsx** - Layout root
```typescript
Imports: 
- AuthInitializer: Init auth au load
- InterviewCoachChat: Panneau chat global
- globals.css: Styles Tailwind

Structure:
<html>
  <body>
    <AuthInitializer />
    {children}
    <InterviewCoachChat />
  </body>
</html>

Metadata:
- title: "PrepInterview - Master Your Interview Skills"
- description: "Practice with AI-powered interview feedback"
```

#### **page.tsx** - Page d'accueil
```typescript
Sections:
1. Navigation (logo, menu)
   - Si authentifié: Dashboard + Get Started
   - Sinon: Sign In + Sign Up

2. Hero section
   - Titre: "Master Your Interview Skills"
   - CTA: "Start Free" ou "Start Recording"

3. Features (grid 3 colonnes)
   - Audio Recording
   - Video Recording
   - Performance Analytics
   - (+ plus de features)

Routing:
- [getStarted]: /auth/signup ou /record
- [signIn]: /auth/login
```

---

#### 🔐 **auth/** - Pages authentification

##### **auth/login/page.tsx**
```typescript
Formulaire:
- email (input)
- password (input)
- "Sign In" button

Logique:
1. Validation champs
2. POST /api/auth/login
3. Save token cookie
4. useAuthStore.setToken()
5. Redirect /dashboard

Erreurs affichées: "Invalid email/password"
```

##### **auth/signup/page.tsx**
```typescript
Formulaire:
- username (input)
- email (input)
- password (input)
- fullName (input)
- "Sign Up" button

Logique:
1. Validation champs
2. POST /api/auth/signup
3. Save token
4. useAuthStore.setToken()
5. Redirect /dashboard

Erreurs: "Email déjà utilisé", etc
```

---

#### 📊 **dashboard/** - Tableau de bord

##### **dashboard/page.tsx**
```typescript
Composant DashboardPage:

État (useState):
- sessions: Session[]
- stats: { totalSessions, averageScore, bestScore }
- loading: boolean

Effet (useEffect):
- Fetch /api/sessions
- Fetch /api/sessions/stats

Layout:
1. Header
   - Logo + titre
   - Welcome {user.fullName}
   - Sign Out button

2. Statistiques (3 cartes)
   - Total Sessions
   - Average Score
   - Best Score

3. Bouton "+ New Recording"
   → Navigate /record

4. Tableau sessions
   - Colonnes: titre, type (audio/video), date, actions
   - Actions: Play (→ /dashboard/session/{id}), Delete
   - Si vide: "No sessions yet"

Interactivité:
- handleDelete: DELETE /api/sessions/{id}
```

##### **dashboard/session/[sessionId]/page.tsx**
```typescript
Composant SessionDetailPage:

Affiche:
1. Titre session
2. Lecteur vidéo/audio
3. Analyse résultats:
   - Overall Score (grand)
   - Voice/Video scores
   - Speaking Pace, Eye Contact
   - Confidence %
   - Feedback points

4. Boutons:
   - Re-record (→ /record)
   - Download (fichier media)
   - Delete
   - Back (→ /dashboard)
```

---

#### 🎥 **record/** - Enregistrement

##### **record/page.tsx** - Sélecteur de mode
```typescript
Composant RecordPage:

Layout:
1. Header (même que dashboard)
2. Titre: "Choose Your Interview Type"
3. 2 boutons: Mode Audio ou Mode Vidéo

Actions:
- Audio: router.push('/record/audio')
- Video: Demande permission caméra + micro
  (Lance enregistrement inline)

Questions:
- Affiche question courante (QUESTIONS_BY_TRACK)
- Exemple: "Tell me about yourself"
- Changeable via dropdown

Enregistrement vidéo:
- MediaRecorder API
- Affiche timer
- Boutons: Start/Stop
- Playback avec <video>
- Upload button → POST /api/sessions/upload
```

##### **record/audio/page.tsx** - Enregistrement audio
```typescript
Composant AudioRecordPage:

État:
- isRecording: boolean
- recordedSeconds: number
- playbackUrl: string
- isUploading: boolean
- error: string

Logique:
1. getUserMedia({ audio: true })
   → MediaRecorder
2. Start: record.start()
   → Timer increment
3. Stop: record.stop()
   → Blob création
   → setPlaybackUrl (audio element)
4. Upload:
   → FormData:
     - media: blob
     - title: "Audio Interview"
     - description: "Recorded from audio mode"
     - mediaType: "audio"
     - duration: recordedSeconds
   → POST /api/sessions/upload
   → router.push(/dashboard/session/{id})

UI:
- Timer display
- Recording button (pulsing when recording)
- Audio playback
- Upload + Clear buttons
- Error message display
```

---

### 🧠 CONTEXTE & STORES (src/context/)

#### **authStore.ts** - Zustand store
```typescript
Interface User:
{
  id: string
  username: string
  email: string
  fullName: string
}

Interface AuthStore:
- user: User | null
- token: string | null
- isAuthenticated: boolean
- isLoading: boolean

Méthodes:
- setUser(user): Maj utilisateur
- setToken(token): Maj token + cookies
- setIsAuthenticated(bool): Maj state
- setLoading(bool): Maj loading
- logout(): Efface tout
- initAuth(): Charge token cookies au démarrage

Persistance: Cookies (auth_token, expires 7 jours)
```

---

### 📡 API CLIENT (src/lib/api.ts)

#### **Configuration**
```typescript
API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'

Clients axios:
1. apiClient (timeout: 8s)
   - Pour requêtes normales
2. chatClient (timeout: 10s)
   - Pour chat coach IA (Groq rapide)

Interceptors:
- Request: Ajoute token JWT
- Response: Gère erreurs ECONNABORTED

Interfaces TypeScript:
- ApiEnvelope<T>: Enveloppe réponse { success, data, message }
- ChatResponse: { reply, source }
- AudioAnalysisResult: { transcription, analysis, source }
```

---

### 🎨 COMPOSANTS (src/components/)

#### **AuthInitializer.tsx**
```typescript
useEffect hook:
- Au montage: Récupère token cookie
- Appelle useAuthStore.setToken()
- Met à jour isAuthenticated

Placement: root layout
→ S'exécute une fois au chargement page
```

#### **InterviewCoachChat.tsx**
```typescript
Panneau chat flotant:

État:
- messages: { role, content }[]
- isOpen: boolean
- isLoading: boolean
- input: string

Logique:
1. Utilisateur tape message
2. POST /api/chat/coach
3. Groq retourne réponse
4. Affiche dans panneau
5. Fallback si erreur

UI:
- Panneau bottom-right flotant
- Toggle button (minimize/expand)
- Chat histoire
- Input field
- Send button
```

---

## 🔄 FLUX DE DONNÉES

### Flux d'enregistrement audio:
```
1. Utilisateur → /record/audio
   ↓
2. MediaRecorder.getUserMedia({ audio })
   ↓
3. Enregistrement blob audio
   ↓
4. Upload:
   FormData {
     media: Blob
     title, description, mediaType, duration
   }
   ↓
5. Backend POST /api/sessions/upload
   ↓
6. Multer sauve file → /uploads/uuid.webm
   ↓
7. analyzeAudio(path) → Ollama
   ↓
8. sessionService.createSession()
   → Sauve MongoDB
   ↓
9. Frontend reçoit { data: session }
   ↓
10. router.push(/dashboard/session/{id})
```

### Flux d'enregistrement vidéo:
```
1. Utilisateur → /record (vidéo mode)
   ↓
2. MediaRecorder.getUserMedia({ video, audio })
   ↓
3. Sélectionne question
   ↓
4. Enregistrement blob vidéo
   ↓
5. Upload même que audio
   ↓
6. analyzeVideoPosture(path) → OpenCV/CNN
   ↓
7. Retourne posture score, eye contact
   ↓
8. Session créée avec analyse
   ↓
9. Redirect dashboard
```

### Flux authentification:
```
1. User → /auth/signup
   ↓
2. Rempli form + Submit
   ↓
3. POST /api/auth/signup
   ↓
4. Backend:
   - Hash password (bcryptjs)
   - Crée User MongoDB
   - Génère JWT token
   ↓
5. Frontend:
   - Reçoit { token, user }
   - useAuthStore.setToken(token)
   - Cookie auth_token
   ↓
6. router.push(/dashboard)
   ↓
7. AuthInitializer charge token
   ↓
8. isAuthenticated = true
```

### Flux chat coach IA:
```
1. InterviewCoachChat.tsx montée
   → Affiche panneau
   ↓
2. Utilisateur tape message
   ↓
3. POST /api/chat/coach
   Body: { message }
   ↓
4. Backend appelle Groq API
   ↓
5. Reçoit réponse LLM
   ↓
6. Retourne { reply, source: 'cloud'|'fallback' }
   ↓
7. Frontend affiche dans chat
```

---

## 🎨 DESIGN & STYLING

### Tailwind Configuration
```
Colors:
- Primary: Amber (warmth, professionalism)
  - amber-400, amber-500: Main accent
  - amber-100, amber-50: Light text
- Background: Dark
  - black/80: Headers
  - [#111016]: Cards
  - [#050407]: Deep dark
  - Opacity overlays: black/60, black/70

Fonts:
- Sans: Geist (--font-geist-sans)
- Mono: Geist Mono (--font-geist-mono)

Spacing:
- padding: 6, 8 (header)
- gap: 2, 3, 4, 8 (spacing components)
- rounded: 2xl, 3xl (borders)

Effets:
- Shadows: shadow-[0_0_20px_rgba(250,204,21,0.7)] (glow effect)
- Borders: border-amber-500/25
- Gradients: from-amber-400 to-amber-500
```

### Composants shadcn/ui
(Framework adapté Tailwind)
- Buttons
- Inputs
- Cards
- Modals
- Etc.

---

## 🚀 POINTS DE MODIFICATION POSSIBLES

### 🎨 Design:
1. **Colors**: Modifier Tailwind config → Changer amber → autre couleur
2. **Layout**: Changer grille 3 colonnes → responsive
3. **Fonts**: Changer Geist → autre font Google
4. **Animations**: Ajouter Framer Motion transitions

### 🔧 Fonctionnalités:
1. **Upload**: Ajouter dropzone, preview avant upload
2. **Analysis**: Intégrer vrais modèles IA (OpenAI, Groq)
3. **Chat**: Custom system prompt pour coach
4. **Export**: Ajouter PDF reports, export data
5. **Partage**: Share sessions, invite friends

### 📊 Analytics:
1. Ajouter graphiques performance
2. Comparaison sessions
3. Trending improvements

### 🔒 Sécurité:
1. 2FA (two-factor auth)
2. Session timeout
3. Rate limiting API

---

## 📦 DÉPENDANCES PRINCIPALES

### Backend (backend/package.json)
```
Runtime:
- express: 4.18.2 (Web framework)
- mongoose: 7.5.0 (MongoDB ODM)
- bcryptjs: 2.4.3 (Password hashing)
- jsonwebtoken: 9.0.2 (JWT auth)
- cors: 2.8.5 (Cross-origin)
- multer: 1.4.5-lts.1 (File upload)
- dotenv: 16.3.1 (Env vars)
- uuid: 9.0.0 (Unique IDs)
- axios: 1.15.0 (HTTP client)
- openai: 6.33.0 (OpenAI SDK)

Dev:
- typescript: 5.2.2
- tsx: 3.14.0 (TS executor)
- @types/*: Type definitions
```

### Frontend (frontend/package.json)
```
Runtime:
- next: 14.x (Framework)
- react: 19.x (UI library)
- typescript: 5.x
- tailwindcss: 4.x (Styling)
- axios: 1.15.0 (HTTP client)
- zustand: State management
- js-cookie: Cookie handling
- lucide-react: Icons
- shadcn/ui: Component library

Dev:
- eslint: Linting
- postcss: CSS processing
```

---

## 🌍 Variables d'environnement

### Backend (.env)
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/interview-prep
JWT_SECRET=your_secret_key
GROQ_API_KEY=xxxx
OPENAI_API_KEY=xxxx
NODE_ENV=development
```

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_CHAT_API_KEY=xxxx
```

---

## 🎯 RÉSUMÉ POUR IA/ASSISTANTS

Quand vous explorez ce projet ou modifiez le design:

1. **Frontend modification**: Cherchez les fichiers dans `frontend/app/` et `frontend/src/`
2. **Backend logic**: Cherchez dans `backend/src/` (routes, controllers, services)
3. **Styles**: Tailwind config + globals.css + inline className
4. **API calls**: `frontend/src/lib/api.ts`
5. **Database**: `backend/src/models/`
6. **Auth flow**: `authStore.ts` (frontend) + `authRoutes.ts` (backend)

**Pour partager avec un IA:**
- Donnez ce fichier + fichiers spécifiques
- L'IA comprendra l'architecture global
- Peut proposer modifications coëhérentes

---

## 📞 NOTES IMPORTANTES

- **Audio/Vidéo upload**: Multer stocke dans `backend/uploads/`
- **Analyse vidéo**: Timeout 25s (posture estimation CPU-intensive)
- **Chat IA**: Groq API (rapide), fallback local
- **Token JWT**: Stocké en cookie (7 jours)
- **MongoDB**: Doit être running (docker-compose up ou local mongod)

---

**Last Updated**: 2026-05-04
**Version**: 1.0.0
