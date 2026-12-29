import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Flame, Gem, Lock, Mail, Sparkles, Trophy } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { SesaMascot } from '../components/SesaMascot';
import { User } from '../types';

const DEMO_ACCOUNTS = [
  { label: 'Student', email: 'student@sesa.local', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35' },
  { label: 'Teacher', email: 'teacher@sesa.local', color: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/35' },
  { label: 'Parent', email: 'parent@sesa.local', color: 'bg-amber-500/15 text-amber-300 border-amber-400/35' },
  { label: 'Admin', email: 'admin@sesa.local', color: 'bg-violet-500/15 text-violet-300 border-violet-400/35' },
];

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectUserByRole = (loggedInUser: User) => {
    if (loggedInUser.role === 'ADMIN') return navigate('/admin');
    if (loggedInUser.role === 'TEACHER') return navigate('/teacher');
    if (loggedInUser.role === 'PARENT') return navigate('/parent');
    if (!loggedInUser.profile?.onboardingCompleted) return navigate('/onboarding');
    return navigate('/dashboard');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await api.post<{ user: User }>('/auth/login', { email, password });
      setUser(data.user);
      redirectUserByRole(data.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('sesa1234');
    setError('');
  };

  return (
    <div className="min-h-screen neon-grid-bg flex items-center justify-center p-4 py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        {/* Left Gaming Showcase (Desktop) */}
        <div className="hidden lg:flex flex-col space-y-6 pr-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-500/15 border border-violet-400/35 text-cyan-300 text-xs font-black uppercase tracking-widest w-fit">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Learn. Play. Explore. Achieve.</span>
          </div>

          <h2 className="text-4xl xl:text-5xl font-black text-white leading-tight">
            Level up your school skills in{' '}
            <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
              SESA Arena
            </span>
          </h2>

          <p className="text-slate-300 font-semibold text-base leading-relaxed">
            Explore Adventure Worlds, solve interactive quizzes with step-by-step hints from SESA Buddy, earn Diamonds, and climb the leaderboard!
          </p>

          <div className="flex items-center gap-4 pt-2">
            <SesaMascot
              size={104}
              mood="welcome"
              className="animate-float-slow"
              speech="Hey superstar! Ready to learn something new?"
            />
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="sesa-card p-3.5 border-cyan-400/25">
              <Gem className="w-5 h-5 text-cyan-300 mb-1" />
              <p className="text-xs font-black text-white">Streak Diamonds</p>
              <p className="text-[11px] font-semibold text-slate-400">Up to +20 per streak</p>
            </div>
            <div className="sesa-card p-3.5 border-amber-400/25">
              <Flame className="w-5 h-5 text-amber-400 mb-1" />
              <p className="text-xs font-black text-white">Daily Quests</p>
              <p className="text-[11px] font-semibold text-slate-400">Chests &amp; XP boosts</p>
            </div>
            <div className="sesa-card p-3.5 border-violet-400/25">
              <Trophy className="w-5 h-5 text-violet-400 mb-1" />
              <p className="text-xs font-black text-white">6+ Worlds</p>
              <p className="text-[11px] font-semibold text-slate-400">Grades 1st to 12th</p>
            </div>
          </div>
        </div>

        {/* Login Card */}
        <div className="w-full max-w-md mx-auto space-y-5">
          <div className="text-center lg:hidden space-y-2">
            <div className="flex justify-center">
              <SesaMascot size={82} mood="welcome" className="animate-float-slow" />
            </div>
            <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/30 text-cyan-300 text-xs font-black uppercase tracking-wider">
              Learn. Play. Explore. Achieve.
            </p>
          </div>

          <div className="sesa-card p-6 sm:p-8 border-violet-500/30 shadow-neon-purple space-y-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Welcome back to{' '}
                <span className="bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-transparent">
                  SESA
                </span>
                !
              </h1>
              <p className="text-slate-400 font-semibold text-sm mt-1">
                Sign in to continue your adventure.
              </p>
            </div>

            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-sm font-bold">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-300 uppercase tracking-wider mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@sesa.local"
                    className="sesa-input pl-11"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-extrabold text-slate-300 uppercase tracking-wider">
                    Password
                  </label>
                  <Link to="/forgot-password" className="text-xs font-extrabold text-cyan-300 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password (demo: sesa1234)"
                    className="sesa-input pl-11 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-chunky w-full py-3.5 bg-gradient-to-r from-violet-600 to-cyan-500 hover:brightness-110 text-white shadow-chunky-purple text-base"
              >
                {submitting ? 'Entering Arena...' : 'Sign In & Start Learning'}
              </button>
            </form>

            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-black text-slate-400 uppercase tracking-wider">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  Quick Demo Accounts
                </span>
                <span className="text-cyan-300 normal-case">pw: sesa1234</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => fillDemo(acc.email)}
                    className={`px-3 py-2 rounded-xl border text-xs font-extrabold text-left transition hover:brightness-125 ${acc.color}`}
                  >
                    {acc.label}: {acc.email.split('@')[0]}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-center text-sm font-bold text-slate-400">
              New to SESA?{' '}
              <Link to="/register" className="text-cyan-300 font-black hover:underline">
                Create a free student account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
