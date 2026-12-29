import { Response, NextFunction } from 'express';
import { ChallengePeriod, DiamondTxType, ProgressStatus, UserRole } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { AuthenticatedRequest } from '../middleware/auth';
import { getTodayDateString } from '../utils/date';
import {
  awardXp,
  claimDailyChestReward,
  getCurrentWeekKey,
  getDailyRewardsCalendar,
  grantDiamondsIdempotent,
  syncRegeneratedHearts,
} from '../services/rewardService';
import { aiExplanationService } from '../services/aiExplanationService';

function formatPrivacySafeName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export async function getChallenges(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const todayKey = getTodayDateString();
    const weekKey = getCurrentWeekKey();

    const [challenges, userChallenges] = await Promise.all([
      prisma.challenge.findMany({ where: { isActive: true }, orderBy: [{ period: 'asc' }, { createdAt: 'asc' }] }),
      prisma.userChallenge.findMany({
        where: { userId, periodKey: { in: [todayKey, weekKey] } },
      }),
    ]);

    const ucMap = new Map(userChallenges.map((u) => [`${u.challengeId}:${u.periodKey}`, u]));

    const items = challenges.map((ch) => {
      const pKey = ch.period === ChallengePeriod.DAILY ? todayKey : weekKey;
      const uc = ucMap.get(`${ch.id}:${pKey}`);
      return {
        ...ch,
        periodKey: pKey,
        progressCount: uc?.progressCount || 0,
        isCompleted: uc?.isCompleted || false,
        isSkipped: uc?.isSkipped || false,
        claimedAt: uc?.claimedAt || null,
      };
    });

    res.json({ success: true, data: { challenges: items } });
  } catch (err) {
    next(err);
  }
}

export async function claimChallenge(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const challengeId = String(req.params.id);
    const challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
    if (!challenge) throw new AppError('Challenge not found.', 404, 'CHALLENGE_NOT_FOUND');

    const periodKey = challenge.period === ChallengePeriod.DAILY ? getTodayDateString() : getCurrentWeekKey();
    const uc = await prisma.userChallenge.findUnique({
      where: { userId_challengeId_periodKey: { userId, challengeId, periodKey } },
    });

    if (!uc || !uc.isCompleted) {
      throw new AppError('Complete this challenge before claiming the reward.', 400, 'NOT_COMPLETED');
    }
    if (uc.claimedAt) {
      throw new AppError('Challenge reward already claimed.', 409, 'ALREADY_CLAIMED');
    }

    const diamondsEarned = await prisma.$transaction(async (tx) => {
      await tx.userChallenge.update({
        where: { id: uc.id },
        data: { claimedAt: new Date() },
      });
      return grantDiamondsIdempotent(tx, {
        userId,
        amount: challenge.rewardDiamonds,
        type: DiamondTxType.CHALLENGE_COMPLETE,
        description: `Completed challenge: ${challenge.title}`,
        idempotencyKey: `challenge:${userId}:${challenge.id}:${periodKey}`,
      });
    });

    const xpRes = await awardXp(userId, challenge.rewardXp);
    res.json({
      success: true,
      data: {
        diamondsEarned,
        xpEarned: challenge.rewardXp,
        xp: xpRes.xp,
        level: xpRes.level,
        leveledUp: xpRes.leveledUp,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function skipChallenge(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const challengeId = String(req.params.id);
    const challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
    if (!challenge) throw new AppError('Challenge not found.', 404, 'CHALLENGE_NOT_FOUND');

    const periodKey = challenge.period === ChallengePeriod.DAILY ? getTodayDateString() : getCurrentWeekKey();
    await prisma.userChallenge.upsert({
      where: { userId_challengeId_periodKey: { userId, challengeId, periodKey } },
      create: { userId, challengeId, periodKey, isSkipped: true },
      update: { isSkipped: true },
    });

    res.json({ success: true, data: { skipped: true } });
  } catch (err) {
    next(err);
  }
}

export async function getLeaderboard(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const tab = String(req.query.tab || 'weekly');

    const myProfile = await prisma.userProfile.findUnique({
      where: { userId },
      include: { grade: true },
    });

    const students = await prisma.user.findMany({
      where: {
        role: UserRole.STUDENT,
        isActive: true,
        profile: { leaderboardOptIn: true },
      },
      include: {
        profile: { include: { grade: true } },
        achievements: true,
      },
      take: 40,
    });

    let filtered = students;
    if (tab === 'class' && myProfile?.gradeId) {
      filtered = students.filter((s) => s.profile?.gradeId === myProfile.gradeId);
    }

    const sorted = filtered
      .sort((a, b) => (b.profile?.xp || 0) - (a.profile?.xp || 0))
      .map((u, idx) => ({
        rank: idx + 1,
        isMe: u.id === userId,
        displayName: u.id === userId ? `${u.fullName} (You)` : formatPrivacySafeName(u.fullName),
        avatarEmoji: u.profile?.avatarEmoji || '🦊',
        avatarColor: u.profile?.avatarColor || '#7456E8',
        equippedAvatarJson: u.profile?.equippedAvatarJson || null,
        gradeName: u.profile?.grade?.name || 'Explorer',
        xp: u.profile?.xp || 0,
        level: u.profile?.level || 1,
        streakDays: u.profile?.currentStreakDays || 0,
        badgesCount: u.achievements.length,
      }));

    const myRankEntry = sorted.find((e) => e.isMe) || null;
    const nextGoalXp = myProfile ? myProfile.level * 100 - myProfile.xp : 100;

    res.json({
      success: true,
      data: {
        tab,
        leaderboardOptIn: myProfile?.leaderboardOptIn ?? true,
        entries: sorted,
        myRank: myRankEntry,
        personalGoal: `Earn ${Math.max(10, nextGoalXp)} more XP to reach Level ${(myProfile?.level || 1) + 1}!`,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getBattles(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const battles = await prisma.multiplayerBattle.findMany({
      where: { isActive: true },
      include: {
        subject: true,
        entries: {
          orderBy: [{ scorePercent: 'desc' }, { timeSeconds: 'asc' }],
          include: {
            user: {
              select: { id: true, fullName: true, profile: { select: { avatarEmoji: true } } },
            },
          },
        },
      },
    });

    const formatted = battles.map((b) => ({
      id: b.id,
      title: b.title,
      description: b.description,
      mode: b.mode,
      subjectName: b.subject.name,
      subjectColor: b.subject.color,
      quizId: b.quizId,
      rewardXp: b.rewardXp,
      rewardDiamonds: b.rewardDiamonds,
      myEntry: b.entries.find((e) => e.userId === userId) || null,
      standings: b.entries.slice(0, 5).map((e, i) => ({
        rank: i + 1,
        displayName: e.userId === userId ? 'You' : formatPrivacySafeName(e.user.fullName),
        avatarEmoji: e.user.profile?.avatarEmoji || '🦊',
        scorePercent: e.scorePercent,
        timeSeconds: e.timeSeconds,
      })),
    }));

    res.json({ success: true, data: { battles: formatted } });
  } catch (err) {
    next(err);
  }
}

export async function submitBattleScore(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const battleId = String(req.params.id);
    const { scorePercent, correctCount, totalQuestions, timeSeconds } = req.body;

    const battle = await prisma.multiplayerBattle.findUnique({ where: { id: battleId } });
    if (!battle) throw new AppError('Battle not found.', 404, 'BATTLE_NOT_FOUND');

    const existing = await prisma.battleEntry.findUnique({
      where: { battleId_userId: { battleId, userId } },
    });

    const entry = await prisma.battleEntry.upsert({
      where: { battleId_userId: { battleId, userId } },
      create: { battleId, userId, scorePercent, correctCount, totalQuestions, timeSeconds },
      update: {
        scorePercent: Math.max(existing?.scorePercent || 0, scorePercent),
        correctCount: Math.max(existing?.correctCount || 0, correctCount),
        timeSeconds: existing ? Math.min(existing.timeSeconds, timeSeconds) : timeSeconds,
      },
    });

    let diamondsEarned = 0;
    let xpEarned = 0;
    if (!existing) {
      diamondsEarned = await prisma.$transaction((tx) =>
        grantDiamondsIdempotent(tx, {
          userId,
          amount: battle.rewardDiamonds,
          type: DiamondTxType.BATTLE_REWARD,
          description: `Completed async battle: ${battle.title}`,
          idempotencyKey: `battle:${userId}:${battleId}`,
        })
      );
      await awardXp(userId, battle.rewardXp);
      xpEarned = battle.rewardXp;
    }

    res.json({ success: true, data: { entry, diamondsEarned, xpEarned } });
  } catch (err) {
    next(err);
  }
}

export async function askAssistant(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { question, subject } = req.body as { question: string; subject?: string };
    const [user, profile] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } }),
      prisma.userProfile.findUnique({
        where: { userId },
        include: { grade: true },
      }),
    ]);

    const response = await aiExplanationService.askSesaBuddy({
      question,
      studentName: user?.fullName,
      gradeNumber: profile?.grade?.number || 5,
      ageGroup: profile?.ageGroup,
      diamondBalance: profile?.diamondBalance ?? 0,
      level: profile?.level ?? 1,
      streakDays: profile?.currentStreakDays ?? 0,
      subject,
    });

    res.json({ success: true, data: response });
  } catch (err) {
    next(err);
  }
}

export async function getNotifications(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const notifications = await prisma.userNotification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    res.json({
      success: true,
      data: {
        notifications,
        unreadCount: notifications.filter((n) => !n.isRead).length,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationsRead(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    await prisma.userNotification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    res.json({ success: true, data: { read: true } });
  } catch (err) {
    next(err);
  }
}

export async function getDailyRewards(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getDailyRewardsCalendar(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function claimDailyChest(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await claimDailyChestReward(req.user!.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function refillHeartsPractice(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const updated = await prisma.userProfile.update({
      where: { userId },
      data: { hearts: 5, heartsUpdatedAt: new Date() },
      select: { hearts: true, maxHearts: true },
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function getRecommendations(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const [profile, attempts, progress] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId }, include: { grade: true } }),
      prisma.quizAttempt.findMany({
        where: { userId, isCompleted: true },
        include: { quiz: { include: { lesson: { include: { unit: { include: { subject: true } } } } } } },
        orderBy: { completedAt: 'desc' },
        take: 15,
      }),
      prisma.userProgress.findMany({
        where: { userId, status: ProgressStatus.COMPLETED },
        select: { lessonId: true },
      }),
    ]);

    const completedIds = new Set(progress.map((p) => p.lessonId));

    // Rule-based weak subject detection
    const subjectScores = new Map<string, { name: string; sum: number; count: number }>();
    for (const a of attempts) {
      const sub = a.quiz.lesson.unit.subject;
      const cur = subjectScores.get(sub.id) || { name: sub.name, sum: 0, count: 0 };
      cur.sum += a.scorePercent;
      cur.count += 1;
      subjectScores.set(sub.id, cur);
    }

    let weakSubject: { id: string; name: string; avg: number } | null = null;
    for (const [id, data] of subjectScores.entries()) {
      const avg = Math.round(data.sum / data.count);
      if (avg < 75 && (!weakSubject || avg < weakSubject.avg)) {
        weakSubject = { id, name: data.name, avg };
      }
    }

    const gradeId = profile?.gradeId;
    const candidate = await prisma.lesson.findFirst({
      where: {
        id: { notIn: Array.from(completedIds) },
        unit: {
          ...(gradeId ? { gradeId } : {}),
          ...(weakSubject ? { subjectId: weakSubject.id } : {}),
        },
      },
      include: { unit: { include: { subject: true } }, quizzes: { select: { id: true } } },
      orderBy: [{ unit: { orderIndex: 'asc' } }, { orderIndex: 'asc' }],
    });

    const hearts = await syncRegeneratedHearts(userId);

    res.json({
      success: true,
      data: {
        reason: weakSubject
          ? `Recommended to boost your ${weakSubject.name} accuracy (${weakSubject.avg}% average)`
          : 'Recommended next adventure in your learning journey!',
        hearts: hearts.hearts,
        maxHearts: hearts.maxHearts,
        recommendedLesson: candidate
          ? {
              id: candidate.id,
              title: candidate.title,
              worldName: candidate.unit.worldName,
              subjectName: candidate.unit.subject.name,
              subjectColor: candidate.unit.subject.color,
              quizId: candidate.quizzes[0]?.id || null,
            }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
}
