import React, { useEffect, useState } from 'react';
import { Award, Bell, BookCheck, Clock, Flame, Gem, Link2, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../services/api';

interface ChildProgress {
  id: string;
  fullName: string;
  avatarEmoji: string;
  gradeName: string;
  dailyGoalMinutes: number;
  diamondBalance: number;
  currentStreakDays: number;
  consentVerified: boolean;
  totalActiveMinutes7Days: number;
  dailyActivities: Array<{
    activityDate: string;
    activeSeconds: number;
    lessonsCompleted: number;
    goalCompleted: boolean;
  }>;
  completedLessons: Array<{
    lessonId: string;
    title: string;
    subjectName: string;
    bestScorePercent: number;
  }>;
  achievements: Array<{ id: string; title: string; description: string }>;
}

export const ParentDashboardPage: React.FC = () => {
  const [children, setChildren] = useState<ChildProgress[]>([]);
  const [inviteCode, setInviteCode] = useState('');
  const [reminderTime, setReminderTime] = useState('18:00');
  const [reminderMessage, setReminderMessage] = useState('Time for your 20-minute SESA learning adventure!');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadChildren = async () => {
    try {
      const res = await api.get<{ children: ChildProgress[] }>('/parent/children');
      setChildren(res.children);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load parent portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChildren();
  }, []);

  const handleLinkChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await api.post<{ message: string }>('/parent/link-child', { inviteCode });
      setMessage(res.message);
      setInviteCode('');
      await loadChildren();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not link child.');
    }
  };

  const handleSaveReminder = async (childId: string) => {
    setError('');
    setMessage('');
    try {
      await api.post('/parent/reminders', {
        childId,
        reminderTime,
        message: reminderMessage,
        isEnabled: true,
      });
      setMessage('Study reminder saved and sent to your child’s SESA notifications!');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save reminder.');
    }
  };

  if (loading) {
    return <div className="p-8 text-center font-extrabold text-cyan-300">Loading Parent Portal...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-white">Parent Portal</h1>
        <p className="text-sm font-bold text-slate-400">
          Monitor your child&apos;s daily learning time, completed lessons, achievements, and reminders.
        </p>
      </div>

      <form
        onSubmit={handleLinkChild}
        className="sesa-card p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex items-center gap-2 text-sm font-extrabold text-slate-200 shrink-0">
          <Link2 className="w-5 h-5 text-cyan-300" />
          <span>Link a Child Account:</span>
        </div>
        <input
          required
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value)}
          placeholder="Enter student's Parent Link Code (e.g. SESA-AARAV5)"
          className="sesa-input flex-1 text-sm py-2.5"
        />
        <button
          type="submit"
          className="btn-chunky px-5 py-2.5 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple text-sm"
        >
          Link Child
        </button>
      </form>

      {message && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-extrabold text-sm">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 font-bold text-sm">
          {error}
        </div>
      )}

      {children.map((child) => (
        <div key={child.id} className="sesa-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-violet-600/25 border border-violet-400/40 flex items-center justify-center text-3xl">
                {child.avatarEmoji}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-white">{child.fullName}</h2>
                  {child.consentVerified && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-black">
                      <ShieldCheck className="w-3.5 h-3.5" /> Consent Verified
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-slate-400">
                  {child.gradeName} • Goal: {child.dailyGoalMinutes} min/day
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="px-3.5 py-2 rounded-2xl bg-amber-500/15 text-amber-300 font-black text-sm flex items-center gap-1.5">
                <Flame className="w-4 h-4" /> {child.currentStreakDays}d streak
              </div>
              <div className="px-3.5 py-2 rounded-2xl bg-cyan-500/15 text-cyan-300 font-black text-sm flex items-center gap-1.5">
                <Gem className="w-4 h-4" /> {child.diamondBalance} 💎
              </div>
              <div className="px-3.5 py-2 rounded-2xl bg-emerald-500/15 text-emerald-300 font-black text-sm flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> {child.totalActiveMinutes7Days}m (7d)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-white/10">
            <div className="space-y-2.5">
              <h3 className="font-black text-sm text-slate-200 flex items-center gap-1.5">
                <BookCheck className="w-4 h-4 text-emerald-300" />
                <span>Completed Lessons ({child.completedLessons.length})</span>
              </h3>
              {child.completedLessons.length === 0 ? (
                <p className="text-xs font-semibold text-slate-400">No completed lessons yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {child.completedLessons.map((l) => (
                    <div
                      key={l.lessonId}
                      className="p-2.5 rounded-xl bg-[#0B0E1A]/80 border border-white/10 flex justify-between text-xs font-bold text-slate-200"
                    >
                      <span>
                        {l.subjectName}: {l.title}
                      </span>
                      <span className="text-emerald-300">{l.bestScorePercent}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <h3 className="font-black text-sm text-slate-200 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-300" />
                <span>Earned Achievements ({child.achievements.length})</span>
              </h3>
              {child.achievements.length === 0 ? (
                <p className="text-xs font-semibold text-slate-400">No achievements earned yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {child.achievements.map((a) => (
                    <div key={a.id} className="p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/25 text-xs font-bold text-slate-200">
                      🏅 {a.title} — <span className="text-slate-400">{a.description}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-cyan-300 shrink-0">
              <Bell className="w-4 h-4" /> Study Reminder:
            </span>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-xs font-bold text-white"
            />
            <input
              type="text"
              value={reminderMessage}
              onChange={(e) => setReminderMessage(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 text-xs font-bold text-white"
            />
            <button
              type="button"
              onClick={() => handleSaveReminder(child.id)}
              className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-black hover:bg-violet-500"
            >
              Send Reminder
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
