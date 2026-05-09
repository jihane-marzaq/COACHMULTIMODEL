'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/context/authStore';

export default function Home() {
  const router = useRouter();
  const { token } = useAuthStore();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    if (token) {
      router.push('/dashboard');
    }
  }, [token, router]);

  if (!isClient) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 via-blue-700 to-purple-900 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full text-center text-white">
        {/* Logo/Title */}
        <div className="mb-8">
          <h1 className="text-5xl md:text-6xl font-bold mb-4">PrepInterview</h1>
          <p className="text-xl md:text-2xl text-blue-100">
            Préparez-vous à vos entretiens avec confiance
          </p>
        </div>

        {/* Description */}
        <div className="bg-white bg-opacity-10 backdrop-blur-md rounded-2xl p-8 mb-8 border border-white border-opacity-20">
          <p className="text-lg text-blue-50 mb-6">
            Enregistrez votre audio ou vidéo, recevez une analyse instantanée avec score et conseils professionnels.
            Suivez votre progression avec notre tableau de bord complet.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="bg-white bg-opacity-10 rounded-lg p-4">
              <h3 className="font-semibold text-lg mb-2">🎤 Enregistrement</h3>
              <p className="text-sm text-blue-50">Audio ou vidéo HD</p>
            </div>
            <div className="bg-white bg-opacity-10 rounded-lg p-4">
              <h3 className="font-semibold text-lg mb-2">📊 Analyse IA</h3>
              <p className="text-sm text-blue-50">Feedback instantané</p>
            </div>
            <div className="bg-white bg-opacity-10 rounded-lg p-4">
              <h3 className="font-semibold text-lg mb-2">📈 Suivi</h3>
              <p className="text-sm text-blue-50">Dashboard et historique</p>
            </div>
          </div>
        </div>

        {/* CTA Buttons */}
        <div className="space-y-3">
          <Link
            href="/auth/signup"
            className="inline-block w-full md:w-auto px-8 py-3 bg-white text-blue-600 font-bold rounded-lg hover:bg-gray-100 transition duration-200 no-underline"
          >
            Commencer Gratuitement
          </Link>
          <div>
            <p className="text-blue-100">Déjà inscrit?</p>
            <Link
              href="/auth/login"
              className="text-white underline hover:text-blue-100 transition"
            >
              Se connecter
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
