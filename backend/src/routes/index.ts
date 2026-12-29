import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { requireAuth, requireRole } from '../middleware/auth';
import { loginRateLimiter, authWriteRateLimiter } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import {
  answerQuestionSchema,
  assistantAskSchema,
  battleSubmitSchema,
  createGradeSchema,
  createLessonSchema,
  createQuestionSchema,
  createSubjectSchema,
  createUnitSchema,
  equipAvatarSchema,
  forgotPasswordSchema,
  heartbeatSchema,
  linkChildSchema,
  loginSchema,
  onboardingSchema,
  parentReminderSchema,
  registerSchema,
  resetPasswordSchema,
  submitQuizSchema,
  updateProfileSchema,
  updateQuestionSchema,
  updateRewardConfigSchema,
  updateSubjectSchema,
  updateUserRoleSchema,
} from '../validators/schemas';
import * as authCtrl from '../controllers/authController';
import * as subjectCtrl from '../controllers/subjectController';
import * as learningCtrl from '../controllers/learningController';
import * as quizCtrl from '../controllers/quizController';
import * as progressCtrl from '../controllers/progressController';
import * as roleCtrl from '../controllers/roleController';
import * as avatarCtrl from '../controllers/avatarController';
import * as v2Ctrl from '../controllers/v2Controller';

const router = Router();

// Health check
router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', app: 'SESA' } });
});

// Authentication & Onboarding
router.post('/auth/register', authWriteRateLimiter, validateBody(registerSchema), authCtrl.register);
router.post('/auth/login', loginRateLimiter, validateBody(loginSchema), authCtrl.login);
router.post('/auth/logout', authCtrl.logout);
router.get('/auth/me', requireAuth, authCtrl.me);
router.post('/auth/forgot-password', authWriteRateLimiter, validateBody(forgotPasswordSchema), authCtrl.forgotPassword);
router.post('/auth/reset-password', authWriteRateLimiter, validateBody(resetPasswordSchema), authCtrl.resetPassword);
router.patch('/auth/profile', requireAuth, validateBody(updateProfileSchema), authCtrl.updateProfile);
router.post('/auth/onboarding', requireAuth, validateBody(onboardingSchema), authCtrl.completeOnboarding);

// Grades & Subjects
router.get('/grades', requireAuth, subjectCtrl.listGrades);
router.get('/subjects', requireAuth, subjectCtrl.listSubjects);
router.put('/subjects/selection', requireAuth, subjectCtrl.updateSelectedSubjects);
router.get('/subjects/:id', requireAuth, subjectCtrl.getSubjectById);
router.post('/subjects/:id/unlock', requireAuth, subjectCtrl.unlockSubject);

// Learning Path & Lessons
router.get('/learning-path', requireAuth, learningCtrl.getLearningPath);
router.get('/lessons', requireAuth, learningCtrl.listLessons);
router.get('/lessons/:id', requireAuth, learningCtrl.getLesson);
router.post('/lessons/:id/start', requireAuth, learningCtrl.startLesson);
router.post('/lessons/:id/complete', requireAuth, learningCtrl.completeLesson);

// Quizzes
router.post('/quizzes/dynamic/start', requireAuth, quizCtrl.startDynamicQuiz);
router.get('/quizzes/:id', requireAuth, quizCtrl.getQuiz);
router.post('/quizzes/:id/answer', requireAuth, validateBody(answerQuestionSchema), quizCtrl.answerQuestion);
router.post('/quizzes/:id/submit', requireAuth, validateBody(submitQuizSchema), quizCtrl.submitQuiz);

// Progress, Dashboard, Activity, Rewards
router.get('/dashboard', requireAuth, progressCtrl.getDashboard);
router.get('/progress', requireAuth, progressCtrl.getProgress);
router.get('/learning-activity', requireAuth, progressCtrl.getLearningActivity);
router.post('/learning-activity/heartbeat', requireAuth, validateBody(heartbeatSchema), progressCtrl.recordHeartbeat);
router.get('/rewards', requireAuth, progressCtrl.getRewards);
router.get('/diamonds', requireAuth, progressCtrl.getDiamonds);
router.get('/achievements', requireAuth, progressCtrl.getAchievements);

// Admin Routes (Strict RBAC)
router.get('/admin/stats', requireAuth, requireRole(UserRole.ADMIN), roleCtrl.getAdminStats);
router.get('/admin/users', requireAuth, requireRole(UserRole.ADMIN), roleCtrl.listUsers);
router.patch('/admin/users/:id/role', requireAuth, requireRole(UserRole.ADMIN), validateBody(updateUserRoleSchema), roleCtrl.updateUserRole);
router.post('/admin/subjects', requireAuth, requireRole(UserRole.ADMIN), validateBody(createSubjectSchema), roleCtrl.createSubject);
router.put('/admin/subjects/:id', requireAuth, requireRole(UserRole.ADMIN), validateBody(updateSubjectSchema), roleCtrl.updateSubject);
router.post('/admin/grades', requireAuth, requireRole(UserRole.ADMIN), validateBody(createGradeSchema), roleCtrl.createGrade);
router.get('/admin/units', requireAuth, requireRole(UserRole.ADMIN), roleCtrl.listUnits);
router.post('/admin/units', requireAuth, requireRole(UserRole.ADMIN), validateBody(createUnitSchema), roleCtrl.createUnit);
router.post('/admin/lessons', requireAuth, requireRole(UserRole.ADMIN), validateBody(createLessonSchema), roleCtrl.createLesson);
router.post('/admin/questions', requireAuth, requireRole(UserRole.ADMIN), validateBody(createQuestionSchema), roleCtrl.createQuestion);
router.put('/admin/questions/:id', requireAuth, requireRole(UserRole.ADMIN), validateBody(updateQuestionSchema), roleCtrl.updateQuestion);
router.get('/admin/rewards-config', requireAuth, requireRole(UserRole.ADMIN), roleCtrl.getAdminRewardConfig);
router.put('/admin/rewards-config', requireAuth, requireRole(UserRole.ADMIN), validateBody(updateRewardConfigSchema), roleCtrl.updateAdminRewardConfig);

// Teacher Routes (TEACHER or ADMIN)
router.get('/teacher/students', requireAuth, requireRole(UserRole.TEACHER, UserRole.ADMIN), roleCtrl.getTeacherStudents);
router.get('/teacher/units', requireAuth, requireRole(UserRole.TEACHER, UserRole.ADMIN), roleCtrl.listUnits);
router.post('/teacher/lessons', requireAuth, requireRole(UserRole.TEACHER, UserRole.ADMIN), validateBody(createLessonSchema), roleCtrl.createLesson);
router.post('/teacher/questions', requireAuth, requireRole(UserRole.TEACHER, UserRole.ADMIN), validateBody(createQuestionSchema), roleCtrl.createQuestion);

// Parent Routes (PARENT or ADMIN)
router.get('/parent/children', requireAuth, requireRole(UserRole.PARENT, UserRole.ADMIN), roleCtrl.getParentChildren);
router.post('/parent/link-child', requireAuth, requireRole(UserRole.PARENT, UserRole.ADMIN), validateBody(linkChildSchema), roleCtrl.linkChildByCode);
router.get('/parent/reminders', requireAuth, requireRole(UserRole.PARENT, UserRole.ADMIN), roleCtrl.getParentReminders);
router.post('/parent/reminders', requireAuth, requireRole(UserRole.PARENT, UserRole.ADMIN), validateBody(parentReminderSchema), roleCtrl.upsertParentReminder);

// SESA 2.0 Gamification, Challenges, Leaderboards, Battles, Assistant & Notifications
router.get('/challenges', requireAuth, v2Ctrl.getChallenges);
router.post('/challenges/:id/claim', requireAuth, v2Ctrl.claimChallenge);
router.post('/challenges/:id/skip', requireAuth, v2Ctrl.skipChallenge);
router.get('/leaderboard', requireAuth, v2Ctrl.getLeaderboard);
router.get('/battles', requireAuth, v2Ctrl.getBattles);
router.post('/battles/:id/submit', requireAuth, validateBody(battleSubmitSchema), v2Ctrl.submitBattleScore);
router.post('/assistant/ask', requireAuth, validateBody(assistantAskSchema), v2Ctrl.askAssistant);
router.get('/notifications', requireAuth, v2Ctrl.getNotifications);
router.post('/notifications/read', requireAuth, v2Ctrl.markNotificationsRead);
router.get('/rewards/daily', requireAuth, v2Ctrl.getDailyRewards);
router.post('/rewards/daily-chest', requireAuth, v2Ctrl.claimDailyChest);
router.post('/rewards/hearts/refill', requireAuth, v2Ctrl.refillHeartsPractice);
router.get('/recommendations', requireAuth, v2Ctrl.getRecommendations);

// Roblox-style Avatar Studio & Diamond Shop
router.get('/avatar/shop', requireAuth, avatarCtrl.getAvatarShop);
router.post('/avatar/buy/:itemId', requireAuth, avatarCtrl.buyAvatarItem);
router.post('/avatar/equip', requireAuth, validateBody(equipAvatarSchema), avatarCtrl.equipAvatar);

export default router;
