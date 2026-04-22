# RAPPORT COMPLET - PrepInterview

## 1. Vue D'ensemble

**PrepInterview** est une application web de preparation aux entretiens qui permet :
- d'enregistrer une reponse audio ou video
- de transcrire l'audio localement avec `Whisper.cpp`
- d'analyser la reponse avec `Ollama` et le modele `phi`
- d'afficher un score, des conseils et un historique des sessions
- d'utiliser un chatbot coach IA local pour preparer un entretien

Le projet est optimise pour un PC modeste avec **4GB de RAM**.

## 2. IA 100% Locale

### Objectif
- aucune API externe
- aucun envoi de donnees sur Internet
- cout nul a l'usage
- confidentialite totale des enregistrements

### Composants IA utilises
- `Whisper.cpp` pour la transcription audio locale
- `Ollama` pour l'inference locale
- `phi` comme modele leger, adapte aux faibles ressources

### Avantages
- pas de dependance a OpenAI
- donnees privees conservees en local
- fonctionnement hors ligne
- architecture simple a presenter en soutenance

## 3. Architecture Generale

```text
Utilisateur
   |
   v
Frontend Next.js (http://localhost:3000)
   |
   v
Backend Express.js + TypeScript (http://localhost:5000)
   |
   +--> MongoDB local
   +--> Whisper.cpp
   +--> Ollama (modele phi)
```

## 4. Stack Technique

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS
- Zustand
- Axios

### Backend
- Express.js
- TypeScript
- JWT
- Multer
- Mongoose
- Axios

### IA locale
- Ollama
- phi
- Whisper.cpp

### Base de donnees
- MongoDB local

## 5. Fonctionnalites Principales

### Authentification
- inscription
- connexion
- JWT
- stockage du token en cookie

### Enregistrement
- audio
- video
- previsualisation
- upload vers le backend

### Analyse IA locale
- transcription de la voix
- analyse du texte
- score vocal
- confiance
- clarte
- feedback

### Chatbot Coach IA
- endpoint backend `POST /api/chat`
- reponse unique
- courte
- orientee entretien stage, presentation orale et communication

## 6. Pipeline Audio Reel

```text
Audio -> Whisper.cpp -> Texte -> Ollama (phi) -> Analyse JSON -> MongoDB -> Frontend
```

### Detail du traitement
1. le frontend enregistre un fichier `webm`
2. le backend sauvegarde le fichier
3. `Whisper.cpp` transcrit l'audio
4. le transcript est nettoye et limite
5. `Ollama` analyse le texte avec un prompt court
6. le backend retourne un JSON stable avec score et feedback
7. la session est enregistree dans MongoDB

## 7. Performance Et Optimisation

Le projet a ete ajuste pour une machine a faible RAM.

### Optimisations appliquees
- utilisation du modele `phi` uniquement
- `num_predict` faible pour limiter la latence
- `num_ctx` reduit
- `stream: false`
- timeouts courts
- transcript limite en mots et en caracteres
- fallback heuristique si Ollama repond mal ou trop lentement
- cache simple du healthcheck Ollama

### Objectif
- chatbot en moins de 2 secondes si possible
- analyse audio en moins de 3 secondes hors transcription longue
- JSON propre et exploitable

## 8. Chatbot Coach IA

### But
Le chatbot aide l'utilisateur a mieux formuler ses reponses pendant la preparation d'entretien.

### Endpoint
```http
POST /api/chat
```

### Input
```json
{
  "message": "Comment repondre a presentez-vous ?"
}
```

### Output
```json
{
  "success": true,
  "data": {
    "reply": "👉 Conseil: Structure ta presentation en 3 blocs.\n👉 Exemple: Je suis etudiant en informatique...",
    "source": "ollama"
  }
}
```

### Regles du chatbot
- une seule reponse claire
- maximum 5 lignes
- format :
  - `👉 Conseil:`
  - `👉 Exemple:`
- domaine :
  - entretien de stage
  - presentation orale
  - communication

## 9. UX Du Chatbot

Le chatbot a ete ameliore pour la demo :
- style noir mat
- accents dores
- loader `Coach reflechit...`
- scroll automatique
- messages lisibles et propres
- disponible dans le layout frontend actif

## 10. Effet Terminal Pour La Soutenance

Le backend affiche maintenant un effet visuel lors de l'analyse audio :

```text
🎙️ TRANSCRIPTION EN TEMPS REEL:
Bonjour je m'appelle ...

🧠 ANALYSE EN COURS...
```

### Effet implemente
- affichage du transcript dans le terminal
- ecriture progressive type typewriter
- compteur de mots
- message visuel pendant l'analyse

### Objectif soutenance
- impressionner le jury
- montrer clairement que l'IA comprend la voix
- visualiser l'enchainement transcription puis analyse

## 11. Structure Des Fichiers Importants

```text
frontend/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── record/page.tsx
│   ├── dashboard/page.tsx
│   └── auth/
├── src/
│   ├── lib/api.ts
│   ├── context/authStore.ts
│   └── components/
│       ├── AuthInitializer.tsx
│       └── InterviewCoachChat.tsx

backend/
├── src/
│   ├── index.ts
│   ├── analysis/
│   │   ├── analyzer.ts
│   │   ├── audioAnalysis.ts
│   │   ├── audioAnalysis-ollama.ts
│   │   └── videoAnalysis.ts
│   ├── routes/
│   │   ├── authRoutes.ts
│   │   ├── sessionRoutes.ts
│   │   └── chatRoutes.ts
│   ├── services/
│   │   ├── authService.ts
│   │   ├── sessionService.ts
│   │   └── chatService.ts
│   ├── controllers/
│   ├── models/
│   └── middleware/
```

## 12. Endpoints API

### Auth
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/profile`

### Sessions
- `POST /api/sessions/upload`
- `GET /api/sessions`
- `GET /api/sessions/stats`
- `GET /api/sessions/:sessionId`
- `DELETE /api/sessions/:sessionId`

### Chat
- `POST /api/chat`

## 13. Variables D'environnement Importantes

### Backend
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/interview-prep
JWT_SECRET=change_this_super_secret_key_2026
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=phi
OLLAMA_TIMEOUT_MS=3500
OLLAMA_CHAT_TIMEOUT_MS=1800
OLLAMA_CHAT_NUM_PREDICT=64
OLLAMA_AUDIO_NUM_PREDICT=120
OLLAMA_NUM_THREAD=2
WHISPER_TIMEOUT_MS=45000
TERMINAL_SHOWCASE_ENABLED=true
TERMINAL_TYPEWRITER_DELAY_MS=2
```

## 14. Demonstration Conseillee

### Flow soutenance
1. lancer MongoDB
2. lancer Ollama avec `phi`
3. lancer le backend
4. lancer le frontend
5. ouvrir le dashboard
6. poser une question au chatbot
7. enregistrer un audio court
8. montrer le terminal :
   - transcription progressive
   - analyse en cours
9. afficher le resultat dans l'interface

## 15. Points Forts A Presenter

1. IA 100% locale
2. protection de la vie privee
3. compatibilite machine faible RAM
4. pipeline audio reel et non theorique
5. chatbot professionnel court et utile
6. architecture claire frontend/backend
7. experience utilisateur adaptee a une soutenance

## 16. Conclusion

PrepInterview est maintenant un projet coherent, presentable et oriente demo :
- IA locale fonctionnelle
- chatbot coach actif
- analyse audio avec Whisper.cpp + Ollama
- terminal de soutenance impressionnant
- aucune dependance a OpenAI
- architecture simple, propre et defendable en PFE
