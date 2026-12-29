import { z } from 'zod';
import { Gender, LessonType, QuestionType, UserRole } from '@prisma/client';

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(80),
    dateOfBirth: z
      .string()
      .refine((val) => !Number.isNaN(Date.parse(val)), 'Valid date of birth is required')
      .refine((val) => {
        const d = new Date(val);
        const now = new Date();
        const age = now.getFullYear() - d.getFullYear();
        return d < now && age >= 4 && age <= 100;
      }, 'Student age must be between 4 and 100 years'),
    gender: z.nativeEnum(Gender).optional().default(Gender.PREFER_NOT_TO_SAY),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(100)
      .regex(/[A-Za-z]/, 'Password must include at least one letter')
      .regex(/[0-9]/, 'Password must include at least one number'),
    confirmPassword: z.string(),
    parentalConsent: z.boolean().optional().default(false),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email is required'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, 'Invalid reset token'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Password must include at least one letter')
      .regex(/[0-9]/, 'Password must include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  gender: z.nativeEnum(Gender).optional(),
  avatarEmoji: z.string().trim().min(1).max(8).optional(),
  avatarColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  dailyGoalMinutes: z.number().int().refine((v) => [10, 20, 30, 60].includes(v), {
    message: 'Daily goal must be 10, 20, 30, or 60 minutes',
  }).optional(),
  gradeId: z.string().min(1).optional(),
  parentalConsent: z.boolean().optional(),
  learningStyle: z.string().max(40).optional(),
  interests: z.array(z.string()).optional(),
  soundEnabled: z.boolean().optional(),
  musicEnabled: z.boolean().optional(),
  animationsEnabled: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
  preferredLanguage: z.string().max(10).optional(),
  highContrast: z.boolean().optional(),
  leaderboardOptIn: z.boolean().optional(),
});

export const onboardingSchema = z.object({
  subjectIds: z.array(z.string().min(1)).min(1, 'Select at least one subject'),
  gradeId: z.string().min(1, 'Please select your school grade'),
  dailyGoalMinutes: z.number().int().refine((v) => [10, 20, 30, 60].includes(v), {
    message: 'Daily goal must be 10, 20, 30, or 60 minutes',
  }),
  learningStyle: z.string().max(40).optional(),
  interests: z.array(z.string()).optional(),
});

export const heartbeatSchema = z.object({
  seconds: z.number().int().min(1).max(60),
  lessonId: z.string().optional(),
});

export const answerQuestionSchema = z.object({
  attemptId: z.string().optional(),
  questionId: z.string().min(1),
  answer: z.unknown(),
  mode: z.enum(['PRACTICE', 'CHALLENGE']).optional().default('PRACTICE'),
});

export const submitQuizSchema = z.object({
  attemptId: z.string().optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answer: z.unknown(),
      })
    )
    .optional(),
});

export const createSubjectSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/).optional(),
  description: z.string().trim().min(5).max(300),
  icon: z.string().trim().min(1).max(40).default('BookOpen'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#22C55E'),
  priceInr: z.number().int().min(0).max(10000).default(0),
  isActive: z.boolean().optional().default(true),
});

export const updateSubjectSchema = createSubjectSchema.partial();

export const createGradeSchema = z.object({
  number: z.number().int().min(1).max(12),
  name: z.string().trim().min(2).max(40),
});

export const createUnitSchema = z.object({
  subjectId: z.string().min(1),
  gradeId: z.string().min(1),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(300),
  orderIndex: z.number().int().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#7456E8'),
  worldName: z.string().trim().min(2).max(80).optional(),
  worldIcon: z.string().trim().min(1).max(40).optional(),
  levelNumber: z.number().int().min(1).optional(),
  isBoss: z.boolean().optional().default(false),
});

export const createLessonSchema = z.object({
  unitId: z.string().min(1),
  title: z.string().trim().min(2).max(120),
  chapterName: z.string().trim().min(1).max(80).default('Chapter 1'),
  description: z.string().trim().min(2).max(400),
  lessonType: z.nativeEnum(LessonType).default(LessonType.LESSON),
  orderIndex: z.number().int().min(1),
  estimatedMinutes: z.number().int().min(1).max(120).default(5),
  contentCards: z
    .array(
      z.object({
        title: z.string().min(1),
        body: z.string().min(1),
        example: z.string().optional(),
        tip: z.string().optional(),
      })
    )
    .min(1),
});

export const createQuestionSchema = z.object({
  quizId: z.string().min(1),
  type: z.nativeEnum(QuestionType),
  prompt: z.string().trim().min(2),
  options: z.unknown().optional(),
  correctAnswer: z.unknown(),
  explanation: z.string().trim().min(2),
  hint: z.string().optional(),
  language: z.string().min(2).max(10).default('en'),
  orderIndex: z.number().int().min(1).optional(),
});

export const updateQuestionSchema = z.object({
  prompt: z.string().trim().min(2).optional(),
  options: z.unknown().optional(),
  correctAnswer: z.unknown().optional(),
  explanation: z.string().trim().min(2).optional(),
  hint: z.string().optional(),
});

export const updateUserRoleSchema = z.object({
  role: z.nativeEnum(UserRole),
  isActive: z.boolean().optional(),
});

export const updateRewardConfigSchema = z.object({
  streak5Diamonds: z.number().int().min(0).max(500).optional(),
  streak10Diamonds: z.number().int().min(0).max(500).optional(),
  lessonDiamonds: z.number().int().min(0).max(500).optional(),
  dailyGoalDiamonds: z.number().int().min(0).max(500).optional(),
  xpPerCorrect: z.number().int().min(0).max(500).optional(),
  xpPerLesson: z.number().int().min(0).max(500).optional(),
  dailyChestDiamonds: z.number().int().min(0).max(500).optional(),
});

export const linkChildSchema = z.object({
  inviteCode: z.string().trim().min(4),
});

export const assistantAskSchema = z.object({
  question: z.string().trim().min(2).max(500),
  subject: z.string().max(60).optional(),
});

export const battleSubmitSchema = z.object({
  scorePercent: z.number().int().min(0).max(100),
  correctCount: z.number().int().min(0).max(100),
  totalQuestions: z.number().int().min(1).max(100),
  timeSeconds: z.number().int().min(1).max(3600).default(45),
});

export const parentReminderSchema = z.object({
  childId: z.string().min(1),
  reminderTime: z.string().regex(/^\d{2}:\d{2}$/),
  message: z.string().trim().min(2).max(200),
  isEnabled: z.boolean().default(true),
});

export const equipAvatarSchema = z.object({
  character: z.string().trim().min(1).max(40).optional(),
  hat: z.string().trim().min(1).max(40).optional(),
  glasses: z.string().trim().min(1).max(40).optional(),
  outfit: z.string().trim().min(1).max(40).optional(),
  aura: z.string().trim().min(1).max(40).optional(),
  pet: z.string().trim().min(1).max(40).optional(),
});
