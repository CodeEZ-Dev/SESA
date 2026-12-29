import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Gift, Play, RefreshCw, Sparkles, Swords, Target, Trophy } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { playSesaSound } from '../services/sound';
import { DiamondCelebration } from '../components/DiamondCelebration';
import { ChallengeItem } from '../types';

interface BattleItem {
  id: string;
  title: string;
  description: string;
  mode: string;
  subjectName: string;
  subjectColor: string;
  quizId: string;
  rewardXp: number;
  rewardDiamonds: number;
  myEntry: { scorePercent: number; correctCount: number; totalQuestions: number } | null;
  standings: Array<{
    rank: number;
    displayName: string;
    avatarEmoji: string;
    scorePercent: number;
    timeSeconds: number;
  }>;
}

export const ChallengesPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [battles, setBattles] = useState<BattleItem[]>([]);
  const [celebration, setCelebration] = useState<{ diamonds: number; title: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [chRes, btRes] = await Promise.all([
        api.get<{ challenges: ChallengeItem[] }>('/challenges'),
        api.get<{ battles: BattleItem[] }>('/battles'),
      ]);
      setChallenges(chRes.challenges);
      setBattles(btRes.battles);
    } catch {
      setError('Could not load challenges.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleClaim = async (ch: ChallengeItem) => {
    try {
      const res = await api.post<{ diamondsEarned: number; xpEarned: number }>(`/challenges/${ch.id}/claim`);
      playSesaSound('diamond', user?.profile?.soundEnabled ?? true);
      setCelebration({ diamonds: res.diamondsEarned, title: `${ch.title} (+${res.xpEarned} XP)` });
      await refreshUser();
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to claim.');
    }
  };

  const handleSkip = async (ch: ChallengeItem) => {
    await api.post(`/challenges/${ch.id}/skip`);
    await loadData();
  };

  if (loading) {
    return <div className="p-8 text-center font-extrabold text-cyan-300">Loading Challenges &amp; Battles...</div>;
  }

  const daily = challenges.filter((c) => c.period === 'DAILY' && !c.isSkipped);
  const weekly = challenges.filter((c) => c.period === 'WEEKLY' && !c.isSkipped);

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-white">Challenges &amp; Battles</h1>
        <p className="text-sm font-bold text-slate-400">
          Complete Daily &amp; Weekly quests or join safe asynchronous skill battles!
        </p>
      </div>

      {celebration && (
        <DiamondCelebration
          amount={celebration.diamonds}
          title="Challenge Complete!"
          subtitle={celebration.title}
          onClose={() => setCelebration(null)}
        />
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-sm font-bold">
          {error}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-black text-white flex items-center gap-2">
          <Target className="w-5 h-5 text-violet-400" />
          <span>Daily Challenges</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {daily.map((ch) => {
            const pct = Math.min(100, Math.round((ch.progressCount / ch.targetCount) * 100));
            return (
              <div key={ch.id} className="sesa-card p-5 space-y-3 border-violet-500/25">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-black text-white">{ch.title}</h3>
                    <p className="text-xs font-semibold text-slate-400">{ch.description}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs font-black shrink-0">
                    +{ch.rewardDiamonds} 💎 • +{ch.rewardXp} XP
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-extrabold text-slate-400">
                    <span>Progress</span>
                    <span className="text-white">
                      {ch.progressCount} / {ch.targetCount}
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#0B0E1A] rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-violet-500 to-emerald-400 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  {ch.claimedAt ? (
                    <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-300">
                      <Check className="w-4 h-4" /> Claimed
                    </span>
                  ) : ch.isCompleted ? (
                    <button
                      onClick={() => handleClaim(ch)}
                      className="btn-chunky px-4 py-2 bg-emerald-400 text-slate-950 shadow-chunky-green text-xs"
                    >
                      <Gift className="w-4 h-4" />
                      <span>Claim Reward</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => navigate('/learn')}
                      className="text-xs font-black text-cyan-300 hover:underline"
                    >
                      Go Practice →
                    </button>
                  )}

                  {!ch.claimedAt && (
                    <button
                      onClick={() => handleSkip(ch)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-white"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Skip</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-black text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-300" />
          <span>Weekly Quests</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {weekly.map((ch) => {
            const pct = Math.min(100, Math.round((ch.progressCount / ch.targetCount) * 100));
            return (
              <div key={ch.id} className="sesa-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-black text-sm text-white">{ch.title}</h3>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-black shrink-0">
                    +{ch.rewardDiamonds} 💎
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-400">{ch.description}</p>
                <div className="h-2.5 bg-[#0B0E1A] rounded-full overflow-hidden border border-white/10">
                  <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-400">
                    {ch.progressCount}/{ch.targetCount}
                  </span>
                  {ch.isCompleted && !ch.claimedAt && (
                    <button
                      onClick={() => handleClaim(ch)}
                      className="px-3 py-1 rounded-xl bg-emerald-400 text-slate-950 font-black"
                    >
                      Claim
                    </button>
                  )}
                  {ch.claimedAt && <span className="text-emerald-300 font-black">✓ Claimed</span>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Swords className="w-5 h-5 text-rose-400" />
            <span>Multiplayer Skill Battles (Async)</span>
          </h2>
          <span className="text-xs font-bold text-slate-400">Safe • No public chat</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {battles.map((b) => (
            <div key={b.id} className="sesa-card p-5 flex flex-col justify-between gap-4 border-rose-500/25">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-black text-white"
                    style={{ backgroundColor: b.subjectColor }}
                  >
                    {b.subjectName}
                  </span>
                  <span className="text-xs font-black text-cyan-300">
                    +{b.rewardDiamonds} 💎 • +{b.rewardXp} XP
                  </span>
                </div>
                <h3 className="font-black text-base text-white">{b.title}</h3>
                <p className="text-xs font-semibold text-slate-400">{b.description}</p>

                <div className="bg-[#0B0E1A]/80 border border-white/10 rounded-2xl p-3 space-y-1.5">
                  <p className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-1">
                    <Trophy className="w-3 h-3 text-amber-300" /> Top Explorers
                  </p>
                  {b.standings.map((st) => (
                    <div key={`${b.id}-${st.rank}`} className="flex justify-between text-xs font-bold text-slate-200">
                      <span>
                        #{st.rank} {st.avatarEmoji} {st.displayName}
                      </span>
                      <span className="text-cyan-300">{st.scorePercent}%</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => navigate(`/quizzes/${b.quizId}`)}
                className="btn-chunky w-full py-2.5 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple text-sm"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{b.myEntry ? `Play Again (Best: ${b.myEntry.scorePercent}%)` : 'Enter Battle'}</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
