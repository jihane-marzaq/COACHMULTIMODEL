#!/bin/bash

echo "🚀 Installation Interview Preparation Platform"
echo "=============================================="

echo "📦 Installation Frontend..."
cd frontend
npm install
echo "✅ Frontend installé"

echo ""
echo "📦 Installation Backend..."
cd ../backend
npm install
echo "✅ Backend installé"

echo ""
echo "=============================================="
echo "✅ Installation complète!"
echo ""
echo "📝 Prochaines étapes:"
echo "1. Assurez-vous que MongoDB est lancé"
echo "2. Terminal 1 - Backend:  cd backend && npm run dev"
echo "3. Terminal 2 - Frontend: cd frontend && npm run dev"
echo ""
echo "🌐 Frontend: http://localhost:3000"
echo "🔌 Backend:  http://localhost:5000"
echo "=============================================="
