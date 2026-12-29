import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { UserRole } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { env } from '../config/env';
import { AppError } from '../utils/errors';
import {
  calculateAgeAndGroup,
  generateInviteCode,
  hashPassword,
  hashToken,
  signAuthToken,
  verifyPassword,
} from '../utils/auth';
import { AuthenticatedRequest } from '../middleware/auth';

function setAuthCookie(res: Response, token: string): void {
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

async function getFormattedUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      createdAt: true,
      profile: {
        include: {
          grade: true,
        },
      },
      userSubjects: {
        include: {
          subject: true,
        },
      },
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    profile: user.profile,
    selectedSubjects: user.userSubjects.map((us) => us.subject),
  };
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { fullName, dateOfBirth, gender, email, password, parentalConsent } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const dob = new Date(dateOfBirth);
    const { ageGroup, isMinor } = calculateAgeAndGroup(dob);
    const passwordHash = await hashPassword(password);

    const createdUser = await prisma.user.create({
      data: {
        email,
        fullName,
        passwordHash,
        role: UserRole.STUDENT,
        profile: {
          create: {
            dateOfBirth: dob,
            ageGroup,
            gender,
            isMinor,
            diamondBalance: 20,
            parentalConsent: Boolean(parentalConsent),
            parentInviteCode: generateInviteCode('SESA'),
          },
        },
      },
    });

    const token = signAuthToken({
      userId: createdUser.id,
      email: createdUser.email,
      role: createdUser.role,
    });
    setAuthCookie(res, token);

    const formatted = await getFormattedUser(createdUser.id);
    res.status(201).json({
      success: true,
      data: { user: formatted },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });
    setAuthCookie(res, token);

    const formatted = await getFormattedUser(user.id);
    res.json({
      success: true,
      data: { user: formatted },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
  res.json({ success: true, data: { message: 'Logged out successfully.' } });
}

export async function me(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    }
    const formatted = await getFormattedUser(req.user.id);
    if (!formatted) {
      throw new AppError('User not found', 404, 'NOT_FOUND');
    }
    res.json({
      success: true,
      data: { user: formatted },
    });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    let devResetToken: string | undefined;
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      if (env.nodeEnv !== 'production') {
        devResetToken = rawToken;
      }
    }

    res.json({
      success: true,
      data: {
        message: 'If an account exists for that email, a password reset link has been generated.',
        ...(devResetToken ? { devResetToken } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token, password } = req.body;
    const tokenHash = hashToken(token);

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new AppError('Reset token is invalid or has expired.', 400, 'INVALID_RESET_TOKEN');
    }

    const passwordHash = await hashPassword(password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    res.json({
      success: true,
      data: { message: 'Password updated successfully. You can now log in.' },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const {
      fullName,
      gender,
      avatarEmoji,
      avatarColor,
      dailyGoalMinutes,
      gradeId,
      parentalConsent,
      learningStyle,
      interests,
      soundEnabled,
      musicEnabled,
      animationsEnabled,
      notificationsEnabled,
      preferredLanguage,
      highContrast,
      leaderboardOptIn,
    } = req.body;

    if (gradeId) {
      const gradeExists = await prisma.grade.findUnique({ where: { id: gradeId } });
      if (!gradeExists) {
        throw new AppError('Selected grade does not exist.', 404, 'GRADE_NOT_FOUND');
      }
    }

    await prisma.$transaction(async (tx) => {
      if (fullName) {
        await tx.user.update({
          where: { id: userId },
          data: { fullName },
        });
      }

      await tx.userProfile.update({
        where: { userId },
        data: {
          ...(gender !== undefined ? { gender } : {}),
          ...(avatarEmoji !== undefined ? { avatarEmoji } : {}),
          ...(avatarColor !== undefined ? { avatarColor } : {}),
          ...(dailyGoalMinutes !== undefined ? { dailyGoalMinutes } : {}),
          ...(gradeId !== undefined ? { gradeId } : {}),
          ...(parentalConsent !== undefined ? { parentalConsent } : {}),
          ...(learningStyle !== undefined ? { learningStyle } : {}),
          ...(interests !== undefined ? { interestsJson: JSON.stringify(interests) } : {}),
          ...(soundEnabled !== undefined ? { soundEnabled } : {}),
          ...(musicEnabled !== undefined ? { musicEnabled } : {}),
          ...(animationsEnabled !== undefined ? { animationsEnabled } : {}),
          ...(notificationsEnabled !== undefined ? { notificationsEnabled } : {}),
          ...(preferredLanguage !== undefined ? { preferredLanguage } : {}),
          ...(highContrast !== undefined ? { highContrast } : {}),
          ...(leaderboardOptIn !== undefined ? { leaderboardOptIn } : {}),
        },
      });
    });

    const formatted = await getFormattedUser(userId);
    res.json({
      success: true,
      data: { user: formatted },
    });
  } catch (err) {
    next(err);
  }
}

export async function completeOnboarding(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { subjectIds, gradeId, dailyGoalMinutes, learningStyle, interests } = req.body as {
      subjectIds: string[];
      gradeId: string;
      dailyGoalMinutes: number;
      learningStyle?: string;
      interests?: string[];
    };

    const grade = await prisma.grade.findUnique({ where: { id: gradeId } });
    if (!grade) {
      throw new AppError('Selected grade not found.', 404, 'GRADE_NOT_FOUND');
    }

    const subjects = await prisma.subject.findMany({
      where: { id: { in: subjectIds }, isActive: true },
    });
    if (subjects.length === 0) {
      throw new AppError('Please choose at least one valid subject.', 400, 'INVALID_SUBJECTS');
    }

    await prisma.$transaction(async (tx) => {
      await tx.userProfile.update({
        where: { userId },
        data: {
          gradeId: grade.id,
          dailyGoalMinutes,
          onboardingCompleted: true,
          ...(learningStyle ? { learningStyle } : {}),
          ...(interests ? { interestsJson: JSON.stringify(interests) } : {}),
        },
      });

      await tx.userSubject.deleteMany({ where: { userId } });
      await tx.userSubject.createMany({
        data: subjects.map((s) => ({
          userId,
          subjectId: s.id,
        })),
      });
    });

    const formatted = await getFormattedUser(userId);
    res.json({
      success: true,
      data: { user: formatted },
    });
  } catch (err) {
    next(err);
  }
}
