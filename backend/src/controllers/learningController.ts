import { Response, NextFunction } from 'express';
import { ChallengeMetric, ProgressStatus, PurchaseStatus, UserRole } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  awardLessonCompletionReward,
  awardXp,
  checkAndAwardAchievements,
  getRewardConfig,
  incrementChallengeProgress,
  touchDailyStreakAndCheckGoal,
} from '../services/rewardService';

export async function checkSubjectAccess(userId: string, role: UserRole, subjectId: string, priceInr: number): Promise<boolean> {
  if (role === UserRole.ADMIN || role === UserRole.TEACHER) return true;
  if (priceInr === 0) return true;
  const purchase = await prisma.subjectPurchase.findFirst({
    where: { userId, subjectId, status: PurchaseStatus.COMPLETED },
  });
  return Boolean(purchase);
}

export async function getLearningPath(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const subjectIdParam = req.query.subjectId as string | undefined;
    const gradeIdParam = req.query.gradeId as string | undefined;

    const [profile, userSubjects, purchases, allProgress] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId }, include: { grade: true } }),
      prisma.userSubject.findMany({
        where: { userId },
        include: { subject: true },
        orderBy: { subject: { sortOrder: 'asc' } },
      }),
      prisma.subjectPurchase.findMany({
        where: { userId, status: PurchaseStatus.COMPLETED },
        select: { subjectId: true },
      }),
      prisma.userProgress.findMany({ where: { userId } }),
    ]);

    const progressMap = new Map(allProgress.map((p) => [p.lessonId, p]));
    const purchasedSet = new Set(purchases.map((p) => p.subjectId));
    const isStaff = req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.TEACHER;

    let gradeId = gradeIdParam || profile?.gradeId;
    if (!gradeId) {
      const defaultGrade = await prisma.grade.findFirst({ where: { number: 5 } });
      gradeId = defaultGrade?.id;
    }

    let subjects = userSubjects.map((us) => us.subject);
    if (subjectIdParam) {
      const sub = await prisma.subject.findUnique({ where: { id: subjectIdParam } });
      if (sub) subjects = [sub];
    } else if (subjects.length === 0) {
      subjects = await prisma.subject.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } });
    }

    const paths = await Promise.all(
      subjects.map(async (subject) => {
        const isUnlocked = isStaff || subject.priceInr === 0 || purchasedSet.has(subject.id);

        const units = await prisma.unit.findMany({
          where: {
            subjectId: subject.id,
            ...(gradeId ? { gradeId } : {}),
          },
          orderBy: { orderIndex: 'asc' },
          include: {
            grade: true,
            lessons: {
              orderBy: { orderIndex: 'asc' },
              include: {
                quizzes: { select: { id: true, title: true, _count: { select: { questions: true } } } },
              },
            },
          },
        });

        let previousLessonCompleted = true; // First lesson in first unit starts available
        const formattedUnits = units.map((unit) => {
          const lessons = unit.lessons.map((lesson, lessonIdx) => {
            const prog = progressMap.get(lesson.id);
            let status: ProgressStatus = ProgressStatus.LOCKED;

            if (!isUnlocked) {
              status = ProgressStatus.LOCKED;
            } else if (prog?.status === ProgressStatus.COMPLETED) {
              status = ProgressStatus.COMPLETED;
            } else if (prog?.status === ProgressStatus.IN_PROGRESS) {
              status = ProgressStatus.IN_PROGRESS;
            } else if (previousLessonCompleted || (lessonIdx === 0 && !unit.isBoss)) {
              status = ProgressStatus.AVAILABLE;
            }

            previousLessonCompleted = status === ProgressStatus.COMPLETED;

            return {
              id: lesson.id,
              title: lesson.title,
              chapterName: lesson.chapterName,
              description: lesson.description,
              lessonType: lesson.lessonType,
              orderIndex: lesson.orderIndex,
              estimatedMinutes: lesson.estimatedMinutes,
              status,
              bestScorePercent: prog?.bestScorePercent || 0,
              starsEarned: prog?.starsEarned || (status === ProgressStatus.COMPLETED ? 2 : 0),
              quizId: lesson.quizzes[0]?.id || null,
              questionCount: lesson.quizzes[0]?._count.questions || 0,
            };
          });

          return {
            id: unit.id,
            title: unit.title,
            description: unit.description,
            orderIndex: unit.orderIndex,
            color: unit.color,
            worldName: unit.worldName,
            worldIcon: unit.worldIcon,
            levelNumber: unit.levelNumber,
            isBoss: unit.isBoss,
            gradeName: unit.grade.name,
            lessons,
          };
        });

        return {
          subject: {
            ...subject,
            isFree: subject.priceInr === 0,
            isUnlocked,
          },
          units: formattedUnits,
        };
      })
    );

    res.json({
      success: true,
      data: {
        grade: profile?.grade || null,
        paths,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listLessons(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const subjectId = req.query.subjectId as string | undefined;
    const gradeId = req.query.gradeId as string | undefined;
    const unitId = req.query.unitId as string | undefined;

    const lessons = await prisma.lesson.findMany({
      where: {
        ...(unitId ? { unitId } : {}),
        unit: {
          ...(subjectId ? { subjectId } : {}),
          ...(gradeId ? { gradeId } : {}),
        },
      },
      orderBy: [{ unit: { orderIndex: 'asc' } }, { orderIndex: 'asc' }],
      include: {
        unit: { include: { subject: true, grade: true } },
        quizzes: { select: { id: true, title: true } },
      },
    });

    res.json({ success: true, data: { lessons } });
  } catch (err) {
    next(err);
  }
}

export async function getLesson(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const lessonId = String(req.params.id);

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        unit: {
          include: {
            subject: true,
            grade: true,
          },
        },
        quizzes: {
          select: {
            id: true,
            title: true,
            description: true,
            passingScore: true,
            _count: { select: { questions: true } },
          },
        },
      },
    });

    if (!lesson) {
      throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
    }

    const hasAccess = await checkSubjectAccess(
      userId,
      req.user!.role,
      lesson.unit.subjectId,
      lesson.unit.subject.priceInr
    );

    if (!hasAccess) {
      throw new AppError(
        `Please unlock ${lesson.unit.subject.name} (₹${lesson.unit.subject.priceInr}) to access this lesson.`,
        403,
        'SUBJECT_LOCKED'
      );
    }

    const progress = await prisma.userProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId: lesson.id } },
    });

    let contentCards: Array<{ title: string; body: string; example?: string; tip?: string }> = [];
    try {
      contentCards = JSON.parse(lesson.contentJson);
    } catch {
      contentCards = [];
    }

    res.json({
      success: true,
      data: {
        lesson: {
          id: lesson.id,
          title: lesson.title,
          chapterName: lesson.chapterName,
          description: lesson.description,
          lessonType: lesson.lessonType,
          orderIndex: lesson.orderIndex,
          estimatedMinutes: lesson.estimatedMinutes,
          contentCards,
          unit: {
            id: lesson.unit.id,
            title: lesson.unit.title,
            color: lesson.unit.color,
            subject: lesson.unit.subject,
            grade: lesson.unit.grade,
          },
          quiz: lesson.quizzes[0] || null,
          progress: progress || { status: ProgressStatus.AVAILABLE, bestScorePercent: 0 },
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function startLesson(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const lessonId = String(req.params.id);

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { unit: { include: { subject: true } } },
    });

    if (!lesson) {
      throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
    }

    const hasAccess = await checkSubjectAccess(
      userId,
      req.user!.role,
      lesson.unit.subjectId,
      lesson.unit.subject.priceInr
    );

    if (!hasAccess) {
      throw new AppError('Subject is locked. Unlock it first.', 403, 'SUBJECT_LOCKED');
    }

    const progress = await prisma.userProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      create: {
        userId,
        lessonId,
        status: ProgressStatus.IN_PROGRESS,
        startedAt: new Date(),
      },
      update: {
        status: ProgressStatus.IN_PROGRESS,
        startedAt: new Date(),
      },
    });

    await touchDailyStreakAndCheckGoal(userId, 0, 0, 0);

    res.json({ success: true, data: { progress } });
  } catch (err) {
    next(err);
  }
}

export async function completeLesson(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const lessonId = String(req.params.id);

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { unit: { include: { subject: true } } },
    });

    if (!lesson) {
      throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
    }

    const hasAccess = await checkSubjectAccess(
      userId,
      req.user!.role,
      lesson.unit.subjectId,
      lesson.unit.subject.priceInr
    );

    if (!hasAccess) {
      throw new AppError('Subject is locked.', 403, 'SUBJECT_LOCKED');
    }

    const existing = await prisma.userProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    });
    const wasAlreadyCompleted = existing?.status === ProgressStatus.COMPLETED;

    const progress = await prisma.userProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      create: {
        userId,
        lessonId,
        status: ProgressStatus.COMPLETED,
        startedAt: new Date(),
        completedAt: new Date(),
        starsEarned: 3,
      },
      update: {
        status: ProgressStatus.COMPLETED,
        completedAt: existing?.completedAt || new Date(),
        starsEarned: Math.max(existing?.starsEarned || 0, 3),
      },
    });

    const config = await getRewardConfig();
    const lessonDiamonds = await awardLessonCompletionReward(userId, lesson.id, lesson.title);
    const xpResult = wasAlreadyCompleted
      ? await awardXp(userId, 0)
      : await awardXp(userId, config.xpPerLesson);
    const dailyResult = await touchDailyStreakAndCheckGoal(userId, 0, wasAlreadyCompleted ? 0 : 1, 0);

    if (!wasAlreadyCompleted) {
      await incrementChallengeProgress(userId, ChallengeMetric.LESSONS_COMPLETED, 1, lesson.unit.subject.slug);
      await incrementChallengeProgress(userId, ChallengeMetric.XP_EARNED, config.xpPerLesson);
      await incrementChallengeProgress(userId, ChallengeMetric.SUBJECT_PRACTICE, 1, lesson.unit.subject.slug);
    }

    const newlyEarnedAchievements = await checkAndAwardAchievements(userId);

    const profile = await prisma.userProfile.findUnique({
      where: { userId },
      select: { diamondBalance: true, currentStreakDays: true, xp: true, level: true },
    });

    res.json({
      success: true,
      data: {
        progress,
        rewards: {
          lessonDiamonds,
          xpEarned: wasAlreadyCompleted ? 0 : config.xpPerLesson,
          xp: xpResult.xp,
          level: xpResult.level,
          leveledUp: xpResult.leveledUp,
          dailyGoalDiamonds: dailyResult.diamondsEarned,
          goalJustCompleted: dailyResult.goalJustCompleted,
          newlyEarnedAchievements,
          totalDiamonds: profile?.diamondBalance || 0,
          currentStreakDays: profile?.currentStreakDays || 0,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}
