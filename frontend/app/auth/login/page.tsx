'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Lock, Mail, Shield, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/context/authStore';

export default function LoginPage() {
  const router = useRouter();
  const { setUser, setToken, setIsAuthenticated } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/auth/login', {
        email: formData.email.trim().toLowerCase(),
        password: formData.password.trim(),
      });
      const { token, user } = response.data;

      // Store token and user
      setToken(token);
      setUser(user);
      setIsAuthenticated(true);

      // Redirect to dashboard
      router.push('/dashboard');
    } catch (err: any) {
      const message =
        err.response?.data?.message ||
        (err.code === 'ECONNABORTED' ? 'Server timeout' : 'Login failed');
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#070912] text-white">
      <div className="pointer-events-none absolute -left-24 bottom-0 h-96 w-96 rounded-full bg-cyan-500/30 blur-[130px]" />
      <div className="pointer-events-none absolute right-0 top-10 h-[28rem] w-[28rem] rounded-full bg-purple-600/35 blur-[150px]" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-[20rem] w-[20rem] -translate-x-1/2 rounded-full bg-indigo-500/20 blur-[140px]" />

      <div className="relative z-10 flex min-h-screen flex-col px-6 py-6 md:px-10">
        <header className="flex items-center justify-between text-[15px] text-white/75">
          <div className="flex items-center gap-2 font-semibold text-white">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-indigo-500 to-purple-500">
              <Sparkles size={13} />
            </div>
            <span>Aura</span>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[620px] flex-1 items-center justify-center py-8">
          <div className="w-full rounded-[28px] border border-white/10 bg-gradient-to-b from-[#171a2d]/88 to-[#101323]/88 p-8 text-base shadow-[0_0_80px_rgba(124,58,237,0.22)] backdrop-blur-2xl sm:p-10">
            <div className="mb-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-purple-400/30 bg-purple-500/15">
                <Shield className="text-purple-300" size={22} />
              </div>
              <h1 className="text-5xl font-bold tracking-tight">Welcome Back</h1>
              <p className="mt-2 text-lg text-white/60">Sign in to continue your interview prep</p>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-100">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-lg font-medium text-white/85">Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/45" size={16} />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="d@gmail.com"
                    className="auth-input w-full rounded-xl border border-white/15 bg-[#0f1325]/70 py-4 pl-11 pr-4 text-lg text-white placeholder:text-white/40 outline-none transition focus:border-purple-500/80 focus:ring-2 focus:ring-purple-500/40"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-lg font-medium text-white/85">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/45" size={16} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="auth-input w-full rounded-xl border border-white/15 bg-[#0f1325]/70 py-4 pl-11 pr-11 text-lg text-white placeholder:text-white/40 outline-none transition focus:border-purple-500/80 focus:ring-2 focus:ring-purple-500/40"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-base">
                <label className="flex cursor-pointer items-center gap-2 text-white/65">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-[#0f1325] text-purple-500 focus:ring-purple-500/40"
                  />
                  <span>Remember me</span>
                </label>
                <button type="button" className="font-medium text-purple-400 transition hover:text-purple-300">
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 py-3.5 text-lg font-semibold text-white shadow-[0_8px_30px_rgba(124,58,237,0.5)] transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>

              <div className="flex items-center gap-3 py-1 text-sm text-white/45">
                <div className="h-px flex-1 bg-white/15" />
                <span>or</span>
                <div className="h-px flex-1 bg-white/15" />
              </div>

              <button
                type="button"
                className="w-full rounded-xl border border-white/15 bg-white/[0.02] py-3.5 text-lg font-medium text-white/90 transition hover:border-white/30 hover:bg-white/[0.06]"
              >
                Continue with Google
              </button>

              <p className="pt-2 text-center text-base text-white/70">
                Don&apos;t have an account?{' '}
                <Link href="/auth/signup" className="font-semibold text-purple-400 transition hover:text-purple-300">
                  Sign Up
                </Link>
              </p>
            </form>
          </div>
        </main>
      </div>
      <style jsx global>{`
        .auth-input:-webkit-autofill,
        .auth-input:-webkit-autofill:hover,
        .auth-input:-webkit-autofill:focus {
          -webkit-text-fill-color: #fff;
          transition: background-color 9999s ease-in-out 0s;
          box-shadow: 0 0 0px 1000px rgba(15, 19, 37, 0.7) inset;
        }
      `}</style>
    </div>
  );
}
