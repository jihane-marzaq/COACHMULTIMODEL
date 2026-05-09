'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/context/authStore';

export default function AuthInitializer() {
  const { initAuth } = useAuthStore();

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return null;
}
