import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, Lock, Mail, Shield, User as UserIcon } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { SesaMascot } from '../components/SesaMascot';
import { Gender, User } from '../types';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<Gender>('PREFER_NOT_TO_SAY');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [parentalConsent, setParentalConsent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await api.post<{ user: User }>('/auth/register', {
        fullName,
        dateOfBirth,
        gender,
        email,
        password,
        confirmPassword,
        parentalConsent,
      });
      setUser(data.user);
      navigate('/onboarding');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed. Check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen neon-grid-bg flex items-center justify-center p-4 py-8">
      <div className="w-full max-w-lg space-y-5">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <SesaMascot size={78} mood="excited" />
          </div>
          <h1 className="text-3xl font-black text-white">
            Join{' '}
            <span className="bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-transparent">
              SESA
            </span>{' '}
            Adventure!
          </h1>
          <p className="text-sm font-bold text-slate-400">
            Learn. Play. Explore. Achieve. — Safe &amp; fun for Grades 1–12.
          </p>
        </div>

        <div className="sesa-card p-6 sm:p-8 border-violet-500/30 shadow-neon-purple space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-sm font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Full Name</label>
              <div className="relative">
                <UserIcon className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Diya Sharma"
                  className="sesa-input pl-11"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Date of Birth</label>
                <div className="relative">
                  <Calendar className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="date"
                    required
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="sesa-input pl-11 text-sm"
                  />
                </div>
                <p className="text-[11px] font-semibold text-slate-400 mt-1">
                  Personalizes SESA Buddy&apos;s explanations for your age.
                </p>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">
                  Gender <span className="text-slate-500">(Optional)</span>
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="sesa-input text-sm"
                >
                  <option value="BOY">Boy</option>
                  <option value="GIRL">Girl</option>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                </select>
                <p className="text-[11px] font-semibold text-slate-400 mt-1">
                  Never affects lessons or pricing.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="sesa-input pl-11"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8+ chars, letter & number"
                    className="sesa-input pl-11 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Confirm Password</label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="sesa-input pl-11 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 flex items-start gap-3">
              <Shield className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300 font-semibold space-y-1.5">
                <p>
                  <strong className="text-white">Student Privacy Safeguard:</strong> SESA keeps minor profiles private and supports parent-linked monitoring.
                </p>
                <label className="flex items-center gap-2 cursor-pointer text-white font-bold">
                  <input
                    type="checkbox"
                    checked={parentalConsent}
                    onChange={(e) => setParentalConsent(e.target.checked)}
                    className="rounded border-white/30 accent-violet-500"
                  />
                  <span>I have my parent or guardian&apos;s permission to learn on SESA.</span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-chunky w-full py-3.5 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 shadow-chunky-green text-base"
            >
              {submitting ? 'Creating Account...' : 'Create Student Account'}
            </button>
          </form>

          <p className="text-center text-sm font-bold text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="text-cyan-300 font-black hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
