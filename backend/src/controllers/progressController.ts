import { Response, NextFunction } from 'express';
import { ChallengeMetric, ProgressStatus, PurchaseStatus } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AuthenticatedRequest } from '../middleware/auth';
import { getLastNDaysStrings, getTodayDateString } from '../utils/date';
import {
  checkAndAwardAchievements,
  getRewardConfig,
  incrementChallengeProgress,
  syncRegeneratedHearts,
  touchDailyStreakAndCheckGoal,
} from '../services/rewardService';

export async function getDashboard(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const today = getTodayDateString();

    const [user, profile, userSubjects, purchases, completedProgress, todayActivity, userAchievements] =
      await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, fullName: true, email: true, role: true },
        }),
        prisma.userProfile.findUnique({
          where: { userId },
          include: { grade: true },
        }),
        prisma.userSubject.findMany({
          where: { userId },
          include: { subject: true },
        }),
        prisma.subjectPurchase.findMany({
          where: { userId, status: PurchaseStatus.COMPLETED },
          select: { subjectId: true },
        }),
        prisma.userProgress.findMany({
          where: { userId, status: ProgressStatus.COMPLETED },
          select: { lessonId: true },
        }),
        prisma.dailyLearningActivity.findUnique({
          where: { userId_activityDate: { userId, activityDate: today } },
        }),
        prisma.userAchievement.findMany({
          where: { userId },
          include: { achievement: true },
          orderBy: { earnedAt: 'desc' },
          take: 4,
        }),
      ]);

    const purchasedSet = new Set(purchases.map((p) => p.subjectId));
    const completedSet = new Set(completedProgress.map((p) => p.lessonId));

    const selectedSubjects = userSubjects.map((us) => ({
      ...us.subject,
      isFree: us.subject.priceInr === 0,
      isUnlocked: us.subject.priceInr === 0 || purchasedSet.has(us.subject.id),
    }));

    // Find next recommended lesson in student's grade & unlocked selected subjects
    const unlockedSubjectIds = selectedSubjects.filter((s) => s.isUnlocked).map((s) => s.id);
    let nextRecommendedLesson = null;

    if (profile?.gradeId && unlockedSubjectIds.length > 0) {
      const candidateLessons = await prisma.lesson.findMany({
        where: {
          unit: {
            gradeId: profile.gradeId,
            subjectId: { in: unlockedSubjectIds },
          },
        },
        orderBy: [{ unit: { subject: { sortOrder: 'asc' } } }, { unit: { orderIndex: 'asc' } }, { orderIndex: 'asc' }],
        include: {
          unit: { include: { subject: true } },
          quizzes: { select: { id: true } },
        },
      });

      const next = candidateLessons.find((l) => !completedSet.has(l.id)) || candidateLessons[0] || null;
      if (next) {
        nextRecommendedLesson = {
          id: next.id,
          title: next.title,
          chapterName: next.chapterName,
          description: next.description,
          estimatedMinutes: next.estimatedMinutes,
          lessonType: next.lessonType,
          unitTitle: next.unit.title,
          subjectId: next.unit.subject.id,
          subjectName: next.unit.subject.name,
          subjectColor: next.unit.subject.color,
          quizId: next.quizzes[0]?.id || null,
        };
      }
    }

    const dailyGoalMinutes = profile?.dailyGoalMinutes || 20;
    const activeSeconds = todayActivity?.activeSeconds || 0;
    const completedMinutes = Math.floor(activeSeconds / 60);
    const remainingMinutes = Math.max(0, dailyGoalMinutes - completedMinutes);
    const goalProgressPercent = Math.min(100, Math.round((activeSeconds / (dailyGoalMinutes * 60)) * 100));
    const heartsInfo = await syncRegeneratedHearts(userId);
    const unreadNotificationsCount = await prisma.userNotification.count({
      where: { userId, isRead: false },
    });

    res.json({
      success: true,
      data: {
        student: {
          id: user?.id,
          fullName: user?.fullName,
          email: user?.email,
          avatarEmoji: profile?.avatarEmoji || '🦊',
          avatarColor: profile?.avatarColor || '#7456E8',
          equippedAvatarJson: profile?.equippedAvatarJson || null,
          grade: profile?.grade || null,
          onboardingCompleted: profile?.onboardingCompleted || false,
        },
        stats: {
          diamondBalance: profile?.diamondBalance || 0,
          xp: profile?.xp || 0,
          level: profile?.level || 1,
          hearts: heartsInfo.hearts,
          maxHearts: heartsInfo.maxHearts,
          dailyChestAvailable: profile?.lastDailyChestDate !== today,
          unreadNotificationsCount,
          currentStreakDays: profile?.currentStreakDays || 0,
          longestStreakDays: profile?.longestStreakDays || 0,
          consecutiveCorrect: profile?.consecutiveCorrect || 0,
          completedLessonsCount: completedProgress.length,
        },
        dailyGoal: {
          goalMinutes: dailyGoalMinutes,
          completedMinutes,
          activeSeconds,
          remainingMinutes,
          progressPercent: goalProgressPercent,
          goalCompleted: todayActivity?.goalCompleted || false,
          lessonsCompletedToday: todayActivity?.lessonsCompleted || 0,
        },
        selectedSubjects,
        nextRecommendedLesson,
        recentAchievements: userAchievements.map((ua) => ({
          ...ua.achievement,
          earnedAt: ua.earnedAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getProgress(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const [profile, progressRows, quizAttempts] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId }, include: { grade: true } }),
      prisma.userProgress.findMany({
        where: { userId },
        include: {
          lesson: {
            include: {
              unit: { include: { subject: true, grade: true } },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.quizAttempt.findMany({
        where: { userId, isCompleted: true },
        include: {
          quiz: {
            include: {
              lesson: { include: { unit: { include: { subject: true } } } },
            },
          },
        },
        orderBy: { completedAt: 'desc' },
        take: 20,
      }),
    ]);

    res.json({
      success: true,
      data: {
        grade: profile?.grade || null,
        lessonsProgress: progressRows,
        recentQuizAttempts: quizAttempts,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getLearningActivity(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const days = getLastNDaysStrings(7);
    const today = getTodayDateString();

    const [profile, activities] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId } }),
      prisma.dailyLearningActivity.findMany({
        where: {
          userId,
          activityDate: { in: days },
        },
      }),
    ]);

    const actMap = new Map(activities.map((a) => [a.activityDate, a]));
    const weeklySummary = days.map((date) => {
      const entry = actMap.get(date);
      const goalMinutes = entry?.goalMinutes || profile?.dailyGoalMinutes || 20;
      const activeSeconds = entry?.activeSeconds || 0;
      const activeMinutes = Math.floor(activeSeconds / 60);
      return {
        date,
        activeSeconds,
        activeMinutes,
        goalMinutes,
        lessonsCompleted: entry?.lessonsCompleted || 0,
        quizzesCompleted: entry?.quizzesCompleted || 0,
        goalCompleted: entry?.goalCompleted || false,
      };
    });

    const todaySummary = weeklySummary.find((d) => d.date === today)!;

    res.json({
      success: true,
      data: {
        today: {
          ...todaySummary,
          remainingMinutes: Math.max(0, todaySummary.goalMinutes - todaySummary.activeMinutes),
        },
        weeklySummary,
        currentStreakDays: profile?.currentStreakDays || 0,
        longestStreakDays: profile?.longestStreakDays || 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function recordHeartbeat(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { seconds, lessonId } = req.body as { seconds: number; lessonId?: string };
    const today = getTodayDateString();

    const existing = await prisma.dailyLearningActivity.findUnique({
      where: { userId_activityDate: { userId, activityDate: today } },
    });

    // Server-side anti-cheat: do not allow crediting more than elapsed wall-clock time since last heartbeat
    let acceptedSeconds = Math.min(seconds, 60);
    if (existing?.lastHeartbeatAt) {
      const elapsedSeconds = Math.floor((Date.now() - existing.lastHeartbeatAt.getTime()) / 1000);
      if (elapsedSeconds < 2) {
        acceptedSeconds = 0;
      } else {
        acceptedSeconds = Math.min(acceptedSeconds, elapsedSeconds + 2);
      }
    }

    let result = { goalJustCompleted: false, diamondsEarned: 0, currentStreakDays: 0 };
    if (acceptedSeconds > 0) {
      result = await touchDailyStreakAndCheckGoal(userId, acceptedSeconds, 0, 0);
      if (lessonId) {
        await prisma.userProgress.updateMany({
          where: { userId, lessonId },
          data: { timeSpentSeconds: { increment: acceptedSeconds } },
        });
      }
      const prevMins = Math.floor((existing?.activeSeconds || 0) / 60);
      const newMins = Math.floor(((existing?.activeSeconds || 0) + acceptedSeconds) / 60);
      if (newMins > prevMins) {
        await incrementChallengeProgress(userId, ChallengeMetric.ACTIVE_MINUTES, newMins - prevMins);
      }
      await checkAndAwardAchievements(userId);
    }

    const updated = await prisma.dailyLearningActivity.findUnique({
      where: { userId_activityDate: { userId, activityDate: today } },
    });
    const profile = await prisma.userProfile.findUnique({ where: { userId } });

    const goalMinutes = profile?.dailyGoalMinutes || 20;
    const activeSeconds = updated?.activeSeconds || 0;
    const completedMinutes = Math.floor(activeSeconds / 60);

    res.json({
      success: true,
      data: {
        acceptedSeconds,
        goalCompleted: updated?.goalCompleted || false,
        goalJustCompleted: result.goalJustCompleted,
        diamondsEarned: result.diamondsEarned,
        totalDiamonds: profile?.diamondBalance || 0,
        completedMinutes,
        remainingMinutes: Math.max(0, goalMinutes - completedMinutes),
        goalMinutes,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getRewards(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const [profile, transactions, config] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId } }),
      prisma.diamondTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      getRewardConfig(),
    ]);

    res.json({
      success: true,
      data: {
        diamondBalance: profile?.diamondBalance || 0,
        consecutiveCorrect: profile?.consecutiveCorrect || 0,
        currentStreakDays: profile?.currentStreakDays || 0,
        rewardRules: config,
        transactions,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDiamonds(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const [profile, transactions] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId } }),
      prisma.diamondTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    res.json({
      success: true,
      data: {
        diamondBalance: profile?.diamondBalance || 0,
        transactions,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getAchievements(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const [allAchievements, earned] = await Promise.all([
      prisma.achievement.findMany({ orderBy: { diamondReward: 'asc' } }),
      prisma.userAchievement.findMany({ where: { userId } }),
    ]);

    const earnedMap = new Map(earned.map((e) => [e.achievementId, e.earnedAt]));

    const achievements = allAchievements.map((a) => ({
      ...a,
      earned: earnedMap.has(a.id),
      earnedAt: earnedMap.get(a.id) || null,
    }));

    res.json({ success: true, data: { achievements } });
  } catch (err) {
    next(err);
  }
}
