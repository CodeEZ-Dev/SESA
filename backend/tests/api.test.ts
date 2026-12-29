import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/utils/prisma';

const testDbPath = path.resolve(__dirname, '../prisma/test.db');
const app = createApp();

describe('SESA Backend REST API Integration Tests', () => {
  let studentAgent: ReturnType<typeof request.agent>;
  let adminAgent: ReturnType<typeof request.agent>;
  let teacherAgent: ReturnType<typeof request.agent>;
  let parentAgent: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    const backendDir = path.resolve(__dirname, '..');
    execSync('npx prisma migrate deploy', {
      cwd: backendDir,
      env: { ...process.env, DATABASE_URL: `file:${testDbPath}` },
      stdio: 'pipe',
    });
    execSync('npx tsx prisma/seed.ts', {
      cwd: backendDir,
      env: { ...process.env, DATABASE_URL: `file:${testDbPath}` },
      stdio: 'pipe',
    });

    studentAgent = request.agent(app);
    adminAgent = request.agent(app);
    teacherAgent = request.agent(app);
    parentAgent = request.agent(app);
  }, 60000);

  afterAll(async () => {
    await prisma.$disconnect();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  it('registers a new student, enforces HTTP-only cookie, and completes onboarding', async () => {
    const regAgent = request.agent(app);
    const res = await regAgent.post('/api/auth/register').send({
      fullName: 'Diya Test Student',
      dateOfBirth: '2016-05-12',
      gender: 'GIRL',
      email: 'diya.test@sesa.local',
      password: 'Password123',
      confirmPassword: 'Password123',
      parentalConsent: true,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('diya.test@sesa.local');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']?.[0]).toContain('HttpOnly');

    const [subjectsRes, gradesRes] = await Promise.all([
      regAgent.get('/api/subjects'),
      regAgent.get('/api/grades'),
    ]);
    expect(subjectsRes.status).toBe(200);
    expect(gradesRes.status).toBe(200);

    const math = subjectsRes.body.data.subjects.find((s: any) => s.slug === 'mathematics');
    const grade3 = gradesRes.body.data.grades.find((g: any) => g.number === 3);

    const onboardRes = await regAgent.post('/api/auth/onboarding').send({
      subjectIds: [math.id],
      gradeId: grade3.id,
      dailyGoalMinutes: 30,
    });
    expect(onboardRes.status).toBe(200);
    expect(onboardRes.body.data.user.profile.onboardingCompleted).toBe(true);
    expect(onboardRes.body.data.user.profile.dailyGoalMinutes).toBe(30);
  });

  it('logs in seeded accounts and enforces RBAC across roles', async () => {
    const sLogin = await studentAgent.post('/api/auth/login').send({
      email: 'student@sesa.local',
      password: 'sesa1234',
    });
    expect(sLogin.status).toBe(200);

    const aLogin = await adminAgent.post('/api/auth/login').send({
      email: 'admin@sesa.local',
      password: 'sesa1234',
    });
    expect(aLogin.status).toBe(200);

    const tLogin = await teacherAgent.post('/api/auth/login').send({
      email: 'teacher@sesa.local',
      password: 'sesa1234',
    });
    expect(tLogin.status).toBe(200);

    const pLogin = await parentAgent.post('/api/auth/login').send({
      email: 'parent@sesa.local',
      password: 'sesa1234',
    });
    expect(pLogin.status).toBe(200);

    // Student blocked from admin, teacher, parent endpoints
    const studentAdminTry = await studentAgent.get('/api/admin/stats');
    expect(studentAdminTry.status).toBe(403);

    const studentTeacherTry = await studentAgent.get('/api/teacher/students');
    expect(studentTeacherTry.status).toBe(403);

    const studentParentTry = await studentAgent.get('/api/parent/children');
    expect(studentParentTry.status).toBe(403);

    // Authorized roles succeed
    const adminStats = await adminAgent.get('/api/admin/stats');
    expect(adminStats.status).toBe(200);
    expect(adminStats.body.data.totalStudents).toBeGreaterThanOrEqual(2);

    const teacherStudents = await teacherAgent.get('/api/teacher/students');
    expect(teacherStudents.status).toBe(200);
    expect(teacherStudents.body.data.students.length).toBeGreaterThanOrEqual(1);

    const parentChildren = await parentAgent.get('/api/parent/children');
    expect(parentChildren.status).toBe(200);
    expect(parentChildren.body.data.children[0].fullName).toBe('Aarav Kumar');
  });

  it('blocks locked paid subjects until unlocked via safe Demo Purchase', async () => {
    const subjectsRes = await studentAgent.get('/api/subjects');
    const tamil = subjectsRes.body.data.subjects.find((s: any) => s.slug === 'tamil');
    expect(tamil.priceInr).toBe(5);
    expect(tamil.isUnlocked).toBe(false);

    // Find a Tamil lesson
    const lessonsRes = await studentAgent.get(`/api/lessons?subjectId=${tamil.id}`);
    const tamilLessonId = lessonsRes.body.data.lessons[0].id;

    // Accessing locked lesson must fail with 403
    const lockedTry = await studentAgent.get(`/api/lessons/${tamilLessonId}`);
    expect(lockedTry.status).toBe(403);
    expect(lockedTry.body.error.code).toBe('SUBJECT_LOCKED');

    // Attempt to tamper price in body — server must ignore client price and use DB price (5)
    const unlockRes = await studentAgent
      .post(`/api/subjects/${tamil.id}/unlock`)
      .send({ priceInr: 0, status: 'FREE' });
    expect(unlockRes.status).toBe(201);
    expect(unlockRes.body.data.purchase.amountInr).toBe(5);
    expect(unlockRes.body.data.purchase.isDemo).toBe(true);

    // Now Tamil lesson is accessible!
    const unlockedTry = await studentAgent.get(`/api/lessons/${tamilLessonId}`);
    expect(unlockedTry.status).toBe(200);
  });

  it('never leaks quiz answers, explains wrong answers (24 x 9), and awards streak diamonds idempotently', async () => {
    const pathRes = await studentAgent.get('/api/learning-path');
    const mathPath = pathRes.body.data.paths.find((p: any) => p.subject.slug === 'mathematics');
    const firstLesson = mathPath.units[0].lessons[0];

    const quizRes = await studentAgent.get(`/api/quizzes/${firstLesson.quizId}`);
    expect(quizRes.status).toBe(200);

    const { quiz, attemptId } = quizRes.body.data;
    const q1 = quiz.questions[0];

    // Security: correctAnswer and explanation must not be exposed before answering
    expect(q1.correctAnswer).toBeUndefined();
    expect(q1.explanation).toBeUndefined();
    expect(q1.prompt).toContain('24 × 9');

    // Submit wrong answer 236
    const wrongRes = await studentAgent.post(`/api/quizzes/${quiz.id}/answer`).send({
      attemptId,
      questionId: q1.id,
      answer: '236',
    });
    expect(wrongRes.status).toBe(200);
    expect(wrongRes.body.data.isCorrect).toBe(false);
    expect(wrongRes.body.data.correctAnswer).toBe('216');
    expect(wrongRes.body.data.feedback).toContain('Not quite! The correct answer is 216.');
    expect(wrongRes.body.data.explanation).toContain('180 + 36 = 216');
    expect(wrongRes.body.data.consecutiveCorrect).toBe(0);

    // Re-answering the same question in the same attempt is blocked
    const dupRes = await studentAgent.post(`/api/quizzes/${quiz.id}/answer`).send({
      attemptId,
      questionId: q1.id,
      answer: '216',
    });
    expect(dupRes.status).toBe(409);

    // Answer the remaining 5 questions correctly to reach a 5-streak (+10 diamonds!)
    const remainingAnswers: Record<string, unknown> = {
      NUMERIC: '210',
      TRUE_FALSE: 'true',
      FILL_IN_THE_BLANK: '75',
      MATCH_FOLLOWING: { '1/2': '50%', '1/4': '25%', '3/4': '75%' },
      BASIC_TYPING: 'square',
    };

    let lastAnswerRes: any;
    for (let i = 1; i < quiz.questions.length; i++) {
      const q = quiz.questions[i];
      lastAnswerRes = await studentAgent.post(`/api/quizzes/${quiz.id}/answer`).send({
        attemptId,
        questionId: q.id,
        answer: remainingAnswers[q.type],
      });
      expect(lastAnswerRes.status).toBe(200);
      expect(lastAnswerRes.body.data.isCorrect).toBe(true);
    }

    expect(lastAnswerRes.body.data.consecutiveCorrect).toBe(5);
    expect(lastAnswerRes.body.data.diamondsEarned).toBe(10);
    expect(lastAnswerRes.body.data.milestoneReached).toBe('STREAK_5');

    // Submit final quiz -> awards lesson completion (+5) once
    const submitRes = await studentAgent.post(`/api/quizzes/${quiz.id}/submit`).send({ attemptId });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.correctCount).toBe(5);
    expect(submitRes.body.data.rewards.lessonDiamonds).toBe(5);

    // Calling completeLesson or submit again does NOT double-award diamonds
    const repeatComplete = await studentAgent.post(`/api/lessons/${firstLesson.id}/complete`);
    expect(repeatComplete.status).toBe(200);
    expect(repeatComplete.body.data.rewards.lessonDiamonds).toBe(0);
  });

  it('allows admin to update subject pricing and reward configuration', async () => {
    const subjectsRes = await adminAgent.get('/api/subjects');
    const hindi = subjectsRes.body.data.subjects.find((s: any) => s.slug === 'hindi');

    const priceRes = await adminAgent.put(`/api/admin/subjects/${hindi.id}`).send({ priceInr: 15 });
    expect(priceRes.status).toBe(200);
    expect(priceRes.body.data.subject.priceInr).toBe(15);

    const cfgRes = await adminAgent.put('/api/admin/rewards-config').send({ lessonDiamonds: 8 });
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.data.config.lessonDiamonds).toBe(8);
  });

  it('supports SESA 2.0 gamification: daily chest, challenges, leaderboard, battles, assistant & parent reminders', async () => {
    // Daily Rewards Calendar + Daily chest idempotency
    const dailyBefore = await studentAgent.get('/api/rewards/daily');
    expect(dailyBefore.status).toBe(200);
    expect(dailyBefore.body.data.days.length).toBe(7);
    expect(dailyBefore.body.data.claimedToday).toBe(false);

    const chest1 = await studentAgent.post('/api/rewards/daily-chest');
    expect(chest1.status).toBe(200);
    expect(chest1.body.data.alreadyClaimed).toBe(false);
    expect(chest1.body.data.diamondsEarned).toBe(5);
    expect(chest1.body.data.dayNumber).toBe(1);

    const dailyAfter = await studentAgent.get('/api/rewards/daily');
    expect(dailyAfter.status).toBe(200);
    expect(dailyAfter.body.data.claimedToday).toBe(true);

    const chest2 = await studentAgent.post('/api/rewards/daily-chest');
    expect(chest2.status).toBe(200);
    expect(chest2.body.data.alreadyClaimed).toBe(true);
    expect(chest2.body.data.diamondsEarned).toBe(0);

    // Challenges, Leaderboard, Battles, Recommendations
    const [chRes, lbRes, btRes, recRes] = await Promise.all([
      studentAgent.get('/api/challenges'),
      studentAgent.get('/api/leaderboard?tab=weekly'),
      studentAgent.get('/api/battles'),
      studentAgent.get('/api/recommendations'),
    ]);
    expect(chRes.status).toBe(200);
    expect(chRes.body.data.challenges.length).toBeGreaterThanOrEqual(4);
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.data.entries.length).toBeGreaterThanOrEqual(2);
    expect(btRes.status).toBe(200);
    expect(btRes.body.data.battles.length).toBeGreaterThanOrEqual(1);
    expect(recRes.status).toBe(200);

    // Ask SESA Buddy AI Assistant (conversational + logical math + concept replies)
    const hiRes = await studentAgent.post('/api/assistant/ask').send({ question: 'hi' });
    expect(hiRes.status).toBe(200);
    expect(hiRes.body.data.reply.toLowerCase()).toContain('hi superstar');
    expect(hiRes.body.data.reply.toLowerCase()).toContain("what's on your mind today");

    const eqRes = await studentAgent.post('/api/assistant/ask').send({ question: 'Solve 3x + 4 = 19' });
    expect(eqRes.status).toBe(200);
    expect(eqRes.body.data.reply).toContain('x = 5');

    const pctRes = await studentAgent.post('/api/assistant/ask').send({ question: 'What is 25% of 80?' });
    expect(pctRes.status).toBe(200);
    expect(pctRes.body.data.reply).toContain('20');

    const buddyRes = await studentAgent.post('/api/assistant/ask').send({
      question: "I don't understand division.",
    });
    expect(buddyRes.status).toBe(200);
    expect(buddyRes.body.data.reply).toContain('12 chocolates');

    // Parent Reminder -> notifies child
    const childrenRes = await parentAgent.get('/api/parent/children');
    const childId = childrenRes.body.data.children[0].id;
    const remRes = await parentAgent.post('/api/parent/reminders').send({
      childId,
      reminderTime: '18:30',
      message: 'Let us finish 1 Math quest today!',
      isEnabled: true,
    });
    expect(remRes.status).toBe(200);
  });

  it('supports Roblox-style Avatar Shop (1000+ avatars, free items, diamond purchase, and ownership checks)', async () => {
    const shopRes = await studentAgent.get('/api/avatar/shop');
    expect(shopRes.status).toBe(200);
    expect(shopRes.body.data.totalCatalogCount).toBeGreaterThanOrEqual(1050);
    expect(shopRes.body.data.totalCharactersCount).toBeGreaterThanOrEqual(1024);

    // Check paginated + filtered endpoint works (Pages 1 & 11 both include Diamond & 1000+ items)
    const page1Res = await studentAgent.get('/api/avatar/shop?category=CHARACTER&page=1&limit=24');
    expect(page1Res.status).toBe(200);
    expect(page1Res.body.data.items.some((i: any) => i.priceDiamonds === 0)).toBe(true);
    expect(page1Res.body.data.items.some((i: any) => i.priceDiamonds >= 1000)).toBe(true);

    const page11Res = await studentAgent.get('/api/avatar/shop?category=CHARACTER&page=11&limit=24');
    expect(page11Res.status).toBe(200);
    expect(page11Res.body.data.items.some((i: any) => i.priceDiamonds >= 1000)).toBe(true);

    const pagedRes = await studentAgent.get('/api/avatar/shop?category=CHARACTER&search=Dragon&page=1&limit=24');
    expect(pagedRes.status).toBe(200);
    expect(pagedRes.body.data.items.length).toBeGreaterThan(0);
    expect(pagedRes.body.data.items.length).toBeLessThanOrEqual(24);

    const items = shopRes.body.data.items as Array<{
      id: string;
      code: string;
      category: string;
      assetKey: string;
      priceDiamonds: number;
      owned: boolean;
    }>;

    // 1. Free item ("Neon Cap") can be equipped immediately with 0 diamonds spent
    const freeCap = items.find((i) => i.code === 'hat_cap')!;
    expect(freeCap).toBeDefined();
    expect(freeCap.priceDiamonds).toBe(0);
    expect(freeCap.owned).toBe(true);

    const equipFreeRes = await studentAgent.post('/api/avatar/equip').send({
      hat: 'cap',
      pet: 'buddy',
    });
    expect(equipFreeRes.status).toBe(200);
    expect(equipFreeRes.body.data.equippedAvatar.hat).toBe('cap');
    expect(equipFreeRes.body.data.equippedAvatar.pet).toBe('buddy');

    // 2. Equipping an unowned paid item ("Royal Diamond Crown") must fail with 403
    const tamperRes = await studentAgent.post('/api/avatar/equip').send({
      hat: 'crown',
    });
    expect(tamperRes.status).toBe(403);

    // 3. Trying to buy a Legendary (1000+ 💎) item beyond diamondBalance must fail with 400
    const legendChar = items.find((i) => i.code === 'char_galaxy')!;
    expect(legendChar.priceDiamonds).toBeGreaterThanOrEqual(1000);
    const rareWizard = items.find((i) => i.code === 'hat_wizard')!;
    expect(rareWizard.priceDiamonds).toBeGreaterThanOrEqual(1000);
    if (shopRes.body.data.diamondBalance < legendChar.priceDiamonds) {
      const brokeRes = await studentAgent.post(`/api/avatar/buy/${legendChar.id}`);
      expect(brokeRes.status).toBe(400);
      expect(brokeRes.body.error.code).toBe('INSUFFICIENT_DIAMONDS');
    }

    // 4. Buying an affordable Diamond item ("Cool Shades" = 6 💎; student has chest+lesson+streak diamonds)
    const coolShades = items.find((i) => i.code === 'glasses_shades')!;
    const beforeBal = shopRes.body.data.diamondBalance as number;
    expect(beforeBal).toBeGreaterThanOrEqual(coolShades.priceDiamonds);

    const buyRes = await studentAgent.post(`/api/avatar/buy/${coolShades.id}`);
    expect(buyRes.status).toBe(200);
    expect(buyRes.body.data.diamondBalance).toBe(beforeBal - coolShades.priceDiamonds);
    expect(buyRes.body.data.equippedAvatar.glasses).toBe('shades');
  });

  it('generates fresh dynamic questions across attempts without leaking answers', async () => {
    const startRes = await studentAgent
      .post('/api/quizzes/dynamic/start')
      .send({ subjectSlug: 'mathematics' });
    expect(startRes.status).toBe(200);
    const { quizId } = startRes.body.data;

    const dyn1 = await studentAgent.get(`/api/quizzes/${quizId}?dynamic=1`);
    expect(dyn1.status).toBe(200);
    expect(dyn1.body.data.quiz.isDynamic).toBe(true);
    expect(dyn1.body.data.quiz.questions.length).toBeGreaterThanOrEqual(5);
    expect(dyn1.body.data.quiz.questions[0].correctAnswer).toBeUndefined();

    const dyn2 = await studentAgent.get(`/api/quizzes/${quizId}?dynamic=1`);
    expect(dyn2.status).toBe(200);
    expect(dyn2.body.data.attemptId).not.toBe(dyn1.body.data.attemptId);
    expect(dyn2.body.data.quiz.questions[0].id).not.toBe(dyn1.body.data.quiz.questions[0].id);

    // Answer the dynamic question with a wrong sentinel and check server grades + explains
    const qFirst = dyn2.body.data.quiz.questions[0];
    const ansRes = await studentAgent.post(`/api/quizzes/${quizId}/answer`).send({
      attemptId: dyn2.body.data.attemptId,
      questionId: qFirst.id,
      answer: '__definitely_wrong__',
    });
    expect(ansRes.status).toBe(200);
    expect(ansRes.body.data.isCorrect).toBe(false);
    expect(ansRes.body.data.explanation.length).toBeGreaterThan(5);
  });
});
