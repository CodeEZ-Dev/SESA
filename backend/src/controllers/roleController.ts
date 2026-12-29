import { Response, NextFunction } from 'express';
import { ProgressStatus, UserRole } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { AuthenticatedRequest } from '../middleware/auth';
import { getRewardConfig } from '../services/rewardService';

// ======================== ADMIN CONTROLLERS ========================

export async function getAdminStats(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const [totalStudents, totalTeachers, totalParents, totalSubjects, totalLessons, totalQuizAttempts, totalPurchases] =
      await Promise.all([
        prisma.user.count({ where: { role: UserRole.STUDENT } }),
        prisma.user.count({ where: { role: UserRole.TEACHER } }),
        prisma.user.count({ where: { role: UserRole.PARENT } }),
        prisma.subject.count(),
        prisma.lesson.count(),
        prisma.quizAttempt.count({ where: { isCompleted: true } }),
        prisma.subjectPurchase.count({ where: { status: 'COMPLETED' } }),
      ]);

    res.json({
      success: true,
      data: {
        totalStudents,
        totalTeachers,
        totalParents,
        totalSubjects,
        totalLessons,
        totalQuizAttempts,
        totalPurchases,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listUsers(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
        profile: {
          select: {
            diamondBalance: true,
            currentStreakDays: true,
            onboardingCompleted: true,
            grade: { select: { name: true } },
          },
        },
      },
    });
    res.json({ success: true, data: { users } });
  } catch (err) {
    next(err);
  }
}

export async function updateUserRole(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const targetUserId = String(req.params.id);
    const { role, isActive } = req.body as { role: UserRole; isActive?: boolean };

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        role,
        ...(isActive !== undefined ? { isActive } : {}),
      },
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });

    res.json({ success: true, data: { user: updated } });
  } catch (err) {
    next(err);
  }
}

export async function createSubject(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, slug, description, icon, color, priceInr, isActive } = req.body;
    const computedSlug =
      slug ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const subject = await prisma.subject.create({
      data: {
        name,
        slug: computedSlug,
        description,
        icon,
        color,
        priceInr,
        isActive,
      },
    });

    res.status(201).json({ success: true, data: { subject } });
  } catch (err) {
    next(err);
  }
}

export async function updateSubject(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const subjectId = String(req.params.id);
    const existing = await prisma.subject.findUnique({ where: { id: subjectId } });
    if (!existing) {
      throw new AppError('Subject not found.', 404, 'SUBJECT_NOT_FOUND');
    }

    const updated = await prisma.subject.update({
      where: { id: subjectId },
      data: req.body,
    });

    res.json({ success: true, data: { subject: updated } });
  } catch (err) {
    next(err);
  }
}

export async function createGrade(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { number, name } = req.body as { number: number; name: string };
    const ageGroup =
      number <= 3
        ? 'EARLY_PRIMARY'
        : number <= 6
        ? 'UPPER_PRIMARY'
        : number <= 9
        ? 'MIDDLE_SCHOOL'
        : 'HIGH_SCHOOL';

    const grade = await prisma.grade.create({
      data: { number, name, ageGroup },
    });

    res.status(201).json({ success: true, data: { grade } });
  } catch (err) {
    next(err);
  }
}

export async function listUnits(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const units = await prisma.unit.findMany({
      orderBy: [{ grade: { number: 'asc' } }, { subject: { sortOrder: 'asc' } }, { orderIndex: 'asc' }],
      include: {
        subject: { select: { id: true, name: true, color: true } },
        grade: { select: { id: true, name: true, number: true } },
        lessons: {
          orderBy: { orderIndex: 'asc' },
          include: {
            quizzes: {
              include: {
                questions: { orderBy: { orderIndex: 'asc' } },
              },
            },
          },
        },
      },
    });
    res.json({ success: true, data: { units } });
  } catch (err) {
    next(err);
  }
}

export async function createUnit(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { subjectId, gradeId, title, description, orderIndex, color, worldName, worldIcon, levelNumber, isBoss } = req.body;
    const unit = await prisma.unit.create({
      data: {
        subjectId,
        gradeId,
        title,
        description,
        orderIndex,
        color,
        ...(worldName ? { worldName } : { worldName: title }),
        ...(worldIcon ? { worldIcon } : {}),
        ...(levelNumber ? { levelNumber } : { levelNumber: orderIndex }),
        ...(isBoss !== undefined ? { isBoss } : {}),
      },
      include: { subject: true, grade: true },
    });
    res.status(201).json({ success: true, data: { unit } });
  } catch (err) {
    next(err);
  }
}

export async function createLesson(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { unitId, title, chapterName, description, lessonType, orderIndex, estimatedMinutes, contentCards } =
      req.body;

    const unit = await prisma.unit.findUnique({ where: { id: unitId } });
    if (!unit) {
      throw new AppError('Unit not found.', 404, 'UNIT_NOT_FOUND');
    }

    const lesson = await prisma.$transaction(async (tx) => {
      const createdLesson = await tx.lesson.create({
        data: {
          unitId,
          title,
          chapterName,
          description,
          lessonType,
          orderIndex,
          estimatedMinutes,
          contentJson: JSON.stringify(contentCards),
        },
      });

      const createdQuiz = await tx.quiz.create({
        data: {
          lessonId: createdLesson.id,
          title: `${title} Quiz`,
          description: `Practice questions for ${title}`,
        },
      });

      return { ...createdLesson, quiz: createdQuiz };
    });

    res.status(201).json({ success: true, data: { lesson } });
  } catch (err) {
    next(err);
  }
}

export async function createQuestion(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { quizId, type, prompt, options, correctAnswer, explanation, hint, language, orderIndex } = req.body;

    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: { _count: { select: { questions: true } } },
    });
    if (!quiz) {
      throw new AppError('Quiz not found.', 404, 'QUIZ_NOT_FOUND');
    }

    const question = await prisma.question.create({
      data: {
        quizId,
        type,
        prompt,
        optionsJson: options !== undefined ? JSON.stringify(options) : null,
        correctAnswer: typeof correctAnswer === 'string' ? correctAnswer : JSON.stringify(correctAnswer),
        explanation,
        hint,
        language,
        orderIndex: orderIndex || quiz._count.questions + 1,
      },
    });

    res.status(201).json({ success: true, data: { question } });
  } catch (err) {
    next(err);
  }
}

export async function updateQuestion(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const questionId = String(req.params.id);
    const { prompt, options, correctAnswer, explanation, hint } = req.body;

    const updated = await prisma.question.update({
      where: { id: questionId },
      data: {
        ...(prompt !== undefined ? { prompt } : {}),
        ...(options !== undefined ? { optionsJson: JSON.stringify(options) } : {}),
        ...(correctAnswer !== undefined
          ? { correctAnswer: typeof correctAnswer === 'string' ? correctAnswer : JSON.stringify(correctAnswer) }
          : {}),
        ...(explanation !== undefined ? { explanation } : {}),
        ...(hint !== undefined ? { hint } : {}),
      },
    });

    res.json({ success: true, data: { question: updated } });
  } catch (err) {
    next(err);
  }
}

export async function getAdminRewardConfig(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const config = await getRewardConfig();
    res.json({ success: true, data: { config } });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminRewardConfig(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    await getRewardConfig();
    const updated = await prisma.rewardConfig.update({
      where: { id: 'default' },
      data: req.body,
    });
    res.json({ success: true, data: { config: updated } });
  } catch (err) {
    next(err);
  }
}

// ======================== TEACHER CONTROLLERS ========================

export async function getTeacherStudents(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = req.user!.id;
    const isAdmin = req.user!.role === UserRole.ADMIN;

    const studentUsers = isAdmin
      ? await prisma.user.findMany({
          where: { role: UserRole.STUDENT },
          include: {
            profile: { include: { grade: true } },
            progress: { where: { status: ProgressStatus.COMPLETED } },
            quizAttempts: {
              where: { isCompleted: true },
              orderBy: { completedAt: 'desc' },
              take: 5,
              include: { quiz: { select: { title: true } } },
            },
          },
        })
      : (
          await prisma.teacherStudent.findMany({
            where: { teacherId },
            include: {
              student: {
                include: {
                  profile: { include: { grade: true } },
                  progress: { where: { status: ProgressStatus.COMPLETED } },
                  quizAttempts: {
                    where: { isCompleted: true },
                    orderBy: { completedAt: 'desc' },
                    take: 5,
                    include: { quiz: { select: { title: true } } },
                  },
                },
              },
            },
          })
        ).map((ts) => ts.student);

    const students = studentUsers.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      email: s.email,
      gradeName: s.profile?.grade?.name || 'Not selected',
      diamondBalance: s.profile?.diamondBalance || 0,
      currentStreakDays: s.profile?.currentStreakDays || 0,
      completedLessonsCount: s.progress.length,
      recentQuizzes: s.quizAttempts.map((qa) => ({
        id: qa.id,
        quizTitle: qa.quiz.title,
        scorePercent: qa.scorePercent,
        correctCount: qa.correctCount,
        totalQuestions: qa.totalQuestions,
        completedAt: qa.completedAt,
      })),
    }));

    res.json({ success: true, data: { students } });
  } catch (err) {
    next(err);
  }
}

// ======================== PARENT CONTROLLERS ========================

export async function getParentChildren(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const parentId = req.user!.id;
    const links = await prisma.parentChildLink.findMany({
      where: { parentId },
      include: {
        child: {
          include: {
            profile: { include: { grade: true } },
            progress: {
              where: { status: ProgressStatus.COMPLETED },
              include: { lesson: { select: { title: true, unit: { select: { subject: { select: { name: true } } } } } } },
              orderBy: { completedAt: 'desc' },
              take: 10,
            },
            dailyActivities: {
              orderBy: { activityDate: 'desc' },
              take: 7,
            },
            achievements: {
              include: { achievement: true },
            },
          },
        },
      },
    });

    const children = links.map((link) => {
      const c = link.child;
      const totalActiveMinutes7Days = c.dailyActivities.reduce(
        (sum, d) => sum + Math.floor(d.activeSeconds / 60),
        0
      );
      return {
        id: c.id,
        fullName: c.fullName,
        avatarEmoji: c.profile?.avatarEmoji || '🦊',
        gradeName: c.profile?.grade?.name || 'Not selected',
        dailyGoalMinutes: c.profile?.dailyGoalMinutes || 20,
        diamondBalance: c.profile?.diamondBalance || 0,
        currentStreakDays: c.profile?.currentStreakDays || 0,
        consentVerified: link.consentVerified,
        totalActiveMinutes7Days,
        dailyActivities: c.dailyActivities,
        completedLessons: c.progress.map((p) => ({
          lessonId: p.lessonId,
          title: p.lesson.title,
          subjectName: p.lesson.unit.subject.name,
          completedAt: p.completedAt,
          bestScorePercent: p.bestScorePercent,
        })),
        achievements: c.achievements.map((a) => a.achievement),
      };
    });

    res.json({ success: true, data: { children } });
  } catch (err) {
    next(err);
  }
}

export async function linkChildByCode(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const parentId = req.user!.id;
    const { inviteCode } = req.body as { inviteCode: string };

    const childProfile = await prisma.userProfile.findUnique({
      where: { parentInviteCode: inviteCode },
      include: { user: true },
    });

    if (!childProfile || childProfile.user.role !== UserRole.STUDENT) {
      throw new AppError('Invalid child invite code.', 404, 'INVALID_INVITE_CODE');
    }

    await prisma.$transaction([
      prisma.parentChildLink.upsert({
        where: { parentId_childId: { parentId, childId: childProfile.userId } },
        create: { parentId, childId: childProfile.userId, consentVerified: true },
        update: { consentVerified: true },
      }),
      prisma.userProfile.update({
        where: { userId: childProfile.userId },
        data: { parentalConsent: true },
      }),
    ]);

    res.json({
      success: true,
      data: { message: `Successfully linked ${childProfile.user.fullName}'s learning account.` },
    });
  } catch (err) {
    next(err);
  }
}

export async function getParentReminders(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const parentId = req.user!.id;
    const reminders = await prisma.parentReminder.findMany({
      where: { parentId },
      include: { child: { select: { id: true, fullName: true } } },
    });
    res.json({ success: true, data: { reminders } });
  } catch (err) {
    next(err);
  }
}

export async function upsertParentReminder(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const parentId = req.user!.id;
    const { childId, reminderTime, message, isEnabled } = req.body;

    const link = await prisma.parentChildLink.findUnique({
      where: { parentId_childId: { parentId, childId } },
    });
    if (!link && req.user!.role !== UserRole.ADMIN) {
      throw new AppError('Child is not linked to your parent account.', 403, 'FORBIDDEN');
    }

    const reminder = await prisma.parentReminder.upsert({
      where: { parentId_childId: { parentId, childId } },
      create: { parentId, childId, reminderTime, message, isEnabled },
      update: { reminderTime, message, isEnabled },
    });

    if (isEnabled) {
      await prisma.userNotification.create({
        data: {
          userId: childId,
          title: `Study Reminder (${reminderTime})`,
          body: message,
          category: 'REMINDER',
        },
      });
    }

    res.json({ success: true, data: { reminder } });
  } catch (err) {
    next(err);
  }
}
