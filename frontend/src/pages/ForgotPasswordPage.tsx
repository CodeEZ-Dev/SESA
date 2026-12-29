import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { SesaMascot } from '../components/SesaMascot';

export const ForgotPasswordPage: React.FC = () => {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ message: string; devResetToken?: string }>('/auth/forgot-password', { email });
      setMessage(res.message);
      if (res.devResetToken) setToken(res.devResetToken);
      setStep('reset');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send reset request.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ message: string }>('/auth/reset-password', {
        token,
        password,
        confirmPassword,
      });
      setMessage(res.message);
      setStep('done');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen neon-grid-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md sesa-card p-6 sm:p-8 border-violet-500/30 shadow-neon-purple space-y-5">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <SesaMascot size={70} mood="thinking" />
          </div>
          <h1 className="text-2xl font-black text-white">Reset Your Password</h1>
          <p className="text-sm font-semibold text-slate-400">
            We&apos;ll get you right back into your SESA adventure.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-sm font-bold">
            {error}
          </div>
        )}

        {message && (
          <div className="p-3.5 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-sm font-bold">
            {message}
          </div>
        )}

        {step === 'request' && (
          <form onSubmit={handleRequest} className="space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  className="sesa-input pl-11"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-chunky w-full py-3 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple"
            >
              {loading ? 'Sending...' : 'Request Reset Code'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Reset Token</label>
              <div className="relative">
                <KeyRound className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="sesa-input pl-11 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">New Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8+ chars with letter & number"
                className="sesa-input"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Confirm Password</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="sesa-input"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-chunky w-full py-3 bg-emerald-500 text-slate-950 shadow-chunky-green"
            >
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <Link
            to="/login"
            className="btn-chunky w-full py-3 bg-emerald-500 text-slate-950 shadow-chunky-green"
          >
            Go to Sign In
          </Link>
        )}

        <div className="text-center">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-400 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
