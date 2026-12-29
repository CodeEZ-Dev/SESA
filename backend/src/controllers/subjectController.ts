import { Response, NextFunction } from 'express';
import crypto from 'crypto';
import { PurchaseStatus, UserRole } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { AuthenticatedRequest } from '../middleware/auth';

export async function listGrades(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const grades = await prisma.grade.findMany({
      orderBy: { number: 'asc' },
    });
    res.json({ success: true, data: { grades } });
  } catch (err) {
    next(err);
  }
}

export async function listSubjects(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const isStaff = req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.TEACHER;

    const [subjects, userSubjects, purchases] = await Promise.all([
      prisma.subject.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.userSubject.findMany({
        where: { userId },
        select: { subjectId: true },
      }),
      prisma.subjectPurchase.findMany({
        where: { userId, status: PurchaseStatus.COMPLETED },
        select: { subjectId: true },
      }),
    ]);

    const selectedSet = new Set(userSubjects.map((us) => us.subjectId));
    const purchasedSet = new Set(purchases.map((p) => p.subjectId));

    const enriched = subjects.map((sub) => ({
      ...sub,
      isFree: sub.priceInr === 0,
      isSelected: selectedSet.has(sub.id),
      isUnlocked: isStaff || sub.priceInr === 0 || purchasedSet.has(sub.id),
    }));

    res.json({ success: true, data: { subjects: enriched } });
  } catch (err) {
    next(err);
  }
}

export async function getSubjectById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const subjectId = String(req.params.id);
    const isStaff = req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.TEACHER;

    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
      include: {
        units: {
          orderBy: { orderIndex: 'asc' },
          include: {
            grade: true,
            _count: { select: { lessons: true } },
          },
        },
      },
    });

    if (!subject) {
      throw new AppError('Subject not found.', 404, 'SUBJECT_NOT_FOUND');
    }

    const [selected, purchase] = await Promise.all([
      prisma.userSubject.findUnique({
        where: { userId_subjectId: { userId, subjectId: subject.id } },
      }),
      prisma.subjectPurchase.findFirst({
        where: { userId, subjectId: subject.id, status: PurchaseStatus.COMPLETED },
      }),
    ]);

    res.json({
      success: true,
      data: {
        subject: {
          ...subject,
          isFree: subject.priceInr === 0,
          isSelected: Boolean(selected),
          isUnlocked: isStaff || subject.priceInr === 0 || Boolean(purchase),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function unlockSubject(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const subjectId = String(req.params.id);

    // Authoritative lookup from database — never trust price or payment status from frontend!
    const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
    if (!subject || !subject.isActive) {
      throw new AppError('Subject not found.', 404, 'SUBJECT_NOT_FOUND');
    }

    if (subject.priceInr === 0) {
      await prisma.userSubject.upsert({
        where: { userId_subjectId: { userId, subjectId: subject.id } },
        create: { userId, subjectId: subject.id },
        update: {},
      });

      res.json({
        success: true,
        data: {
          message: `${subject.name} is free and already unlocked!`,
          unlocked: true,
          isDemoPurchase: false,
        },
      });
      return;
    }

    const existingPurchase = await prisma.subjectPurchase.findFirst({
      where: { userId, subjectId: subject.id, status: PurchaseStatus.COMPLETED },
    });

    if (existingPurchase) {
      await prisma.userSubject.upsert({
        where: { userId_subjectId: { userId, subjectId: subject.id } },
        create: { userId, subjectId: subject.id },
        update: {},
      });

      res.json({
        success: true,
        data: {
          message: `${subject.name} is already unlocked.`,
          purchase: existingPurchase,
          unlocked: true,
        },
      });
      return;
    }

    const transactionRef = `DEMO-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

    const purchase = await prisma.$transaction(async (tx) => {
      const created = await tx.subjectPurchase.create({
        data: {
          userId,
          subjectId: subject.id,
          amountInr: subject.priceInr,
          currency: 'INR',
          paymentProvider: 'DEMO',
          transactionRef,
          status: PurchaseStatus.COMPLETED,
          isDemo: true,
        },
      });

      await tx.userSubject.upsert({
        where: { userId_subjectId: { userId, subjectId: subject.id } },
        create: { userId, subjectId: subject.id },
        update: {},
      });

      return created;
    });

    res.status(201).json({
      success: true,
      data: {
        message: `Demo Purchase – No real payment processed. ${subject.name} unlocked!`,
        notice: 'Demo Purchase – No real payment processed',
        purchase,
        unlocked: true,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSelectedSubjects(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { subjectIds } = req.body as { subjectIds: string[] };
    if (!Array.isArray(subjectIds) || subjectIds.length === 0) {
      throw new AppError('Select at least one subject.', 400, 'INVALID_SUBJECTS');
    }

    const validSubjects = await prisma.subject.findMany({
      where: { id: { in: subjectIds }, isActive: true },
    });
    if (validSubjects.length === 0) {
      throw new AppError('No valid subjects provided.', 400, 'INVALID_SUBJECTS');
    }

    await prisma.$transaction(async (tx) => {
      await tx.userSubject.deleteMany({ where: { userId } });
      await tx.userSubject.createMany({
        data: validSubjects.map((s) => ({ userId, subjectId: s.id })),
      });
    });

    res.json({
      success: true,
      data: { selectedSubjects: validSubjects },
    });
  } catch (err) {
    next(err);
  }
}
