import React, { useEffect, useState } from 'react';
import { CalendarDays, Check, Gem, Gift, Lock, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { playSesaSound } from '../services/sound';

export interface DailyRewardSlot {
  day: number;
  title: string;
  diamonds: number;
  xp: number;
  badge: string;
  status: 'CLAIMED' | 'AVAILABLE' | 'LOCKED';
}

export interface DailyRewardsData {
  claimedToday: boolean;
  currentDay: number;
  totalClaims: number;
  nextRewardDiamonds: number;
  days: DailyRewardSlot[];
}

interface DailyRewardsStripProps {
  onClaimed?: (res: { diamondsEarned: number; xpEarned: number; dayNumber: number }) => void;
  refreshTrigger?: number;
}

export const DailyRewardsStrip: React.FC<DailyRewardsStripProps> = ({
  onClaimed,
  refreshTrigger = 0,
}) => {
  const { user, refreshUser } = useAuth();
  const [data, setData] = useState<DailyRewardsData | null>(null);
  const [claiming, setClaiming] = useState(false);

  const loadCalendar = () => {
    api
      .get<DailyRewardsData>('/rewards/daily')
      .then(setData)
      .catch(() => {});
  };

  useEffect(() => {
    loadCalendar();
  }, [refreshTrigger]);

  const handleClaimToday = async () => {
    setClaiming(true);
    try {
      const res = await api.post<{
        alreadyClaimed: boolean;
        dayNumber: number;
        diamondsEarned: number;
        xpEarned: number;
      }>('/rewards/daily-chest');
      if (!res.alreadyClaimed && res.diamondsEarned > 0) {
        playSesaSound('chest', user?.profile?.soundEnabled ?? true);
        await refreshUser();
        loadCalendar();
        onClaimed?.(res);
      } else {
        loadCalendar();
      }
    } finally {
      setClaiming(false);
    }
  };

  if (!data) return null;

  return (
    <div
      data-testid="daily-rewards-calendar"
      className="sesa-card p-5 border-amber-400/35 bg-gradient-to-br from-[#1A163D] via-[#13182E] to-[#0E2239] space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <span>7-Day Daily Rewards</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-black uppercase">
                Day {data.currentDay}/7
              </span>
            </h2>
            <p className="text-xs font-bold text-slate-300">
              {data.claimedToday
                ? 'Today’s reward claimed! Come back tomorrow to keep building toward +100 💎!'
                : `Claim your Day ${data.currentDay} bonus (+${data.nextRewardDiamonds} 💎) right now!`}
            </p>
          </div>
        </div>

        {!data.claimedToday ? (
          <button
            type="button"
            disabled={claiming}
            onClick={handleClaimToday}
            className="btn-chunky px-5 py-2.5 bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow-chunky-yellow text-xs shrink-0"
          >
            <Gift className="w-4 h-4" />
            <span>{claiming ? 'Claiming...' : `Claim Day ${data.currentDay} (+${data.nextRewardDiamonds} 💎)`}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-black self-start sm:self-auto">
            <Check className="w-4 h-4" /> Claimed Today
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {data.days.map((slot) => {
          const isClaimed = slot.status === 'CLAIMED';
          const isAvailable = slot.status === 'AVAILABLE';
          const isJackpot = slot.day === 7;

          return (
            <div
              key={slot.day}
              className={`rounded-2xl p-3 border text-center space-y-1.5 transition-all ${
                isAvailable
                  ? 'bg-gradient-to-b from-amber-500/25 to-[#171E3E] border-amber-400 shadow-neon-purple scale-[1.02]'
                  : isClaimed
                  ? 'bg-emerald-500/15 border-emerald-400/40'
                  : isJackpot
                  ? 'bg-violet-500/15 border-violet-400/40'
                  : 'bg-[#0B0E1A]/65 border-white/10 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-black uppercase">
                <span className={isAvailable ? 'text-amber-300' : 'text-slate-400'}>
                  {slot.badge}
                </span>
                {isClaimed ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : isAvailable ? (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                ) : (
                  <Lock className="w-3 h-3 text-slate-500" />
                )}
              </div>

              <div className="flex items-center justify-center gap-1 text-base font-black text-cyan-300">
                <Gem className="w-4 h-4 fill-cyan-300" />
                <span>+{slot.diamonds}</span>
              </div>

              <p className="text-[10px] font-extrabold text-slate-300 truncate">{slot.title}</p>
              <p className="text-[10px] font-bold text-violet-300">+{slot.xp} XP</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
