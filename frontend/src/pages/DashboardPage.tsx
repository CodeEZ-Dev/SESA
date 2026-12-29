import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  BookCheck,
  Clock,
  Flame,
  Gem,
  Gift,
  Heart,
  Lock,
  Map,
  Play,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { playSesaSound } from '../services/sound';
import { SesaMascot } from '../components/SesaMascot';
import { RobloxAvatar } from '../components/RobloxAvatar';
import { DailyRewardsStrip } from '../components/DailyRewardsStrip';
import { SubjectIcon } from '../components/SubjectIcon';
import { DiamondCelebration } from '../components/DiamondCelebration';
import { DashboardData, SubjectPath } from '../types';

interface WeeklyDay {
  date: string;
  activeMinutes: number;
  goalMinutes: number;
  lessonsCompleted: number;
  goalCompleted: boolean;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [paths, setPaths] = useState<SubjectPath[]>([]);
  const [weekly, setWeekly] = useState<WeeklyDay[]>([]);
  const [chestReward, setChestReward] = useState<number>(0);
  const [claimingChest, setClaimingChest] = useState(false);
  const [dailyRefresh, setDailyRefresh] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    try {
      const [dash, act, lp] = await Promise.all([
        api.get<DashboardData>('/dashboard'),
        api.get<{ weeklySummary: WeeklyDay[] }>('/learning-activity'),
        api.get<{ paths: SubjectPath[] }>('/learning-path'),
      ]);
      setDashboard(dash);
      setWeekly(act.weeklySummary);
      setPaths(lp.paths);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleOpenDailyChest = async () => {
    setClaimingChest(true);
    try {
      const res = await api.post<{ alreadyClaimed: boolean; diamondsEarned: number }>('/rewards/daily-chest');
      if (!res.alreadyClaimed && res.diamondsEarned > 0) {
        playSesaSound('chest', user?.profile?.soundEnabled ?? true);
        setChestReward(res.diamondsEarned);
        setDailyRefresh((n) => n + 1);
        await refreshUser();
        await loadAll();
      }
    } finally {
      setClaimingChest(false);
    }
  };

  const handleRefillHearts = async () => {
    await api.post('/rewards/hearts/refill');
    await refreshUser();
    await loadAll();
  };

  const handleStartDynamicQuiz = async () => {
    const res = await api.post<{ quizId: string }>('/quizzes/dynamic/start', {});
    navigate(`/quizzes/${res.quizId}?dynamic=1`);
  };

  if (loading || !dashboard) {
    return <div className="p-8 text-center font-extrabold text-cyan-300">Loading your SESA Arena...</div>;
  }

  const { student, stats, dailyGoal, selectedSubjects, nextRecommendedLesson, recentAchievements } = dashboard;
  const xpIntoLevel = stats.xp % 100;

  return (
    <div className="space-y-6">
      {chestReward > 0 && (
        <DiamondCelebration
          amount={chestReward}
          title="Daily Treasure Chest Opened!"
          subtitle="+15 XP Bonus!"
          onClose={() => setChestReward(0)}
        />
      )}

      {/* Neon Gaming Hero */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1C1642] via-[#151C36] to-[#0E243C] border border-violet-500/40 shadow-neon-purple p-6 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <Link
              to="/avatar"
              className="group relative rounded-3xl hover:scale-105 transition"
              title="Open Avatar Studio & Shop"
            >
              <RobloxAvatar
                equipped={student.equippedAvatarJson}
                fallbackEmoji={student.avatarEmoji}
                size={84}
                roundedClass="rounded-3xl"
                className="shadow-neon-cyan"
              />
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 text-[9px] font-black uppercase whitespace-nowrap">
                Customize
              </span>
            </Link>
          </div>
          <SesaMascot mood="happy" size={76} className="hidden sm:block shrink-0 animate-float-slow" />
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-violet-500/25 border border-violet-400/40 text-cyan-300 text-[11px] font-black uppercase tracking-wider">
              {student.grade?.name || 'SESA Explorer'} • Level {stats.level}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              {getTimeGreeting()}, superstar!
            </h1>
            <p className="text-sm font-semibold text-slate-300">
              Hey {student.fullName.split(' ')[0]},{' '}
              {dailyGoal.goalCompleted
                ? 'daily quest complete — keep your streak blazing! 🎉'
                : `${dailyGoal.remainingMinutes} min left to hit your ${dailyGoal.goalMinutes}-min daily goal.`}
            </p>
          </div>
        </div>

        <div className="w-full lg:w-72 bg-[#0B0E1A]/75 rounded-2xl p-4 space-y-3 border border-white/10">
          <div className="flex items-center justify-between text-xs font-black">
            <span className="flex items-center gap-1.5 text-slate-200">
              <Clock className="w-4 h-4 text-amber-300" />
              Daily Goal ({dailyGoal.completedMinutes}/{dailyGoal.goalMinutes}m)
            </span>
            <span className="text-cyan-300">{dailyGoal.progressPercent}%</span>
          </div>
          <div className="h-3 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${dailyGoal.progressPercent}%` }}
            />
          </div>
          {nextRecommendedLesson && (
            <button
              onClick={() => navigate(`/lessons/${nextRecommendedLesson.id}`)}
              className="btn-chunky w-full py-2.5 bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 shadow-chunky-green text-sm"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>Continue Learning</span>
            </button>
          )}
        </div>
      </div>

      {/* Glowing HUD Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="sesa-card p-4 border-cyan-400/25 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 flex items-center justify-center shrink-0">
            <Gem className="w-6 h-6 fill-cyan-300" />
          </div>
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase">Diamonds</p>
            <p className="text-xl font-black text-white">{stats.diamondBalance}</p>
          </div>
        </div>

        <div className="sesa-card p-4 border-violet-400/25 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-violet-500/15 border border-violet-400/30 text-violet-300 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black text-slate-400 uppercase">Lvl {stats.level}</p>
            <p className="text-xl font-black text-white">{stats.xp} XP</p>
            <div className="h-1.5 bg-white/10 rounded-full mt-1 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-violet-400 to-cyan-400" style={{ width: `${xpIntoLevel}%` }} />
            </div>
          </div>
        </div>

        <div className="sesa-card p-4 border-amber-400/25 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6 text-amber-400 fill-amber-400" />
          </div>
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase">Streak</p>
            <p className="text-xl font-black text-white">{stats.currentStreakDays} days</p>
          </div>
        </div>

        <div className="sesa-card p-4 border-rose-400/25 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-300 flex items-center justify-center shrink-0">
              <Heart className="w-6 h-6 fill-rose-400 text-rose-400" />
            </div>
            <div>
              <p className="text-[11px] font-black text-slate-400 uppercase">Hearts</p>
              <p className="text-xl font-black text-white">{stats.hearts}/{stats.maxHearts}</p>
            </div>
          </div>
          {stats.hearts < stats.maxHearts && (
            <button
              onClick={handleRefillHearts}
              className="text-[10px] font-black text-emerald-300 hover:underline"
            >
              Refill
            </button>
          )}
        </div>

        <div className="col-span-2 lg:col-span-1 sesa-card p-4 border-amber-400/40 bg-gradient-to-br from-amber-500/15 to-[#13182E] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Gift className="w-7 h-7 text-amber-300 shrink-0" />
            <div>
              <p className="text-[11px] font-black text-amber-300 uppercase">Daily Chest</p>
              <p className="text-xs font-extrabold text-slate-300">
                {stats.dailyChestAvailable ? 'Ready!' : 'Opened'}
              </p>
            </div>
          </div>
          {stats.dailyChestAvailable && (
            <button
              disabled={claimingChest}
              onClick={handleOpenDailyChest}
              className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-black shadow-chunky-yellow hover:brightness-110"
            >
              Open
            </button>
          )}
        </div>
      </div>

      {/* 7-Day Daily Rewards Streak Calendar */}
      <DailyRewardsStrip
        refreshTrigger={dailyRefresh}
        onClaimed={(res) => {
          setChestReward(res.diamondsEarned);
          loadAll();
        }}
      />

      {/* Next Recommended Quest */}
      {nextRecommendedLesson && (
        <div className="sesa-card p-5 sm:p-6 border-cyan-400/30 shadow-neon-cyan flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span
              className="inline-block px-3 py-0.5 rounded-full text-xs font-black text-white"
              style={{ backgroundColor: nextRecommendedLesson.subjectColor }}
            >
              Recommended Next • {nextRecommendedLesson.subjectName}
            </span>
            <h2 className="text-xl font-black text-white">{nextRecommendedLesson.title}</h2>
            <p className="text-sm font-semibold text-slate-400">
              {nextRecommendedLesson.unitTitle} • {nextRecommendedLesson.chapterName} • ~
              {nextRecommendedLesson.estimatedMinutes} min
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
            <button
              onClick={() => navigate(`/lessons/${nextRecommendedLesson.id}`)}
              className="btn-chunky px-6 py-3.5 bg-gradient-to-r from-violet-600 to-cyan-500 hover:brightness-110 text-white shadow-chunky-purple"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Start Adventure</span>
            </button>
            <button
              type="button"
              onClick={handleStartDynamicQuiz}
              className="btn-chunky px-5 py-3.5 bg-amber-400 hover:brightness-110 text-slate-950 shadow-chunky-yellow"
            >
              <Zap className="w-4 h-4" />
              <span>Dynamic Quiz</span>
            </button>
          </div>
        </div>
      )}

      {/* Subject Worlds Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Map className="w-5 h-5 text-cyan-300" />
            <span>Your Learning Worlds</span>
          </h2>
          <Link to="/subjects" className="text-sm font-black text-cyan-300 hover:underline">
            Explore &amp; Unlock Worlds →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(paths.length > 0 ? paths : selectedSubjects.map((s) => ({ subject: s, units: [] }))).map(
            (world) => {
              const sub = world.subject;
              const totalLessons = world.units.reduce((acc, u) => acc + u.lessons.length, 0);
              const doneLessons = world.units.reduce(
                (acc, u) => acc + u.lessons.filter((l) => l.status === 'COMPLETED').length,
                0
              );
              const totalStars = world.units.reduce(
                (acc, u) => acc + u.lessons.reduce((s, l) => s + (l.starsEarned || 0), 0),
                0
              );

              return (
                <div
                  key={sub.id}
                  onClick={() =>
                    sub.isUnlocked ? navigate(`/learn?subjectId=${sub.id}`) : navigate('/subjects')
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      sub.isUnlocked ? navigate(`/learn?subjectId=${sub.id}`) : navigate('/subjects');
                    }
                  }}
                  className="sesa-card p-5 hover:border-cyan-400/60 hover:shadow-neon-cyan transition cursor-pointer space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg"
                        style={{ backgroundColor: sub.color }}
                      >
                        <SubjectIcon icon={sub.icon} className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-black text-lg text-white">{sub.name} World</h3>
                        <p className="text-xs font-bold text-slate-400">
                          {sub.isUnlocked
                            ? `${doneLessons}/${totalLessons || 1} levels completed • ⭐ ${totalStars} stars`
                            : `Locked • Unlock for ₹${sub.priceInr}`}
                        </p>
                      </div>
                    </div>
                    {!sub.isUnlocked && <Lock className="w-5 h-5 text-amber-300" />}
                  </div>

                  {world.units.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {world.units.slice(0, 4).map((u) => {
                        const completed = u.lessons.every((l) => l.status === 'COMPLETED') && u.lessons.length > 0;
                        return (
                          <span
                            key={u.id}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                              completed
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                                : 'bg-white/5 text-slate-300 border border-white/10'
                            }`}
                          >
                            {completed ? '✓ ' : ''}
                            {u.worldName || u.title}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* Weekly Activity + Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="sesa-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              <span>Weekly Study Activity</span>
            </h3>
            <span className="text-xs font-bold text-slate-400">
              <BookCheck className="w-3.5 h-3.5 inline mr-1 text-cyan-300" />
              {stats.completedLessonsCount} lessons done
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-2">
            {weekly.map((day) => {
              const pct = Math.min(100, Math.round((day.activeMinutes / Math.max(1, day.goalMinutes)) * 100));
              const shortDay = new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, {
                weekday: 'short',
              });
              return (
                <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-extrabold text-slate-400">{day.activeMinutes}m</span>
                  <div className="w-full max-w-[32px] bg-[#0B0E1A] rounded-xl h-20 flex items-end overflow-hidden border border-white/10">
                    <div
                      className={`w-full rounded-xl transition-all ${
                        day.goalCompleted ? 'bg-emerald-400' : 'bg-cyan-400'
                      }`}
                      style={{ height: `${Math.max(8, pct)}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">{shortDay}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="sesa-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-300" />
              <span>Recent Achievements</span>
            </h3>
            <Link to="/achievements" className="text-xs font-black text-cyan-300 hover:underline">
              View All →
            </Link>
          </div>

          {recentAchievements.length === 0 ? (
            <p className="text-sm font-semibold text-slate-400 py-6 text-center">
              Complete your first adventure lesson to unlock your first SESA badge!
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentAchievements.map((ach) => (
                <div
                  key={ach.id}
                  className="p-3 rounded-2xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-between"
                >
                  <div>
                    <p className="font-black text-sm text-white">{ach.title}</p>
                    <p className="text-xs font-semibold text-slate-400">{ach.description}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#0B0E1A] text-cyan-300 text-xs font-black border border-cyan-400/30">
                    +{ach.diamondReward} 💎
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
