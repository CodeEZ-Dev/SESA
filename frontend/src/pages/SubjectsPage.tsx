import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Lock, ShieldAlert, Sparkles, Unlock } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { SubjectIcon } from '../components/SubjectIcon';
import { Subject } from '../types';

export const SubjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchaseTarget, setPurchaseTarget] = useState<Subject | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const loadSubjects = async () => {
    try {
      const data = await api.get<{ subjects: Subject[] }>('/subjects');
      setSubjects(data.subjects);
    } catch {
      setError('Unable to load subjects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  const handleConfirmDemoPurchase = async () => {
    if (!purchaseTarget) return;
    setPurchasing(true);
    setError('');
    try {
      const res = await api.post<{ message: string; unlocked: boolean }>(
        `/subjects/${purchaseTarget.id}/unlock`
      );
      setBanner(res.message);
      setPurchaseTarget(null);
      await loadSubjects();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unlock failed.');
    } finally {
      setPurchasing(false);
    }
  };

  const toggleSelectSubject = async (subject: Subject) => {
    const currentlySelected = subjects.filter((s) => s.isSelected).map((s) => s.id);
    const nextIds = subject.isSelected
      ? currentlySelected.filter((id) => id !== subject.id)
      : [...currentlySelected, subject.id];
    if (nextIds.length === 0) {
      setError('Keep at least one subject selected.');
      return;
    }
    try {
      await api.put('/subjects/selection', { subjectIds: nextIds });
      await loadSubjects();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update selection.');
    }
  };

  if (loading) {
    return <div className="p-8 text-center font-extrabold text-cyan-300">Loading Worlds...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-white">Subjects &amp; World Shop</h1>
        <p className="text-sm font-bold text-slate-400">
          Free worlds open immediately. Unlock paid worlds safely with Demo Purchase.
        </p>
      </div>

      {banner && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-extrabold text-sm flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-emerald-300 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 font-bold text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {subjects.map((sub) => (
          <div
            key={sub.id}
            className="sesa-card p-5 flex flex-col justify-between gap-4 hover:border-violet-400/50 transition"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg"
                  style={{ backgroundColor: sub.color }}
                >
                  <SubjectIcon icon={sub.icon} className="w-7 h-7" />
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-black ${
                      sub.priceInr === 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {sub.priceInr === 0 ? 'FREE' : `₹${sub.priceInr}`}
                  </span>
                  {sub.isUnlocked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-300">
                      <Unlock className="w-3.5 h-3.5" /> Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-400">
                      <Lock className="w-3.5 h-3.5" /> Locked
                    </span>
                  )}
                </div>
              </div>

              <div>
                <h2 className="text-xl font-black text-white">{sub.name}</h2>
                <p className="text-sm font-semibold text-slate-400 mt-1">{sub.description}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-white/10">
              {sub.isUnlocked ? (
                <button
                  onClick={() => navigate(`/learn?subjectId=${sub.id}`)}
                  className="btn-chunky flex-1 py-2.5 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple text-sm"
                >
                  Open World
                </button>
              ) : (
                <button
                  onClick={() => setPurchaseTarget(sub)}
                  className="btn-chunky flex-1 py-2.5 bg-amber-400 hover:brightness-110 text-slate-950 shadow-chunky-yellow text-sm"
                >
                  <Lock className="w-4 h-4" />
                  <span>Unlock for ₹{sub.priceInr}</span>
                </button>
              )}

              <button
                onClick={() => toggleSelectSubject(sub)}
                className={`px-3.5 py-2.5 rounded-2xl border text-xs font-extrabold transition ${
                  sub.isSelected
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                    : 'border-white/15 text-slate-300 hover:bg-white/5'
                }`}
              >
                {sub.isSelected ? (
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Added
                  </span>
                ) : (
                  '+ Add'
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {purchaseTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="sesa-card border-amber-400/40 max-w-md w-full p-6 space-y-5 shadow-xl animate-pop-in">
            <div className="p-3.5 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center gap-3">
              <ShieldAlert className="w-6 h-6 text-amber-300 shrink-0" />
              <p className="text-xs font-black text-amber-200 uppercase tracking-wide">
                Demo Purchase – No real payment processed
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: purchaseTarget.color }}
              >
                <SubjectIcon icon={purchaseTarget.icon} className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl font-black text-white">Unlock {purchaseTarget.name}</h3>
                <p className="text-sm font-bold text-slate-400">
                  Sample Price: <span className="text-amber-300">₹{purchaseTarget.priceInr}</span>
                </p>
              </div>
            </div>

            <p className="text-sm font-semibold text-slate-300">
              This safe demo purchase unlocks all lessons and quizzes for{' '}
              <strong className="text-white">{purchaseTarget.name}</strong> in your SESA account without charging any card or UPI.
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={purchasing}
                onClick={() => setPurchaseTarget(null)}
                className="btn-chunky flex-1 py-3 bg-white/10 hover:bg-white/15 text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={purchasing}
                onClick={handleConfirmDemoPurchase}
                className="btn-chunky flex-1 py-3 bg-emerald-400 hover:brightness-110 text-slate-950 shadow-chunky-green"
              >
                {purchasing ? 'Unlocking...' : `Confirm Demo Unlock (₹${purchaseTarget.priceInr})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
