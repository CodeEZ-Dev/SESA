import React, { useEffect, useState } from 'react';
import { Award, Flame, Shield, Sparkles, Trophy } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { RobloxAvatar } from '../components/RobloxAvatar';

interface LeaderboardEntry {
  rank: number;
  isMe: boolean;
  displayName: string;
  avatarEmoji: string;
  avatarColor: string;
  equippedAvatarJson?: string | null;
  gradeName: string;
  xp: number;
  level: number;
  streakDays: number;
  badgesCount: number;
}

export const LeaderboardPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState<'weekly' | 'monthly' | 'class' | 'friends'>('weekly');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [personalGoal, setPersonalGoal] = useState('');
  const [optIn, setOptIn] = useState(true);
  const [loading, setLoading] = useState(true);

  const loadBoard = async (selectedTab: string) => {
    setLoading(true);
    try {
      const res = await api.get<{
        entries: LeaderboardEntry[];
        personalGoal: string;
        leaderboardOptIn: boolean;
      }>(`/leaderboard?tab=${selectedTab}`);
      setEntries(res.entries);
      setPersonalGoal(res.personalGoal);
      setOptIn(res.leaderboardOptIn);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBoard(tab);
  }, [tab]);

  const toggleOptIn = async () => {
    const next = !optIn;
    setOptIn(next);
    await api.patch('/auth/profile', { leaderboardOptIn: next });
    await refreshUser();
    await loadBoard(tab);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <Trophy className="w-7 h-7 text-amber-300 fill-amber-300" />
            <span>SESA Leaderboard</span>
          </h1>
          <p className="text-sm font-bold text-slate-400">
            Friendly competition with privacy-safe display names!
          </p>
        </div>

        <button
          type="button"
          onClick={toggleOptIn}
          className={`px-3.5 py-2 rounded-2xl border text-xs font-black inline-flex items-center gap-1.5 w-fit ${
            optIn
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
              : 'bg-white/5 border-white/15 text-slate-400'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>{optIn ? 'Showing Me (Opt-In)' : 'Hidden from Board'}</span>
        </button>
      </div>

      <div className="sesa-card p-4 bg-gradient-to-r from-violet-600/20 to-cyan-500/15 border-violet-400/40 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Sparkles className="w-6 h-6 text-amber-300 shrink-0" />
          <div>
            <p className="text-xs font-black text-cyan-300 uppercase">Your Personal Goal</p>
            <p className="font-extrabold text-sm text-white">{personalGoal}</p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#0B0E1A] border border-white/15 text-xs font-black text-violet-300 shrink-0">
          Lvl {user?.profile?.level || 1}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['weekly', 'Weekly'],
            ['monthly', 'Monthly'],
            ['class', 'My Class / Grade'],
            ['friends', 'Friends'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-2xl text-sm font-black border transition ${
              tab === key
                ? 'bg-violet-600 border-violet-400 text-white shadow-neon-purple'
                : 'bg-[#13182E] border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-8 text-center font-bold text-slate-400">Loading rankings...</div>
      ) : (
        <div className="sesa-card divide-y divide-white/10 overflow-hidden">
          {entries.map((entry) => (
            <div
              key={`${entry.rank}-${entry.displayName}`}
              className={`p-4 flex items-center justify-between gap-3 ${
                entry.isMe ? 'bg-violet-600/20' : ''
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                    entry.rank === 1
                      ? 'bg-amber-400 text-slate-950'
                      : entry.rank === 2
                      ? 'bg-slate-300 text-slate-950'
                      : entry.rank === 3
                      ? 'bg-rose-400 text-slate-950'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {entry.rank}
                </span>

                <RobloxAvatar
                  equipped={entry.equippedAvatarJson}
                  fallbackEmoji={entry.avatarEmoji}
                  size={42}
                  roundedClass="rounded-2xl"
                  showPet={false}
                />

                <div className="min-w-0">
                  <p className="font-black text-sm text-white truncate">{entry.displayName}</p>
                  <p className="text-[11px] font-bold text-slate-400">
                    {entry.gradeName} • Level {entry.level}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-slate-300">
                  <Flame className="w-3.5 h-3.5 text-amber-400" /> {entry.streakDays}d
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-slate-300">
                  <Award className="w-3.5 h-3.5 text-amber-300" /> {entry.badgesCount}
                </span>
                <span className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 font-black text-xs">
                  {entry.xp} XP
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
