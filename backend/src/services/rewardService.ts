import { ChallengeMetric, ChallengePeriod, DiamondTxType, Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { getTodayDateString, getYesterdayDateString } from '../utils/date';

export function calculateLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.max(0, xp) / 100) + 1);
}

export function getCurrentWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export async function getRewardConfig() {
  let config = await prisma.rewardConfig.findUnique({ where: { id: 'default' } });
  if (!config) {
    config = await prisma.rewardConfig.create({
      data: {
        id: 'default',
        streak5Diamonds: 10,
        streak10Diamonds: 20,
        lessonDiamonds: 5,
        dailyGoalDiamonds: 10,
        xpPerCorrect: 10,
        xpPerLesson: 30,
        dailyChestDiamonds: 5,
      },
    });
  }
  return config;
}

export async function grantDiamondsIdempotent(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    amount: number;
    type: DiamondTxType;
    description: string;
    idempotencyKey: string;
  }
): Promise<number> {
  if (params.amount <= 0) return 0;

  const existing = await tx.diamondTransaction.findUnique({
    where: { idempotencyKey: params.idempotencyKey },
  });
  if (existing) return 0;

  await tx.diamondTransaction.create({
    data: {
      userId: params.userId,
      amount: params.amount,
      type: params.type,
      description: params.description,
      idempotencyKey: params.idempotencyKey,
    },
  });

  await tx.userProfile.update({
    where: { userId: params.userId },
    data: {
      diamondBalance: { increment: params.amount },
    },
  });

  return params.amount;
}

export async function processAnswerStreakReward(params: {
  userId: string;
  isCorrect: boolean;
  responseId: string;
}): Promise<{
  consecutiveCorrect: number;
  diamondsEarned: number;
  milestoneReached: 'STREAK_5' | 'STREAK_10' | null;
  totalDiamonds: number;
}> {
  const config = await getRewardConfig();

  return prisma.$transaction(async (tx) => {
    const profile = await tx.userProfile.findUnique({
      where: { userId: params.userId },
    });

    if (!profile) {
      return {
        consecutiveCorrect: 0,
        diamondsEarned: 0,
        milestoneReached: null,
        totalDiamonds: 0,
      };
    }

    if (!params.isCorrect) {
      const updated = await tx.userProfile.update({
        where: { userId: params.userId },
        data: {
          consecutiveCorrect: 0,
          streak5AwardedInCycle: false,
          streak10AwardedInCycle: false,
        },
      });
      return {
        consecutiveCorrect: 0,
        diamondsEarned: 0,
        milestoneReached: null,
        totalDiamonds: updated.diamondBalance,
      };
    }

    const nextStreak = profile.consecutiveCorrect + 1;
    let diamondsEarned = 0;
    let milestoneReached: 'STREAK_5' | 'STREAK_10' | null = null;
    let mark5 = profile.streak5AwardedInCycle;
    let mark10 = profile.streak10AwardedInCycle;

    if (nextStreak >= 5 && !profile.streak5AwardedInCycle) {
      const granted = await grantDiamondsIdempotent(tx, {
        userId: params.userId,
        amount: config.streak5Diamonds,
        type: DiamondTxType.STREAK_5,
        description: `5 correct answers in a row (+${config.streak5Diamonds} diamonds)`,
        idempotencyKey: `streak5:${params.userId}:${params.responseId}`,
      });
      diamondsEarned += granted;
      mark5 = true;
      milestoneReached = 'STREAK_5';
    }

    if (nextStreak >= 10 && !profile.streak10AwardedInCycle) {
      const granted = await grantDiamondsIdempotent(tx, {
        userId: params.userId,
        amount: config.streak10Diamonds,
        type: DiamondTxType.STREAK_10,
        description: `10 correct answers in a row (+${config.streak10Diamonds} diamonds)`,
        idempotencyKey: `streak10:${params.userId}:${params.responseId}`,
      });
      diamondsEarned += granted;
      mark10 = true;
      milestoneReached = 'STREAK_10';
    }

    const updated = await tx.userProfile.update({
      where: { userId: params.userId },
      data: {
        consecutiveCorrect: nextStreak,
        streak5AwardedInCycle: mark5,
        streak10AwardedInCycle: mark10,
      },
    });

    return {
      consecutiveCorrect: updated.consecutiveCorrect,
      diamondsEarned,
      milestoneReached,
      totalDiamonds: updated.diamondBalance,
    };
  });
}

export async function awardLessonCompletionReward(
  userId: string,
  lessonId: string,
  lessonTitle: string
): Promise<number> {
  const config = await getRewardConfig();
  return prisma.$transaction((tx) =>
    grantDiamondsIdempotent(tx, {
      userId,
      amount: config.lessonDiamonds,
      type: DiamondTxType.LESSON_COMPLETE,
      description: `Completed lesson: ${lessonTitle}`,
      idempotencyKey: `lesson_complete:${userId}:${lessonId}`,
    })
  );
}

export async function touchDailyStreakAndCheckGoal(userId: string, addSeconds = 0, addLesson = 0, addQuiz = 0) {
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();
  const config = await getRewardConfig();

  return prisma.$transaction(async (tx) => {
    const profile = await tx.userProfile.findUnique({ where: { userId } });
    if (!profile) {
      return { goalJustCompleted: false, diamondsEarned: 0, currentStreakDays: 0 };
    }

    let nextStreak = profile.currentStreakDays;
    if (profile.lastActiveDate !== today) {
      if (profile.lastActiveDate === yesterday) {
        nextStreak = profile.currentStreakDays + 1;
      } else {
        nextStreak = 1;
      }
      await tx.userProfile.update({
        where: { userId },
        data: {
          currentStreakDays: nextStreak,
          longestStreakDays: Math.max(profile.longestStreakDays, nextStreak),
          lastActiveDate: today,
        },
      });
    }

    const existingActivity = await tx.dailyLearningActivity.findUnique({
      where: { userId_activityDate: { userId, activityDate: today } },
    });

    const newActiveSeconds = (existingActivity?.activeSeconds || 0) + addSeconds;
    const goalMinutes = profile.dailyGoalMinutes || 20;
    const goalReachedNow = newActiveSeconds >= goalMinutes * 60;
    const wasAlreadyCompleted = existingActivity?.goalCompleted || false;

    await tx.dailyLearningActivity.upsert({
      where: { userId_activityDate: { userId, activityDate: today } },
      create: {
        userId,
        activityDate: today,
        activeSeconds: newActiveSeconds,
        lessonsCompleted: addLesson,
        quizzesCompleted: addQuiz,
        goalMinutes,
        goalCompleted: goalReachedNow,
        lastHeartbeatAt: new Date(),
      },
      update: {
        activeSeconds: newActiveSeconds,
        lessonsCompleted: { increment: addLesson },
        quizzesCompleted: { increment: addQuiz },
        goalMinutes,
        goalCompleted: wasAlreadyCompleted || goalReachedNow,
        lastHeartbeatAt: addSeconds > 0 ? new Date() : existingActivity?.lastHeartbeatAt,
      },
    });

    let diamondsEarned = 0;
    let goalJustCompleted = false;
    if (goalReachedNow && !wasAlreadyCompleted) {
      diamondsEarned = await grantDiamondsIdempotent(tx, {
        userId,
        amount: config.dailyGoalDiamonds,
        type: DiamondTxType.DAILY_GOAL_COMPLETE,
        description: `Completed daily ${goalMinutes}-minute learning goal (${today})`,
        idempotencyKey: `daily_goal:${userId}:${today}`,
      });
      goalJustCompleted = true;
    }

    return {
      goalJustCompleted,
      diamondsEarned,
      currentStreakDays: nextStreak,
    };
  });
}

export async function awardXp(userId: string, amount: number): Promise<{ xp: number; level: number; leveledUp: boolean }> {
  if (amount <= 0) {
    const p = await prisma.userProfile.findUnique({ where: { userId } });
    return { xp: p?.xp || 0, level: p?.level || 1, leveledUp: false };
  }

  const profile = await prisma.userProfile.findUnique({ where: { userId } });
  if (!profile) return { xp: 0, level: 1, leveledUp: false };

  const newXp = profile.xp + amount;
  const newLevel = calculateLevelFromXp(newXp);
  const leveledUp = newLevel > profile.level;

  await prisma.userProfile.update({
    where: { userId },
    data: { xp: newXp, level: newLevel },
  });

  if (leveledUp) {
    await prisma.userNotification.create({
      data: {
        userId,
        title: `Level ${newLevel} Reached!`,
        body: `Awesome job! You reached Level ${newLevel} with ${newXp} XP!`,
        category: 'REWARD',
      },
    });
  }

  return { xp: newXp, level: newLevel, leveledUp };
}

export async function syncRegeneratedHearts(userId: string): Promise<{ hearts: number; maxHearts: number }> {
  const profile = await prisma.userProfile.findUnique({ where: { userId } });
  if (!profile) return { hearts: 5, maxHearts: 5 };

  if (profile.hearts >= profile.maxHearts) {
    return { hearts: profile.hearts, maxHearts: profile.maxHearts };
  }

  const elapsedMinutes = Math.floor((Date.now() - profile.heartsUpdatedAt.getTime()) / (1000 * 60));
  const regen = Math.floor(elapsedMinutes / 15);
  if (regen <= 0) {
    return { hearts: profile.hearts, maxHearts: profile.maxHearts };
  }

  const nextHearts = Math.min(profile.maxHearts, profile.hearts + regen);
  await prisma.userProfile.update({
    where: { userId },
    data: { hearts: nextHearts, heartsUpdatedAt: new Date() },
  });

  return { hearts: nextHearts, maxHearts: profile.maxHearts };
}

export async function incrementChallengeProgress(
  userId: string,
  metric: ChallengeMetric,
  amount: number,
  subjectSlug?: string | null
): Promise<void> {
  if (amount <= 0) return;

  const todayKey = getTodayDateString();
  const weekKey = getCurrentWeekKey();

  const matchingChallenges = await prisma.challenge.findMany({
    where: {
      isActive: true,
      metric,
      OR: [{ subjectSlug: null }, ...(subjectSlug ? [{ subjectSlug }] : [])],
    },
  });

  for (const ch of matchingChallenges) {
    const periodKey = ch.period === ChallengePeriod.DAILY ? todayKey : weekKey;
    const existing = await prisma.userChallenge.findUnique({
      where: { userId_challengeId_periodKey: { userId, challengeId: ch.id, periodKey } },
    });

    if (existing?.isSkipped || existing?.claimedAt) continue;

    const nextProgress = Math.min(ch.targetCount, (existing?.progressCount || 0) + amount);
    const completed = nextProgress >= ch.targetCount;

    await prisma.userChallenge.upsert({
      where: { userId_challengeId_periodKey: { userId, challengeId: ch.id, periodKey } },
      create: {
        userId,
        challengeId: ch.id,
        periodKey,
        progressCount: nextProgress,
        isCompleted: completed,
      },
      update: {
        progressCount: nextProgress,
        isCompleted: completed,
      },
    });
  }
}

export const DAILY_REWARD_SCHEDULE = [
  { day: 1, title: 'Starter Spark', diamonds: 5, xp: 15, badge: 'Day 1' },
  { day: 2, title: 'Study Boost', diamonds: 10, xp: 20, badge: 'Day 2' },
  { day: 3, title: 'Streak Power', diamonds: 15, xp: 25, badge: 'Day 3' },
  { day: 4, title: 'Super Scholar', diamonds: 20, xp: 30, badge: 'Day 4' },
  { day: 5, title: 'Champion Chest', diamonds: 30, xp: 40, badge: 'Day 5' },
  { day: 6, title: 'Epic Vault', diamonds: 40, xp: 50, badge: 'Day 6' },
  { day: 7, title: 'Mythic Jackpot', diamonds: 100, xp: 100, badge: 'Day 7' },
];

export async function getDailyRewardsCalendar(userId: string) {
  const today = getTodayDateString();
  const [profile, claimCount, config] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId } }),
    prisma.diamondTransaction.count({
      where: { userId, type: DiamondTxType.DAILY_CHEST },
    }),
    getRewardConfig(),
  ]);

  const claimedToday = profile?.lastDailyChestDate === today;
  const completedInCycle = claimCount === 0 ? 0 : claimedToday ? ((claimCount - 1) % 7) + 1 : claimCount % 7;
  const activeDayNumber = claimedToday ? completedInCycle : (claimCount % 7) + 1;

  const days = DAILY_REWARD_SCHEDULE.map((slot) => {
    const dayDiamonds = slot.day === 1 ? config.dailyChestDiamonds : slot.diamonds;
    let status: 'CLAIMED' | 'AVAILABLE' | 'LOCKED' = 'LOCKED';
    if (claimedToday) {
      status = slot.day <= completedInCycle ? 'CLAIMED' : 'LOCKED';
    } else {
      if (slot.day < activeDayNumber) status = 'CLAIMED';
      else if (slot.day === activeDayNumber) status = 'AVAILABLE';
      else status = 'LOCKED';
    }
    return {
      ...slot,
      diamonds: dayDiamonds,
      status,
    };
  });

  const activeSlot = days.find((d) => d.day === activeDayNumber) || days[0];

  return {
    claimedToday,
    currentDay: activeDayNumber,
    totalClaims: claimCount,
    nextRewardDiamonds: claimedToday ? 0 : activeSlot.diamonds,
    days,
  };
}

export async function claimDailyChestReward(userId: string): Promise<{
  alreadyClaimed: boolean;
  dayNumber: number;
  diamondsEarned: number;
  xpEarned: number;
  totalDiamonds: number;
  xp: number;
  level: number;
}> {
  const today = getTodayDateString();
  const config = await getRewardConfig();
  const [profile, priorClaims] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId } }),
    prisma.diamondTransaction.count({
      where: { userId, type: DiamondTxType.DAILY_CHEST },
    }),
  ]);

  if (!profile) {
    return { alreadyClaimed: true, dayNumber: 1, diamondsEarned: 0, xpEarned: 0, totalDiamonds: 0, xp: 0, level: 1 };
  }

  const dayNumber = (priorClaims % 7) + 1;
  if (profile.lastDailyChestDate === today) {
    return {
      alreadyClaimed: true,
      dayNumber: priorClaims === 0 ? 1 : ((priorClaims - 1) % 7) + 1,
      diamondsEarned: 0,
      xpEarned: 0,
      totalDiamonds: profile.diamondBalance,
      xp: profile.xp,
      level: profile.level,
    };
  }

  const scheduleSlot = DAILY_REWARD_SCHEDULE[dayNumber - 1] || DAILY_REWARD_SCHEDULE[0];
  const rewardDiamonds = dayNumber === 1 ? config.dailyChestDiamonds : scheduleSlot.diamonds;
  const rewardXp = scheduleSlot.xp;

  const diamondsEarned = await prisma.$transaction(async (tx) => {
    const granted = await grantDiamondsIdempotent(tx, {
      userId,
      amount: rewardDiamonds,
      type: DiamondTxType.DAILY_CHEST,
      description: `Daily Reward Day ${dayNumber}: ${scheduleSlot.title} (${today})`,
      idempotencyKey: `daily_chest:${userId}:${today}`,
    });

    await tx.userProfile.update({
      where: { userId },
      data: { lastDailyChestDate: today },
    });

    return granted;
  });

  const xpRes = await awardXp(userId, rewardXp);
  const refreshed = await prisma.userProfile.findUnique({ where: { userId } });

  return {
    alreadyClaimed: false,
    dayNumber,
    diamondsEarned,
    xpEarned: rewardXp,
    totalDiamonds: refreshed?.diamondBalance || profile.diamondBalance,
    xp: xpRes.xp,
    level: xpRes.level,
  };
}

export async function checkAndAwardAchievements(userId: string): Promise<Array<{ code: string; title: string; diamondReward: number }>> {
  const [profile, completedProgress, perfectQuizCount, allAchievements, existingUserAch] =
    await Promise.all([
      prisma.userProfile.findUnique({ where: { userId } }),
      prisma.userProgress.findMany({
        where: { userId, status: 'COMPLETED' },
        include: { lesson: { include: { unit: { include: { subject: true } } } } },
      }),
      prisma.quizAttempt.count({ where: { userId, isCompleted: true, scorePercent: 100 } }),
      prisma.achievement.findMany(),
      prisma.userAchievement.findMany({ where: { userId }, select: { achievementId: true } }),
    ]);

  if (!profile) return [];

  const completedLessonsCount = completedProgress.length;
  const completedSlugs = completedProgress.map((p) => p.lesson.unit.subject.slug);
  const mathCount = completedSlugs.filter((s) => s === 'mathematics').length;
  const hasLanguage = completedSlugs.some((s) => ['tamil', 'hindi', 'english'].includes(s));
  const hasScience = completedSlugs.includes('science');

  const earnedSet = new Set(existingUserAch.map((a) => a.achievementId));
  const newlyEarned: Array<{ code: string; title: string; diamondReward: number }> = [];

  for (const ach of allAchievements) {
    if (earnedSet.has(ach.id)) continue;

    let qualifies = false;
    if (ach.code === 'FIRST_LESSON' && completedLessonsCount >= 1) qualifies = true;
    if (ach.code === 'FIVE_LESSONS' && completedLessonsCount >= 5) qualifies = true;
    if (ach.code === 'MATHS_SUPERSTAR' && mathCount >= 3) qualifies = true;
    if (ach.code === 'PERFECT_QUIZ' && perfectQuizCount >= 1) qualifies = true;
    if (ach.code === 'STREAK_3' && profile.currentStreakDays >= 3) qualifies = true;
    if (ach.code === 'STREAK_7' && profile.currentStreakDays >= 7) qualifies = true;
    if (ach.code === 'DIAMOND_50' && profile.diamondBalance >= 50) qualifies = true;
    if (ach.code === 'VOCAB_CHAMPION' && hasLanguage) qualifies = true;
    if (ach.code === 'SCIENCE_EXPLORER' && hasScience) qualifies = true;
    if (ach.code === 'LEARNING_CHAMPION' && profile.level >= 3) qualifies = true;

    if (qualifies) {
      await prisma.$transaction(async (tx) => {
        const exists = await tx.userAchievement.findUnique({
          where: { userId_achievementId: { userId, achievementId: ach.id } },
        });
        if (exists) return;

        await tx.userAchievement.create({
          data: { userId, achievementId: ach.id },
        });

        await grantDiamondsIdempotent(tx, {
          userId,
          amount: ach.diamondReward,
          type: DiamondTxType.ACHIEVEMENT_BONUS,
          description: `Achievement unlocked: ${ach.title}`,
          idempotencyKey: `achievement:${userId}:${ach.code}`,
        });

        await tx.userNotification.create({
          data: {
            userId,
            title: `Achievement Unlocked: ${ach.title}`,
            body: `${ach.description} (+${ach.diamondReward} diamonds)`,
            category: 'REWARD',
          },
        });
      });
      newlyEarned.push({
        code: ach.code,
        title: ach.title,
        diamondReward: ach.diamondReward,
      });
    }
  }

  return newlyEarned;
}
