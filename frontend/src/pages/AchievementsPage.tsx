import React, { useEffect, useState } from 'react';
import { Award, Flame, Gem, Lock, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { DailyRewardsStrip } from '../components/DailyRewardsStrip';
import { DiamondCelebration } from '../components/DiamondCelebration';
import { Achievement } from '../types';

interface RewardData {
  diamondBalance: number;
  consecutiveCorrect: number;
  currentStreakDays: number;
  rewardRules: {
    streak5Diamonds: number;
    streak10Diamonds: number;
    lessonDiamonds: number;
    dailyGoalDiamonds: number;
  };
  transactions: Array<{
    id: string;
    amount: number;
    type: string;
    description: string;
    createdAt: string;
  }>;
}

export const AchievementsPage: React.FC = () => {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [rewards, setRewards] = useState<RewardData | null>(null);
  const [dailyBannerBonus, setDailyBannerBonus] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadRewards = () => {
    Promise.all([
      api.get<{ achievements: Achievement[] }>('/achievements'),
      api.get<RewardData>('/rewards'),
    ])
      .then(([achRes, rewRes]) => {
        setAchievements(achRes.achievements);
        setRewards(rewRes);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRewards();
  }, []);

  if (loading || !rewards) {
    return <div className="p-8 text-center font-extrabold text-cyan-300">Loading rewards...</div>;
  }

  return (
    <div className="space-y-6">
      {dailyBannerBonus > 0 && (
        <DiamondCelebration
          amount={dailyBannerBonus}
          title="Daily Reward Claimed!"
          subtitle="Keep coming back each day for the 100 💎 Day 7 Jackpot!"
          onClose={() => setDailyBannerBonus(0)}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Diamonds &amp; Achievements</h1>
          <p className="text-sm font-bold text-slate-400">
            Earn diamonds for streaks, lessons, chests, and hitting your daily study goal!
          </p>
        </div>

        <div className="px-5 py-3 rounded-3xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white flex items-center gap-3 shadow-neon-cyan">
          <Gem className="w-7 h-7 fill-cyan-200 text-cyan-100" />
          <div>
            <p className="text-[11px] font-extrabold uppercase text-white/80">Total Balance</p>
            <p className="text-2xl font-black">{rewards.diamondBalance} Diamonds</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="sesa-card p-4">
          <p className="text-xs font-extrabold text-slate-400">5 Correct in a Row</p>
          <p className="text-lg font-black text-cyan-300 mt-1">+{rewards.rewardRules.streak5Diamonds} 💎</p>
        </div>
        <div className="sesa-card p-4">
          <p className="text-xs font-extrabold text-slate-400">10 Correct in a Row</p>
          <p className="text-lg font-black text-violet-300 mt-1">+{rewards.rewardRules.streak10Diamonds} 💎</p>
        </div>
        <div className="sesa-card p-4">
          <p className="text-xs font-extrabold text-slate-400">Complete a Lesson</p>
          <p className="text-lg font-black text-emerald-300 mt-1">+{rewards.rewardRules.lessonDiamonds} 💎</p>
        </div>
        <div className="sesa-card p-4">
          <p className="text-xs font-extrabold text-slate-400">Complete Daily Goal</p>
          <p className="text-lg font-black text-amber-300 mt-1">+{rewards.rewardRules.dailyGoalDiamonds} 💎</p>
        </div>
      </div>

      <DailyRewardsStrip
        onClaimed={(res) => {
          setDailyBannerBonus(res.diamondsEarned);
          loadRewards();
        }}
      />

      <div className="space-y-3">
        <h2 className="text-xl font-black text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-300" />
          <span>Badges</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className={`sesa-card p-5 flex items-start gap-4 ${
                ach.earned ? 'border-amber-400/50 shadow-neon-purple' : 'opacity-60'
              }`}
            >
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: ach.earned ? ach.badgeColor : '#334155' }}
              >
                {ach.earned ? <Sparkles className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
              </div>
              <div className="space-y-1">
                <h3 className="font-black text-white">{ach.title}</h3>
                <p className="text-xs font-semibold text-slate-400">{ach.description}</p>
                <p className="text-xs font-black text-cyan-300">
                  {ach.earned ? 'Earned!' : `Reward: +${ach.diamondReward} 💎`}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="sesa-card p-5 space-y-4">
        <h2 className="text-lg font-black text-white flex items-center gap-2">
          <Flame className="w-5 h-5 text-cyan-300" />
          <span>Diamond Activity History</span>
        </h2>
        {rewards.transactions.length === 0 ? (
          <p className="text-sm font-semibold text-slate-400">No diamond transactions yet.</p>
        ) : (
          <div className="divide-y divide-white/10">
            {rewards.transactions.map((tx) => (
              <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-white">{tx.description}</p>
                  <p className="text-[11px] font-semibold text-slate-400">
                    {new Date(tx.createdAt).toLocaleString()}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full border font-black text-xs shrink-0 ${
                    tx.amount >= 0
                      ? 'bg-cyan-500/15 border-cyan-400/30 text-cyan-300'
                      : 'bg-rose-500/15 border-rose-400/30 text-rose-300'
                  }`}
                >
                  {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} 💎
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
